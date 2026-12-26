const PharmacySale = require('../models/PharmacySale');
const PharmacyIssue = require('../models/PharmacyIssue');
const Medicine = require('../models/Medicine');
const Patient = require('../models/Patient');
const Prescription = require('../models/Prescription');
const Admission = require('../models/Admission');
const { withTransaction } = require('../utils/transaction');
const { lookupPrescriptions } = require('../utils/prescriptionLookup');
const { logAuditAction } = require('../middleware/audit');
const socketService = require('../config/socket');
const { emitPharmacyDispensed } = require('../services/diagnosticEventService');

const deductStockForItems = async (items, session) => {
  let subtotal = 0;
  const verifiedItems = [];
  const lowStockWarnings = [];

  for (const item of items) {
    const qty = Number(item.quantity ?? item.quantity_issued) || 0;
    if (qty <= 0) {
      const err = new Error('Dispensed quantity must be at least 1');
      err.statusCode = 400;
      throw err;
    }

    // Atomic conditional stock decrement prevents negative inventory even under concurrent dispenses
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

    if (med.quantity <= (med.reorder_level ?? 10)) {
      lowStockWarnings.push({
        medicineId: med._id,
        name: med.name,
        quantity: med.quantity,
        reorder_level: med.reorder_level ?? 10,
      });
    }

    const unitPrice = Number(item.unit_price ?? med.s_price) || 0;
    const lineTotal = Math.round(unitPrice * qty * 100) / 100;
    subtotal += lineTotal;

    verifiedItems.push({
      medicine: med._id,
      medicine_name: med.name,
      strength: item.strength || '',
      dose: item.dose || '',
      quantity: qty,
      quantity_issued: qty,
      unit_price: unitPrice,
      total_price: lineTotal,
    });
  }

  return { subtotal, verifiedItems, lowStockWarnings };
};

