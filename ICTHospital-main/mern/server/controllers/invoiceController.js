const Invoice = require('../models/Invoice');
const ServiceCategory = require('../models/ServiceCategory');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');

// @desc    Get all invoices
// @route   GET /api/invoices
exports.getInvoices = async (req, res) => {
  try {
    const { status, patient, date } = req.query;
    const filter = {};
    if (patient) filter.patient = patient;
    if (date) filter.date = date;

    let invoices = await Invoice.find(filter)
      .populate('patient', 'name patient_id phone')
      .populate('doctor', 'name department')
      .sort({ createdAt: -1 });

    if (status) {
      invoices = invoices.filter(inv => inv.settlement === status);
    }

    res.json({ success: true, count: invoices.length, data: invoices });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single invoice
// @route   GET /api/invoices/:id
exports.getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('patient')
      .populate('doctor');
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    res.json({ success: true, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create new invoice
// @route   POST /api/invoices
exports.createInvoice = async (req, res) => {
  try {
    const { patient, doctor, items, discount = 0, vat = 0, initial_payment = 0, payment_mode = 'Cash', remarks } = req.body;

    const patientDoc = await Patient.findById(patient);
    if (!patientDoc) return res.status(404).json({ success: false, message: 'Patient not found' });

    let doctorName = '';
    if (doctor) {
      const doc = await Doctor.findById(doctor);
      if (doc) doctorName = doc.name;
    }

    let subtotal = 0;
    const formattedItems = (items || []).map(item => {
      const lineTotal = (item.unit_price || 0) * (item.quantity || 1);
      subtotal += lineTotal;
      return {
        service: item.service || null,
        service_name: item.service_name,
        quantity: item.quantity || 1,
        unit_price: item.unit_price,
        total_price: lineTotal,
      };
    });

    const grossTotal = Math.max(0, subtotal - discount + vat);
    const payments = [];

    if (initial_payment > 0) {
      payments.push({
        amount: Math.min(initial_payment, grossTotal),
        date: new Date().toISOString().split('T')[0],
        payment_mode,
        received_by: req.user ? req.user.firstname : 'Cashier',
      });
    }

    const invoice = await Invoice.create({
      patient,
      patient_name: patientDoc.name,
      doctor: doctor || null,
      doctor_name: doctorName,
      date: new Date().toISOString().split('T')[0],
      items: formattedItems,
      payments,
      amount: subtotal,
      discount,
      vat,
      gross_total: grossTotal,
      remarks: remarks || '',
    });

    res.status(201).json({ success: true, message: 'Invoice generated successfully', data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Record partial or full payment against an invoice
// @route   POST /api/invoices/:id/pay
exports.recordPayment = async (req, res) => {
  try {
    const { amount, payment_mode = 'Cash', reference } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

    if (invoice.balance <= 0) {
      return res.status(400).json({ success: false, message: 'This invoice has already been fully settled' });
    }

    const payableAmount = Math.min(amount, invoice.balance);

    invoice.payments.push({
      amount: payableAmount,
      date: new Date().toISOString().split('T')[0],
      payment_mode,
      reference: reference || '',
      received_by: req.user ? req.user.firstname : 'Cashier',
    });

    await invoice.save();

    res.json({
      success: true,
      message: `Payment of $${payableAmount} recorded. Current settlement status: ${invoice.settlement}`,
      data: invoice,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    List services and fee catalog
// @route   GET /api/invoices/services/all
exports.getServices = async (req, res) => {
  try {
    const services = await ServiceCategory.find().sort({ category: 1 });
    res.json({ success: true, data: services });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add service to catalog
// @route   POST /api/invoices/services
exports.createService = async (req, res) => {
  try {
    const service = await ServiceCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Billable service created', data: service });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update service
// @route   PUT /api/invoices/services/:id
exports.updateService = async (req, res) => {
  try {
    const service = await ServiceCategory.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, message: 'Service updated', data: service });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete service
// @route   DELETE /api/invoices/services/:id
exports.deleteService = async (req, res) => {
  try {
    const service = await ServiceCategory.findByIdAndDelete(req.params.id);
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, message: 'Service deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

