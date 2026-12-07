const Medicine = require('../models/Medicine');
const MedicineCategory = require('../models/MedicineCategory');
const PharmacyStockAdjustment = require('../models/PharmacyStockAdjustment');
const { escapeRegex } = require('../utils/encryption');
const { withTransaction } = require('../utils/transaction');
const { logAuditAction } = require('../middleware/audit');
const { emitToRole } = require('../config/socket');

exports.getMedicines = async (req, res) => {
  try {
    const { q, category, low_stock } = req.query;
    const filter = {};

    if (q) {
      const safeRegex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { name: safeRegex },
        { generic: safeRegex },
        { company: safeRegex },
      ];
    }
    if (category) filter.category = category;
    if (low_stock === 'true') {
      filter.$expr = { $lte: ['$quantity', { $ifNull: ['$reorder_level', 10] }] };
    }

    const medicines = await Medicine.find(filter).sort({ name: 1 });
    res.json({ success: true, count: medicines.length, data: medicines });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMedicineAlerts = async (req, res) => {
  try {
    const expiryDays = Math.max(1, parseInt(req.query.expiry_days, 10) || 60);
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const cutoffDate = new Date(today.getTime() + expiryDays * 86400000);
    const cutoffStr = cutoffDate.toISOString().split('T')[0];

    const medicines = await Medicine.find().sort({ quantity: 1, name: 1 }).lean();

    const lowStock = [];
    const outOfStock = [];
    const expired = [];
    const nearExpiry = [];

    for (const m of medicines) {
      const reorderLevel = m.reorder_level ?? 10;
      if (m.quantity <= 0) {
        outOfStock.push(m);
        lowStock.push(m);
      } else if (m.quantity <= reorderLevel) {
        lowStock.push(m);
      }

      if (m.e_date) {
        if (m.e_date < todayStr) {
          expired.push(m);
        } else if (m.e_date <= cutoffStr) {
          nearExpiry.push(m);
        }
      }
    }

    res.json({
      success: true,
      expiryWindowDays: expiryDays,
      data: {
        lowStock,
        outOfStock,
        expired,
        nearExpiry,
      },
      counts: {
        lowStock: lowStock.length,
        outOfStock: outOfStock.length,
        expired: expired.length,
        nearExpiry: nearExpiry.length,
        totalAlerts: new Set([
          ...lowStock.map((m) => String(m._id)),
          ...expired.map((m) => String(m._id)),
          ...nearExpiry.map((m) => String(m._id)),
        ]).size,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.adjustMedicineStock = async (req, res) => {
  try {
    const { type = 'correction', quantity, quantity_delta, new_quantity, reason = '', reference_sale_id = null, patient_id = null } = req.body;

    if (!['return', 'correction', 'restock'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Adjustment type must be return, correction, or restock.' });
    }
    if (!String(reason || '').trim()) {
      return res.status(400).json({ success: false, message: 'Adjustment reason is mandatory for audit compliance.' });
    }

    const result = await withTransaction(async (session) => {
      const existing = await Medicine.findById(req.params.id).session(session || null);
      if (!existing) {
        const err = new Error('Medicine not found');
        err.statusCode = 404;
        throw err;
      }

      let delta = 0;
      if (type === 'return' || type === 'restock') {
        const q = Number(quantity ?? quantity_delta);
        if (!Number.isFinite(q) || q <= 0) {
          const err = new Error('Positive quantity is required for return or restock.');
          err.statusCode = 400;
          throw err;
        }
        delta = Math.round(q);
      } else if (new_quantity !== undefined && new_quantity !== null && new_quantity !== '') {
        const target = Number(new_quantity);
        if (!Number.isFinite(target) || target < 0) {
          const err = new Error('New physical stock quantity cannot be negative.');
          err.statusCode = 400;
          throw err;
        }
        delta = Math.round(target) - existing.quantity;
      } else {
        const d = Number(quantity_delta ?? quantity);
        if (!Number.isFinite(d) || d === 0) {
          const err = new Error('Non-zero stock adjustment delta or physical quantity is required.');
          err.statusCode = 400;
          throw err;
        }
        delta = Math.round(d);
      }

      const prevQty = existing.quantity;
      if (prevQty + delta < 0) {
        const err = new Error(`Stock cannot drop below 0 (current: ${prevQty}, change: ${delta}).`);
        err.statusCode = 400;
        throw err;
      }

      const condition = { _id: existing._id };
      if (delta < 0) {
        condition.quantity = { $gte: Math.abs(delta) };
      }

      const updatedMed = await Medicine.findOneAndUpdate(
        condition,
        { $inc: { quantity: delta } },
        { new: true, ...(session ? { session } : {}) }
      );

      if (!updatedMed) {
        const err = new Error('Concurrent inventory modification prevented negative stock. Please retry.');
        err.statusCode = 409;
        throw err;
      }

      const actorName = req.user ? `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || req.user.login : 'Pharmacy Staff';
      const [adjustment] = await PharmacyStockAdjustment.create(
        [
          {
            medicine: updatedMed._id,
            medicine_name: updatedMed.name,
            type,
            quantity_delta: delta,
            previous_quantity: prevQty,
            new_quantity: updatedMed.quantity,
            reason: String(reason).trim(),
            reference_sale: reference_sale_id || null,
            patient: patient_id || null,
            adjusted_by: req.user?._id || null,
            adjusted_by_name: actorName,
            branch_id: req.headers['x-branch-id'] || req.user?.branch_id || null,
          },
        ],
        session ? { session } : undefined
      );

      return { updatedMed, adjustment };
    });

    await logAuditAction({
      req,
      action: 'pharmacy_stock_adjustment',
      module: 'pharmacy',
      entity_type: 'Medicine',
      entity_id: result.updatedMed._id,
      details: {
        medicine: result.updatedMed.name,
        type,
        quantity_delta: result.adjustment.quantity_delta,
        previous_quantity: result.adjustment.previous_quantity,
        new_quantity: result.adjustment.new_quantity,
        reason: result.adjustment.reason,
        adjustment_id: result.adjustment._id,
      },
    });

    if (result.updatedMed.quantity <= (result.updatedMed.reorder_level ?? 10)) {
      emitToRole('pharmacist', 'pharmacy:low_stock', {
        medicineId: result.updatedMed._id,
        name: result.updatedMed.name,
        quantity: result.updatedMed.quantity,
        reorder_level: result.updatedMed.reorder_level ?? 10,
      });
    }

    res.json({
      success: true,
      message: `Stock ${type} recorded for ${result.updatedMed.name} (New Qty: ${result.updatedMed.quantity})`,
      data: {
        medicine: result.updatedMed,
        adjustment: result.adjustment,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.getAdjustments = async (req, res) => {
  try {
    const { type, medicine } = req.query;
    const filter = {};
    if (type) filter.type = type;
    if (medicine) filter.medicine = medicine;

    const adjustments = await PharmacyStockAdjustment.find(filter)
      .populate('medicine', 'name category quantity reorder_level')
      .populate('patient', 'name patient_id')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, count: adjustments.length, data: adjustments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMedicineById = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.create(req.body);
    res.status(201).json({ success: true, message: 'Medicine added to inventory', data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, message: 'Medicine updated', data: medicine });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndDelete(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, message: 'Medicine not found' });
    res.json({ success: true, message: 'Medicine deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await MedicineCategory.find().sort({ category: 1 });
    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const category = await MedicineCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Medicine category created', data: category });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