exports.lookupRxForDispensing = async (req, res) => {
  try {
    const { q = '', dispense_status = '' } = req.query;
    const prescriptions = await lookupPrescriptions({ q, dispense_status, limit: 50 });
    res.json({ success: true, count: prescriptions.length, data: prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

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
    const {
      patient,
      doctor,
      prescription_id = null,
      admission_id = null,
      dispense_status = 'dispensed',
      items,
      discount = 0,
      vat = 0,
      amount_received = 0,
      payment_mode = 'Cash',
    } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ success: false, message: 'No items provided for dispensing' });
    }

    const { createdSale, linkedRx, lowStockWarnings } = await withTransaction(async (session) => {
      const { subtotal, verifiedItems, lowStockWarnings } = await deductStockForItems(items, session);

      const grossTotal = Math.max(0, Math.round((subtotal - Number(discount || 0) + Number(vat || 0)) * 100) / 100);
      let patientName = 'Walk-in Customer';
      let resolvedPatient = patient || null;
      let rxNumber = '';
      let linkedRxDoc = null;

      if (prescription_id) {
        const rx = await Prescription.findById(prescription_id).session(session || null);
        if (!rx) {
          const err = new Error('Linked prescription not found');
          err.statusCode = 404;
          throw err;
        }
        rxNumber = rx.rx_number || '';
        resolvedPatient = resolvedPatient || rx.patient;
        rx.dispense_status = ['dispensed', 'partially_dispensed'].includes(dispense_status)
          ? dispense_status
          : 'dispensed';
        await rx.save(session ? { session } : undefined);
        linkedRxDoc = rx;
      }

      if (resolvedPatient) {
        const pDoc = await Patient.findById(resolvedPatient).session(session || null);
        if (pDoc) patientName = pDoc.name;
      }

      const [created] = await PharmacySale.create(
        [
          {
            patient: resolvedPatient,
            patient_name: patientName,
            doctor: doctor || null,
            prescription_id: prescription_id || null,
            rx_number: rxNumber,
            admission_id: admission_id || null,
            branch_id: req.headers['x-branch-id'] || req.user?.branch_id || null,
            date: new Date().toISOString().split('T')[0],
            items: verifiedItems.map(({ medicine, medicine_name, quantity, unit_price, total_price }) => ({
              medicine,
              medicine_name,
              quantity,
              unit_price,
              total_price,
            })),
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

      return { createdSale: created, linkedRx: linkedRxDoc, lowStockWarnings };
    });

    for (const warn of lowStockWarnings) {
      socketService.emitToRole('pharmacist', 'pharmacy:low_stock', warn);
    }

    if (linkedRx) {
      await emitPharmacyDispensed(createdSale, linkedRx, { actorUserId: req.user?._id });
    }

    await logAuditAction({
      req,
      action: 'pharmacy_dispense',
      module: 'pharmacy',
      entity_type: 'PharmacySale',
      entity_id: createdSale._id,
      details: {
        patient_name: createdSale.patient_name,
        prescription_id: createdSale.prescription_id,
        gross_total: createdSale.gross_total,
        item_count: createdSale.items.length,
      },
    });

    res.status(201).json({ success: true, message: 'Pharmacy sale completed & stock updated', data: createdSale });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.getInpatientIssues = async (req, res) => {
  try {
    const { admission_id, patient } = req.query;
    const filter = {};
    if (admission_id) filter.admission = admission_id;
    if (patient) filter.patient = patient;

    const issues = await PharmacyIssue.find(filter)
      .populate('patient', 'name patient_id phone')
      .populate('admission', 'admission_number bed_number category status')
      .populate('prescription', 'rx_number date dispense_status')
      .sort({ issued_at: -1, createdAt: -1 })
      .limit(150);

    res.json({ success: true, count: issues.length, data: issues });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createInpatientIssue = async (req, res) => {
  try {
    const { admission_id, prescription_id = null, items = [], notes = '', dispense_status = 'dispensed' } = req.body;
    if (!admission_id) {
      return res.status(400).json({ success: false, message: 'Active inpatient Admission ID is required.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one medicine item is required to issue.' });
    }

    const { issue, linkedRx, lowStockWarnings } = await withTransaction(async (session) => {
      const admissionQuery = /^[0-9a-fA-F]{24}$/.test(String(admission_id))
        ? { _id: admission_id }
        : { admission_number: String(admission_id).trim() };

      const admission = await Admission.findOne(admissionQuery).session(session || null);
      if (!admission) {
        const err = new Error('Admission record not found.');
        err.statusCode = 404;
        throw err;
      }
      if (admission.status === 'discharged') {
        const err = new Error('Cannot issue inpatient ward medications against a discharged admission.');
        err.statusCode = 400;
        throw err;
      }

      const { subtotal, verifiedItems, lowStockWarnings } = await deductStockForItems(items, session);

      let rxNumber = '';
      let linkedRxDoc = null;
      if (prescription_id) {
        const rx = await Prescription.findById(prescription_id).session(session || null);
        if (!rx) {
          const err = new Error('Linked prescription not found');
          err.statusCode = 404;
          throw err;
        }
        rxNumber = rx.rx_number || '';
        rx.dispense_status = ['dispensed', 'partially_dispensed'].includes(dispense_status)
          ? dispense_status
          : 'dispensed';
        await rx.save(session ? { session } : undefined);
        linkedRxDoc = rx;
      }

      const issuerName = req.user ? `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || req.user.login : 'Pharmacist';
      const [createdIssue] = await PharmacyIssue.create(
        [
          {
            admission: admission._id,
            admission_number: admission.admission_number || '',
            patient: admission.patient,
            patient_name: admission.patient_name,
            prescription: prescription_id || null,
            rx_number: rxNumber,
            items: verifiedItems.map(({ medicine, medicine_name, strength, dose, quantity_issued, unit_price, total_price }) => ({
              medicine,
              medicine_name,
              strength,
              dose,
              quantity_issued,
              unit_price,
              total_price,
            })),
            total_amount: Math.round(subtotal * 100) / 100,
            notes: String(notes || '').trim(),
            issued_by: req.user?._id || null,
            issued_by_name: issuerName,
            issued_at: new Date(),
            branch_id: req.headers['x-branch-id'] || req.user?.branch_id || null,
          },
        ],
        session ? { session } : undefined
      );

      return { issue: createdIssue, linkedRx: linkedRxDoc, lowStockWarnings };
    });

    for (const warn of lowStockWarnings) {
      socketService.emitToRole('pharmacist', 'pharmacy:low_stock', warn);
    }

    if (linkedRx) {
      await emitPharmacyDispensed(issue, linkedRx, { actorUserId: req.user?._id });
    }

    socketService.emitToRoles(['nurse', 'nursing_supervisor'], 'pharmacy:inpatient_issued', {
      issueId: issue._id,
      issue_number: issue.issue_number,
      admission_id: issue.admission,
      admission_number: issue.admission_number,
      patient_name: issue.patient_name,
      itemCount: issue.items.length,
    });

    await logAuditAction({
      req,
      action: 'pharmacy_inpatient_issue',
      module: 'pharmacy',
      entity_type: 'PharmacyIssue',
      entity_id: issue._id,
      details: {
        issue_number: issue.issue_number,
        admission_id: issue.admission,
        admission_number: issue.admission_number,
        patient_name: issue.patient_name,
        itemCount: issue.items.length,
        total_amount: issue.total_amount,
      },
    });

    res.status(201).json({
      success: true,
      message: `Issued ${issue.items.length} ward medicine(s) under ${issue.issue_number} (Administration pending MAR)`,
      data: issue,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
