const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const Invoice = require('../models/Invoice');
const Admission = require('../models/Admission');
const Prescription = require('../models/Prescription');
const LabOrder = require('../models/LabOrder');
const MedicalHistory = require('../models/MedicalHistory');

// @desc    Get patients list with search and pagination
// @route   GET /api/patients
exports.getPatients = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 25;
    const term = (req.query.q || '').trim();

    const query = {};
    if (term) {
      const regex = new RegExp(term, 'i');
      query.$or = [
        { name: regex },
        { patient_id: regex },
        { cnic: regex },
        { phone: regex },
        { email: regex },
        { old_mrn: regex },
      ];
    }

    const total = await Patient.countDocuments(query);
    const patients = await Patient.find(query)
      .populate('doctor', 'name department')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: patients,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single patient by ID with full clinical history
// @route   GET /api/patients/:id
exports.getPatientById = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id).populate('doctor', 'name department phone');
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    // Aggregate clinical records
    const [appointments, invoices, admissions, prescriptions, labOrders, history] = await Promise.all([
      Appointment.find({ patient: patient._id }).sort({ date: -1 }).limit(10),
      Invoice.find({ patient: patient._id }).sort({ createdAt: -1 }),
      Admission.find({ patient: patient._id }).sort({ a_time: -1 }),
      Prescription.find({ patient: patient._id }).sort({ date: -1 }),
      LabOrder.find({ patient: patient._id }).sort({ date: -1 }),
      MedicalHistory.find({ patient: patient._id }).sort({ date: -1 }),
    ]);

    res.json({
      success: true,
      data: {
        patient,
        records: {
          appointments,
          invoices,
          admissions,
          prescriptions,
          labOrders,
          history,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create new patient
// @route   POST /api/patients
exports.createPatient = async (req, res) => {
  try {
    const data = { ...req.body };

    if (data.doctor) {
      const doc = await Doctor.findById(data.doctor);
      if (doc) data.doctor_name = doc.name;
    }

    const patient = await Patient.create(data);
    res.status(201).json({ success: true, message: 'Patient registered successfully', data: patient });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update patient
// @route   PUT /api/patients/:id
exports.updatePatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    if (req.body.doctor && req.body.doctor !== String(patient.doctor)) {
      const doc = await Doctor.findById(req.body.doctor);
      if (doc) req.body.doctor_name = doc.name;
    }

    Object.assign(patient, req.body);
    await patient.save();

    res.json({ success: true, message: 'Patient updated successfully', data: patient });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete patient
// @route   DELETE /api/patients/:id
exports.deletePatient = async (req, res) => {
  try {
    const patient = await Patient.findByIdAndDelete(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
    res.json({ success: true, message: 'Patient record deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get patient card / wristband data
// @route   GET /api/patients/:id/card
exports.getPatientCard = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    res.json({
      success: true,
      data: {
        patient_id: patient.patient_id,
        name: patient.name,
        age: patient.age,
        sex: patient.sex,
        bloodgroup: patient.bloodgroup,
        phone: patient.phone,
        cnic: patient.cnic,
        registration_date: patient.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get patient medical history
// @route   GET /api/patients/:id/history
exports.getMedicalHistory = async (req, res) => {
  try {
    const history = await MedicalHistory.find({ patient: req.params.id }).sort({ date: -1 });
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add medical history note
// @route   POST /api/patients/:id/history
exports.addMedicalHistory = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

    const entry = await MedicalHistory.create({
      patient: patient._id,
      patient_name: patient.name,
      title: req.body.title,
      description: req.body.description || '',
      category: req.body.category || 'Other',
      date: req.body.date || new Date().toISOString().split('T')[0],
      img_url: req.body.img_url || '',
    });

    res.status(201).json({ success: true, message: 'Medical history recorded', data: entry });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

