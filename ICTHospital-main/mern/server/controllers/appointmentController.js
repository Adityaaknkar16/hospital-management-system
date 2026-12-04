const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');

// @desc    Get appointments list (with filters by date, doctor, patient, status)
// @route   GET /api/appointments
exports.getAppointments = async (req, res) => {
  try {
    const { date, doctor, patient, status } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (doctor) filter.doctor = doctor;
    if (patient) filter.patient = patient;
    if (status) filter.status = status;

    const appointments = await Appointment.find(filter)
      .populate('patient', 'name patient_id phone')
      .populate('doctor', 'name department')
      .sort({ date: -1, s_time: 1 });

    res.json({ success: true, count: appointments.length, data: appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single appointment
// @route   GET /api/appointments/:id
exports.getAppointmentById = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient')
      .populate('doctor');
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
    res.json({ success: true, data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create appointment with slot clash check
// @route   POST /api/appointments
exports.createAppointment = async (req, res) => {
  try {
    const { patient, doctor, date, time_slot, s_time, e_time, remarks, visit_type, mode } = req.body;

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
    ]);

    if (!patientDoc) return res.status(404).json({ success: false, message: 'Patient not found' });
    if (!doctorDoc) return res.status(404).json({ success: false, message: 'Doctor not found' });

    // Check for double booking clash on the exact slot for this doctor
    if (s_time && e_time) {
      const clash = await Appointment.findOne({
        doctor,
        date,
        status: { $ne: 'cancelled' },
        $or: [
          { s_time: { $lt: e_time, $gte: s_time } },
          { e_time: { $gt: s_time, $lte: e_time } },
          { s_time: { $lte: s_time }, e_time: { $gte: e_time } },
        ],
      });

      if (clash) {
        return res.status(409).json({
          success: false,
          message: `Slot conflict: Dr. ${doctorDoc.name} already has an appointment booked during this time window.`,
        });
      }
    }

    const appointment = await Appointment.create({
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
      date,
      time_slot: time_slot || `${s_time || ''} - ${e_time || ''}`,
      s_time,
      e_time,
      remarks,
      visit_type: visit_type || 'Consultation',
      mode: mode || 'in-person',
    });

    res.status(201).json({ success: true, message: 'Appointment booked successfully', data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update appointment details or status
// @route   PUT /api/appointments/:id
exports.updateAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    Object.assign(appointment, req.body);
    await appointment.save();

    res.json({ success: true, message: 'Appointment updated successfully', data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Cancel appointment
// @route   DELETE /api/appointments/:id
exports.cancelAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'cancelled';
    await appointment.save();

    res.json({ success: true, message: 'Appointment cancelled successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

