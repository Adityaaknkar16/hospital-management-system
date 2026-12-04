const Consultation = require('../models/Consultation');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

// @desc    List consultations
// @route   GET /api/consultations
exports.getConsultations = async (req, res) => {
  try {
    const { patient, doctor } = req.query;
    const filter = {};
    if (patient) filter.patient = patient;
    if (doctor) filter.doctor = doctor;

    const list = await Consultation.find(filter)
      .populate('patient', 'name patient_id age sex')
      .populate('doctor', 'name department')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Save consultation examination notes
// @route   POST /api/consultations
exports.saveConsultation = async (req, res) => {
  try {
    const { appointment, patient, doctor, chief_complaint, examination, diagnosis, treatment_plan, follow_up_date, notes } = req.body;

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
    ]);

    if (!patientDoc || !doctorDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Doctor not found' });
    }

    const consultation = await Consultation.create({
      appointment: appointment || null,
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
      date: new Date().toISOString().split('T')[0],
      chief_complaint,
      examination,
      diagnosis,
      treatment_plan,
      follow_up_date,
      notes,
    });

    if (appointment) {
      await Appointment.findByIdAndUpdate(appointment, { status: 'completed' });
    }

    res.status(201).json({ success: true, message: 'Consultation notes saved', data: consultation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

