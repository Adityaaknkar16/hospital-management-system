const Radiology = require('../models/Radiology');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');

// @desc    List radiology exams & reports
// @route   GET /api/radiology
exports.getRadiologyList = async (req, res) => {
  try {
    const { status, patient } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (patient) filter.patient = patient;

    const list = await Radiology.find(filter)
      .populate('patient', 'name patient_id phone')
      .populate('doctor', 'name department')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Order radiology exam
// @route   POST /api/radiology
exports.createRadiologyOrder = async (req, res) => {
  try {
    const { patient, doctor, exam_name, category } = req.body;

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
    ]);

    if (!patientDoc || !doctorDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Doctor not found' });
    }

    const order = await Radiology.create({
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
      exam_name,
      category: category || 'X-Ray',
      date: new Date().toISOString().split('T')[0],
      status: 'requested',
    });

    res.status(201).json({ success: true, message: 'Radiology exam requested', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update radiology findings & report
// @route   PUT /api/radiology/:id
exports.updateFindings = async (req, res) => {
  try {
    const { findings, impression, status, img_url } = req.body;
    const order = await Radiology.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Radiology record not found' });

    if (findings !== undefined) order.findings = findings;
    if (impression !== undefined) order.impression = impression;
    if (img_url !== undefined) order.img_url = img_url;
    order.status = status || 'completed';

    await order.save();
    res.json({ success: true, message: 'Radiology report updated', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

