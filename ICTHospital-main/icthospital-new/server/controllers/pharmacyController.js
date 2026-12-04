const PharmacySale = require('../models/PharmacySale');
const Medicine = require('../models/Medicine');
const Patient = require('../models/Patient');
const { withTransaction } = require('../utils/transaction');

exports.getSales = async (req, res) => {
  try {
    const { date, patient } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (patient) filter.patient = patient;

    const sales = await PharmacySale.find(filter)
      .populate('patient', 'name patient_id phone')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: sales.length, data: sales });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSaleById = async (req, res) => {
  try {
    const sale = await PharmacySale.findById(req.params.id).populate('patient');
    if (!sale) return res.status(404).json({ success: false, message: 'Sale record not found' });
    res.json({ success: true, data: sale });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.dispense = async (req, res) => {
  try {
    const { patient, doctor, items, discount = 0, vat = 0, amount_received = 0, payment_mode = 'Cash' } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ success: false, message: 'No items provided for dispensing' });
    }

    const sale = await withTransaction(async (session) => {
      let subtotal = 0;
      const verifiedItems = [];

      for (const item of items) {
        const qty = Number(item.quantity) || 0;
        if (qty <= 0) {
          const err = new Error('Dispensed quantity must be at least 1');
          err.statusCode = 400;
          throw err;
        }

        // Atomic conditional stock decrement prevents negative inventory even under concurrent sales
        const med = await Medicine.findOneAndUpdate(
          { _id: item.medicine, quantity: { $gte: qty } },
          { $inc: { quantity: -qty } },
          { new: true, ...(session ? { session } : {}) }
        );

        if (!med) {
          const exists = await Medicine.findById(item.medicine).session(session || null);
          if (!exists) {
            const err = new Error(`Medicine not found for ID: ${item.medicine}`);
            err.statusCode = 404;
            throw err;
          }
          const err = new Error(
            `Insufficient inventory for [${exists.name}]. Available: ${exists.quantity}, Requested: ${qty}`
          );
          err.statusCode = 400;
          throw err;
        }

        const unitPrice = Number(item.unit_price ?? med.s_price) || 0;
        const lineTotal = Math.round(unitPrice * qty * 100) / 100;
        subtotal += lineTotal;

        verifiedItems.push({
          medicine: med._id,
          medicine_name: med.name,
          quantity: qty,
          unit_price: unitPrice,
          total_price: lineTotal,
        });
      }

      const grossTotal = Math.max(0, Math.round((subtotal - Number(discount || 0) + Number(vat || 0)) * 100) / 100);
      let patientName = 'Walk-in Customer';
      if (patient) {
        const pDoc = await Patient.findById(patient).session(session || null);
        if (pDoc) patientName = pDoc.name;
      }

      const [created] = await PharmacySale.create(
        [
          {
            patient: patient || null,
            patient_name: patientName,
            doctor: doctor || null,
            date: new Date().toISOString().split('T')[0],
            items: verifiedItems,
            subtotal: Math.round(subtotal * 100) / 100,
            discount: Number(discount || 0),
            vat: Number(vat || 0),
            gross_total: grossTotal,
            amount_received: Number(amount_received || 0),
            change_amount: Math.max(0, Math.round((Number(amount_received || 0) - grossTotal) * 100) / 100),
            payment_mode,
            status: amount_received >= grossTotal ? 'paid' : amount_received > 0 ? 'part-paid' : 'unpaid',
          },
        ],
        session ? { session } : undefined
      );

      return created;
    });

    res.status(201).json({ success: true, message: 'Pharmacy sale completed & stock updated', data: sale });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
