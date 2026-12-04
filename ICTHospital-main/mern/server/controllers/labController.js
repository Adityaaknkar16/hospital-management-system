const LabOrder = require('../models/LabOrder');
const LabCategory = require('../models/LabCategory');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');

// @desc    Get lab orders list
// @route   GET /api/lab
exports.getLabOrders = async (req, res) => {
  try {
    const { status, patient, doctor } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (patient) filter.patient = patient;
    if (doctor) filter.doctor = doctor;

    const orders = await LabOrder.find(filter)
      .populate('patient', 'name patient_id phone')
      .populate('doctor', 'name department')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: orders.length, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single lab order
// @route   GET /api/lab/:id
exports.getLabOrderById = async (req, res) => {
  try {
    const order = await LabOrder.findById(req.params.id)
      .populate('patient')
      .populate('doctor');
    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });
    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create lab order
// @route   POST /api/lab
exports.createLabOrder = async (req, res) => {
  try {
    const { patient, doctor, date, tests, report_summary } = req.body;

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
    ]);

    if (!patientDoc || !doctorDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Doctor not found' });
    }

    const order = await LabOrder.create({
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
      date: date || new Date().toISOString().split('T')[0],
      tests: tests || [],
      report_summary: report_summary || '',
      status: 'pending',
    });

    res.status(201).json({ success: true, message: 'Laboratory request submitted', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update lab test results (part-reportable)
// @route   POST /api/lab/:id/results
exports.saveResults = async (req, res) => {
  try {
    const order = await LabOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });

    const { tests, report_summary } = req.body;
    if (tests && Array.isArray(tests)) {
      order.tests = tests;
    }
    if (report_summary !== undefined) {
      order.report_summary = report_summary;
    }

    // Determine overall status
    const allCompleted = order.tests.length > 0 && order.tests.every(t => t.status === 'completed' && t.result);
    const anyCompleted = order.tests.some(t => t.status === 'completed' || t.result);

    if (allCompleted) {
      order.status = 'completed';
      order.report_date = new Date().toISOString().split('T')[0];
    } else if (anyCompleted) {
      order.status = 'part-reported';
    } else {
      order.status = 'pending';
    }

    await order.save();
    res.json({ success: true, message: 'Lab results saved successfully', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete lab order
// @route   DELETE /api/lab/:id
exports.deleteLabOrder = async (req, res) => {
  try {
    const order = await LabOrder.findByIdAndDelete(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });
    res.json({ success: true, message: 'Lab order deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get lab catalogue
// @route   GET /api/lab/catalogue
exports.getCatalogue = async (req, res) => {
  try {
    const catalogue = await LabCategory.find().sort({ category: 1 });
    res.json({ success: true, data: catalogue });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add to lab catalogue
// @route   POST /api/lab/catalogue
exports.createCatalogueItem = async (req, res) => {
  try {
    const item = await LabCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Lab test added to catalogue', data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

