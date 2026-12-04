const Invoice = require('../models/Invoice');
const ServiceCategory = require('../models/ServiceCategory');
const Patient = require('../models/Patient');
const PatientType = require('../models/PatientType');
const Doctor = require('../models/Doctor');
const DoctorShare = require('../models/DoctorShare');
const Appointment = require('../models/Appointment');
const { priceFor } = require('../services/priceListService');
const { calculateSharesForInvoice } = require('../services/shareCalculator');
const { isWriteOff } = require('../utils/paymentModes');
const { logAuditAction } = require('../middleware/audit');

exports.getInvoices = async (req, res) => {
  try {
    const { status, patient, date } = req.query;
    const filter = {};
    if (patient) filter.patient = patient;
    if (date) filter.date = date;

    let invoices = await Invoice.find(filter)
      .populate('patient', 'name patient_id phone patient_type patient_type_id')
      .populate('doctor', 'name department')
      .populate('referring_doctor', 'name department')
      .sort({ createdAt: -1 });

    if (status) {
      invoices = invoices.filter((inv) => inv.settlement === status);
    }

    res.json({ success: true, count: invoices.length, data: invoices });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('patient')
      .populate('doctor')
      .populate('referring_doctor', 'name department');
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

    const shares = await DoctorShare.find({ invoice: invoice._id }).populate('doctor', 'name').lean();
    res.json({ success: true, data: invoice, shares });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createInvoice = async (req, res) => {
  try {
    const {
      patient,
      doctor,
      referring_doctor,
      care_setting = 'opd',
      items,
      discount = 0,
      vat = 0,
      initial_payment = 0,
      payment_mode = 'Cash',
      payment_reference = '',
      remarks,
    } = req.body;

    if (Number(initial_payment) > 0 && isWriteOff(payment_mode) && !String(payment_reference || '').trim()) {
      return res.status(400).json({ success: false, message: 'Provide a reason/reference for a write-off.' });
    }

    const patientDoc = await Patient.findById(patient);
    if (!patientDoc) return res.status(404).json({ success: false, message: 'Patient not found' });

    let patientTypeDoc = null;
    if (patientDoc.patient_type_id) {
      patientTypeDoc = await PatientType.findById(patientDoc.patient_type_id);
    } else if (patientDoc.patient_type) {
      patientTypeDoc = await PatientType.findOne({ name: patientDoc.patient_type });
    }

    let doctorName = '';
    if (doctor) {
      const doc = await Doctor.findById(doctor);
      if (doc) doctorName = doc.name;
    }

    let referringDoctorName = '';
    if (referring_doctor) {
      const refDoc = await Doctor.findById(referring_doctor);
      if (refDoc) referringDoctorName = refDoc.name;
    }

    const serviceIds = (items || []).map((i) => i.service).filter(Boolean);
    const serviceDocs = await ServiceCategory.find({ _id: { $in: serviceIds } });
    const serviceMap = new Map(serviceDocs.map((s) => [String(s._id), s]));

    let subtotal = 0;
    const formattedItems = [];
    for (const item of items || []) {
      const svc = item.service ? serviceMap.get(String(item.service)) : null;
      let unitPrice = item.unit_price;
      if ((unitPrice === undefined || unitPrice === null || unitPrice === '') && svc) {
        unitPrice = await priceFor(svc, patientTypeDoc?._id || null, care_setting);
      }
      unitPrice = Number(unitPrice) || 0;
      const qty = Math.max(1, Number(item.quantity) || 1);
      const lineTotal = Math.round(unitPrice * qty * 100) / 100;
      subtotal += lineTotal;

      formattedItems.push({
        service: item.service || null,
        service_name: item.service_name || svc?.category || 'Service',
        doctor: item.doctor || doctor || null,
        department: item.department || svc?.department || '',
        service_kind: item.service_kind || svc?.service_kind || '',
        quantity: qty,
        unit_price: unitPrice,
        total_price: lineTotal,
      });
    }

    const grossTotal = Math.max(0, Math.round((subtotal - Number(discount || 0) + Number(vat || 0)) * 100) / 100);
    const payments = [];

    if (Number(initial_payment) > 0) {
      payments.push({
        amount: Math.min(Number(initial_payment), grossTotal),
        date: new Date().toISOString().split('T')[0],
        paid_at: new Date(),
        payment_mode,
        reference: payment_reference || '',
        received_by: req.user ? `${req.user.firstname} ${req.user.lastname}`.trim() || req.user.login : 'Cashier',
        received_by_id: req.user?._id || null,
      });
    }

    const invoice = await Invoice.create({
      patient,
      patient_name: patientDoc.name,
      patient_type_id: patientTypeDoc?._id || null,
      patient_type_name: patientTypeDoc?.name || patientDoc.patient_type || 'General',
      doctor: doctor || null,
      doctor_name: doctorName,
      referring_doctor: referring_doctor || null,
      referring_doctor_name: referringDoctorName,
      care_setting: care_setting === 'ipd' ? 'ipd' : 'opd',
      date: new Date().toISOString().split('T')[0],
      items: formattedItems,
      payments,
      amount: Math.round(subtotal * 100) / 100,
      discount: Number(discount || 0),
      vat: Number(vat || 0),
      gross_total: grossTotal,
      remarks: remarks || '',
      created_by: req.user?._id || null,
    });

    await calculateSharesForInvoice(invoice);

    await logAuditAction({
      req,
      action: 'invoice_created',
      module: 'billing',
      entity_type: 'Invoice',
      entity_id: invoice._id,
      details: { invoice_number: invoice.invoice_number, patient: patientDoc.name, gross_total: grossTotal },
    });

    res.status(201).json({ success: true, message: 'Invoice generated successfully', data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.recordPayment = async (req, res) => {
  try {
    const { amount, payment_mode = 'Cash', reference } = req.body;
    const numericAmt = Number(amount);
    if (!numericAmt || numericAmt <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero' });
    }

    if (isWriteOff(payment_mode) && !String(reference || '').trim()) {
      return res.status(400).json({ success: false, message: 'Provide a reason/reference for a write-off.' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

    if (invoice.balance <= 0) {
      return res.status(400).json({ success: false, message: 'This invoice has already been fully settled' });
    }

    const payableAmount = Math.round(Math.min(numericAmt, invoice.balance) * 100) / 100;

    invoice.payments.push({
      amount: payableAmount,
      date: new Date().toISOString().split('T')[0],
      paid_at: new Date(),
      payment_mode,
      reference: reference || '',
      received_by: req.user ? `${req.user.firstname} ${req.user.lastname}`.trim() || req.user.login : 'Cashier',
      received_by_id: req.user?._id || null,
    });

    await invoice.save();

    // If invoice settles a Pay-at-Counter portal booking, confirm the appointment and assign token
    if (invoice.settlement === 'paid') {
      const pendingAppt = await Appointment.findOne({ payment_id: invoice._id, status: 'pending' });
      if (pendingAppt) {
        pendingAppt.payment_status = 'paid';
        pendingAppt.status = 'confirmed';
        await pendingAppt.save();
      }
    }

    await logAuditAction({
      req,
      action: 'invoice_payment_recorded',
      module: 'billing',
      entity_type: 'Invoice',
      entity_id: invoice._id,
      details: { invoice_number: invoice.invoice_number, amount: payableAmount, payment_mode },
    });

    res.json({
      success: true,
      message: `Payment of $${payableAmount} recorded. Current settlement status: ${invoice.settlement}`,
      data: invoice,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

    const lockedShare = await DoctorShare.findOne({ invoice: invoice._id, status: { $ne: 'pending' } }).lean();
    if (lockedShare) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete an invoice that already has approved or paid doctor shares.',
      });
    }

    await DoctorShare.deleteMany({ invoice: invoice._id });
    await Invoice.findByIdAndDelete(invoice._id);

    res.json({ success: true, message: 'Invoice deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getServices = async (req, res) => {
  try {
    const services = await ServiceCategory.find().sort({ category: 1 });
    res.json({ success: true, data: services });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createService = async (req, res) => {
  try {
    const service = await ServiceCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Billable service created', data: service });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateService = async (req, res) => {
  try {
    const service = await ServiceCategory.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, message: 'Service updated', data: service });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteService = async (req, res) => {
  try {
    const service = await ServiceCategory.findByIdAndDelete(req.params.id);
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, message: 'Service deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
