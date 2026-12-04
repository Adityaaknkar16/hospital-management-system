const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const LabOrder = require('../models/LabOrder');
const User = require('../models/User');
const paymentService = require('../services/paymentService');
const { emitToRole, emitToUser, notifyUser, notifyRole } = require('../config/socket');
const { logAuditAction } = require('../middleware/audit');

// Helper to resolve linked patient document from req.user
const resolvePatientForUser = async (user) => {
  if (user.patient_id) {
    const p = await Patient.findById(user.patient_id);
    if (p) return p;
  }
  if (user.patient_code) {
    const p = await Patient.findOne({ patient_id: user.patient_code });
    if (p) return p;
  }
  // Try matching by email
  const p = await Patient.findOne({ email: user.email });
  if (p) {
    user.patient_id = p._id;
    user.patient_code = p.patient_id;
    await user.save();
    return p;
  }

  // Create a patient record if none exists for this patient account
  const newPatient = await Patient.create({
    name: `${user.firstname} ${user.lastname}`.trim() || user.login,
    email: user.email,
    phone: user.phone || '',
    sex: 'Other',
    patient_type: 'General',
  });

  user.patient_id = newPatient._id;
  user.patient_code = newPatient.patient_id;
  await user.save();
  return newPatient;
};

// @desc    Get patient portal profile
// @route   GET /api/portal/profile
// @access  Private (Patient)
exports.getPatientProfile = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    res.json({
      success: true,
      data: {
        user: {
          id: req.user._id,
          name: `${req.user.firstname} ${req.user.lastname}`.trim(),
          email: req.user.email,
          phone: req.user.phone,
        },
        patient,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Search doctors by department, query, availability
// @route   GET /api/portal/doctors
// @access  Public / Patient
exports.searchDoctors = async (req, res) => {
  try {
    const { department, q } = req.query;
    const query = { active: true };

    if (department && department !== 'All') {
      query.department = department;
    }

    if (q) {
      query.$or = [
        { name: { $regex: q, $options: 'i' } },
        { department: { $regex: q, $options: 'i' } },
        { profile: { $regex: q, $options: 'i' } },
      ];
    }

    const doctors = await Doctor.find(query).sort({ department: 1, name: 1 });
    res.json({ success: true, data: doctors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get real-time queue position & wait time estimate for a doctor
// @route   GET /api/portal/wait-estimate/:doctorId
// @access  Public / Patient
exports.getDoctorWaitEstimate = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const date = req.query.date || new Date().toISOString().split('T')[0];

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    // Count patients waiting in queue today
    const waitingPatients = await Appointment.countDocuments({
      doctor: doctorId,
      date,
      status: { $in: ['confirmed', 'arrived'] },
    });

    const inConsultation = await Appointment.findOne({
      doctor: doctorId,
      date,
      status: 'in consultation',
    });

    const avgMins = doctor.avg_consultation_mins || 15;
    const estimatedWaitMins = waitingPatients * avgMins;

    res.json({
      success: true,
      data: {
        doctorId: doctor._id,
        doctorName: doctor.name,
        roomNumber: doctor.room_number || 'Room 101',
        visitFee: doctor.visit_fee,
        patientsAhead: waitingPatients,
        currentlyServingToken: inConsultation ? inConsultation.token_no : null,
        estimatedWaitMins,
        avgConsultationMins: avgMins,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Book appointment online with instant payment & token assignment
// @route   POST /api/portal/book
// @access  Private (Patient)
exports.bookAppointmentOnline = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const { doctor_id, date, time_slot, s_time, e_time, remarks, payment_method } = req.body;

    if (!doctor_id || !date) {
      return res.status(400).json({ success: false, message: 'Doctor and date are required' });
    }

    const doctor = await Doctor.findById(doctor_id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Selected doctor not found' });
    }

    // Calculate next token number for this doctor on this day
    const lastTokenAppt = await Appointment.findOne({
      doctor: doctor._id,
      date,
      token_no: { $ne: null },
    }).sort({ token_no: -1 });

    const token_no = lastTokenAppt && lastTokenAppt.token_no ? lastTokenAppt.token_no + 1 : 1;

    // Calculate patients ahead
    const patientsAhead = await Appointment.countDocuments({
      doctor: doctor._id,
      date,
      status: { $in: ['confirmed', 'arrived'] },
    });

    const avgMins = doctor.avg_consultation_mins || 15;
    const estimated_wait_mins = patientsAhead * avgMins;

    // Create Appointment
    const appointment = new Appointment({
      patient: patient._id,
      patient_name: patient.name,
      doctor: doctor._id,
      doctor_name: doctor.name,
      room_number: doctor.room_number || 'Room 101',
      date,
      time_slot: time_slot || `${s_time || '09:00'} - ${e_time || '09:15'}`,
      s_time: s_time || '09:00',
      e_time: e_time || '09:15',
      remarks: remarks || 'Online Patient Portal Booking',
      status: 'confirmed',
      booked_online: true,
      token_no,
      estimated_wait_mins,
    });

    // Process Mock Payment for Consultation Fee if applicable
    if (doctor.visit_fee > 0) {
      const payment = await paymentService.processPayment({
        amount: doctor.visit_fee,
        purpose: 'consultation',
        reference_id: appointment._id,
        patient_id: patient._id,
        patient_name: patient.name,
        user_id: req.user._id,
        payment_method: payment_method || 'Mock Gateway',
        metadata: {
          doctor_id: doctor._id,
          doctor_name: doctor.name,
          token_no,
          date,
        },
        req,
      });

      appointment.payment_status = 'paid';
      appointment.payment_ref = payment._id;
    } else {
      appointment.payment_status = 'exempt';
    }

    await appointment.save();

    // Real-time broadcasts
    emitToRole('receptionist', 'appointment:new', {
      appointmentId: appointment._id,
      token_no: appointment.token_no,
      patientName: patient.name,
      doctorName: doctor.name,
      roomNumber: appointment.room_number,
      date,
    });

    // Notify Patient
    await notifyUser({
      userId: req.user._id,
      title: 'Appointment Confirmed & Token Issued',
      message: `Your appointment with ${doctor.name} on ${date} is confirmed! Token #${token_no} at ${appointment.room_number}. Est wait: ${estimated_wait_mins} mins.`,
      type: 'queue',
      link: '/portal/bookings',
    });

    await logAuditAction({
      req,
      action: 'PATIENT_ONLINE_BOOKING',
      entity_type: 'Appointment',
      entity_id: appointment._id,
      details: { token_no, doctor: doctor.name, date },
    });

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully',
      data: {
        appointment,
        token_no,
        room_number: appointment.room_number,
        patientsAhead,
        estimated_wait_mins,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get current patient's appointments & tokens
// @route   GET /api/portal/my-bookings
// @access  Private (Patient)
exports.getMyBookings = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const appointments = await Appointment.find({ patient: patient._id })
      .populate('doctor', 'name department room_number visit_fee')
      .populate('payment_ref', 'receipt_number amount payment_method status')
      .sort({ date: -1, token_no: -1 });

    res.json({ success: true, data: appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Cancel patient's own appointment
// @route   PUT /api/portal/my-bookings/:id/cancel
// @access  Private (Patient)
exports.cancelMyBooking = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const appointment = await Appointment.findOne({
      _id: req.params.id,
      patient: patient._id,
    });

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    if (appointment.status === 'completed' || appointment.status === 'in consultation') {
      return res.status(400).json({ success: false, message: 'Cannot cancel an ongoing or completed appointment' });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    emitToRole('receptionist', 'appointment:cancelled', {
      appointmentId: appointment._id,
      token_no: appointment.token_no,
      patientName: patient.name,
    });

    await logAuditAction({
      req,
      action: 'PATIENT_CANCEL_APPOINTMENT',
      entity_type: 'Appointment',
      entity_id: appointment._id,
      details: { token_no: appointment.token_no },
    });

    res.json({ success: true, message: 'Appointment cancelled successfully', data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get patient's prescriptions
// @route   GET /api/portal/my-prescriptions
// @access  Private (Patient)
exports.getMyPrescriptions = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const prescriptions = await Prescription.find({ patient: patient._id })
      .populate('doctor', 'name department room_number')
      .populate('appointment_id', 'date token_no visit_type')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: prescriptions.length, data: prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get patient's lab orders & reports (with payment gating)
// @route   GET /api/portal/my-lab-reports
// @access  Private (Patient)
exports.getMyLabReports = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const orders = await LabOrder.find({ patient: patient._id })
      .populate('doctor', 'name department')
      .populate('payment_ref', 'receipt_number amount payment_method status createdAt')
      .sort({ createdAt: -1 });

    // Process payment gating for patient
    const safeOrders = orders.map((order) => {
      const isPaid = order.payment_status === 'paid' || order.payment_status === 'exempt';
      const isOverridden = order.emergency_override?.is_overridden === true;
      const isUnlocked = isPaid || isOverridden;

      return {
        _id: order._id,
        order_number: order.order_number,
        doctor: order.doctor,
        doctor_name: order.doctor_name,
        date: order.date,
        priority: order.priority,
        room_number: order.room_number,
        slot_time: order.slot_time,
        sample_status: order.sample_status,
        sample_collected_at: order.sample_collected_at,
        total_amount: order.total_amount,
        payment_status: order.payment_status,
        payment_ref: order.payment_ref,
        status: order.status,
        report_date: order.report_date,
        report_summary: isUnlocked ? order.report_summary : 'Results locked pending payment or clinical override.',
        report_file_url: isUnlocked ? order.report_file_url : null,
        isUnlocked,
        isOverridden,
        override_reason: isOverridden ? order.emergency_override.override_reason : null,
        tests: order.tests.map((t) => ({
          test_name: t.test_name,
          category: t.category,
          price: t.price,
          status: t.status,
          unit: isUnlocked ? t.unit : null,
          result: isUnlocked ? t.result : (t.status === 'completed' ? '*** LOCKED (UNPAID) ***' : 'Pending Processing'),
          reference_range: isUnlocked ? t.reference_range : null,
        })),
      };
    });

    res.json({ success: true, count: safeOrders.length, data: safeOrders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Pay for lab order online
// @route   POST /api/portal/my-lab-reports/:id/pay
// @access  Private (Patient)
exports.payLabOrder = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const order = await LabOrder.findOne({ _id: req.params.id, patient: patient._id });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Lab order not found' });
    }

    if (order.payment_status === 'paid') {
      return res.status(400).json({ success: false, message: 'This lab investigation has already been paid.' });
    }

    const { payment_method = 'mock_card' } = req.body;

    const paymentResult = await paymentService.authorizeAndCapturePayment({
      patient_id: patient._id,
      patient_name: patient.name,
      amount: order.total_amount || 30,
      payment_type: 'lab',
      reference_id: order._id,
      payment_method,
      notes: `Lab investigation payment for ${order.order_number}`,
      user: req.user,
      req,
    });

    order.payment_status = 'paid';
    order.payment_ref = paymentResult.payment._id;
    await order.save();

    res.json({
      success: true,
      message: `Payment of $${order.total_amount} approved! Lab report is now unlocked.`,
      receipt: paymentResult.payment.receipt_number,
      data: order,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


