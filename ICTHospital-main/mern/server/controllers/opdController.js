const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');

// @desc    Live OPD queue (waiting, in consultation, done)
// @route   GET /api/opd/queue
exports.getQueue = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const { doctor, date } = req.query;

    const filter = {
      date: date || today,
      status: { $in: ['confirmed', 'arrived', 'in consultation'] },
    };
    if (doctor) filter.doctor = doctor;

    const queue = await Appointment.find(filter)
      .populate('patient', 'name patient_id age sex phone')
      .populate('doctor', 'name department')
      .sort({ token_no: 1, s_time: 1 });

    res.json({ success: true, count: queue.length, data: queue });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Walk-in OPD patient registration and token allocation
// @route   POST /api/opd/walk-in
exports.walkIn = async (req, res) => {
  try {
    const { patient, doctor, visit_type = 'Consultation', b_p, pulse, temprature, weight, remarks } = req.body;

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
    ]);

    if (!patientDoc || !doctorDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Doctor not found' });
    }

    const today = new Date().toISOString().split('T')[0];

    const appointment = await Appointment.create({
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
      date: today,
      status: 'arrived',
      visit_type,
      b_p: b_p || '',
      pulse: pulse || '',
      temprature: temprature || '',
      weight: weight || '',
      remarks: remarks || 'Walk-in patient',
    });

    res.status(201).json({
      success: true,
      message: `Token #${appointment.token_no} generated for Dr. ${doctorDoc.name}`,
      data: appointment,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Patient check-in at front desk (generates token & records vitals)
// @route   POST /api/opd/:id/check-in
exports.checkIn = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'arrived';
    if (req.body.b_p) appointment.b_p = req.body.b_p;
    if (req.body.pulse) appointment.pulse = req.body.pulse;
    if (req.body.temprature) appointment.temprature = req.body.temprature;
    if (req.body.weight) appointment.weight = req.body.weight;

    await appointment.save();

    res.json({
      success: true,
      message: `Checked in. Assigned Token #${appointment.token_no}`,
      data: appointment,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Doctor calls patient into room
// @route   POST /api/opd/:id/call-in
exports.callIn = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'in consultation';
    appointment.consult_started_at = new Date();
    await appointment.save();

    res.json({ success: true, message: 'Consultation started', data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark consultation done
// @route   POST /api/opd/:id/done
exports.done = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'completed';
    appointment.checked_out_at = new Date();
    await appointment.save();

    res.json({ success: true, message: 'Consultation marked completed', data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

