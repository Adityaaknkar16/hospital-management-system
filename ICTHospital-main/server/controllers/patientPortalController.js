const Patient = require('../models/Patient');
const PatientType = require('../models/PatientType');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const LabOrder = require('../models/LabOrder');
const Invoice = require('../models/Invoice');
const PaymentGateway = require('../models/PaymentGateway');
const ServiceCategory = require('../models/ServiceCategory');
const { priceFor } = require('../services/priceListService');
const { calculateSharesForInvoice } = require('../services/shareCalculator');
const paymentService = require('../services/paymentService');
const { withTransaction } = require('../utils/transaction');
const { newRoomName, roomUrl } = require('../utils/telemedicine');
const { computeFreeSlots } = require('../utils/slots');
const { buildPatientEmailFilter } = require('../utils/patientSearch');
const { readLabReportFile } = require('../utils/fileStorage');
const { emitToRoles, emitToRole, emitToPatient, notifyUser } = require('../config/socket');
const { logAuditAction } = require('../middleware/audit');

// Helper to resolve linked patient document from req.user
const resolvePatientForUser = async (user, session = null) => {
  if (user.patient_id) {
    const p = await Patient.findById(user.patient_id).session(session || null);
    if (p) return p;
  }
  if (user.patient_code) {
    const p = await Patient.findOne({ patient_id: user.patient_code }).session(session || null);
    if (p) return p;
  }
  const emailFilter = buildPatientEmailFilter(user.email);
  const p = emailFilter ? await Patient.findOne(emailFilter).session(session || null) : null;
  if (p) {
    user.patient_id = p._id;
    user.patient_code = p.patient_id;
    await user.save(session ? { session } : undefined);
    return p;
  }

  const [newPatient] = await Patient.create(
    [
      {
        name: `${user.firstname} ${user.lastname}`.trim() || user.login,
        email: user.email,
        phone: user.phone || '',
        sex: 'Other',
        patient_type: 'General',
        branch_id: user.branch_id || null,
      },
    ],
    session ? { session } : undefined
  );

  user.patient_id = newPatient._id;
  user.patient_code = newPatient.patient_id;
  await user.save(session ? { session } : undefined);
  return newPatient;
};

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

exports.getPortalDepartments = async (req, res) => {
  try {
    const [depts, docDepts] = await Promise.all([
      Department.find().sort({ name: 1 }).lean(),
      Doctor.distinct('department', { active: true }),
    ]);

    const seen = new Set(depts.map((d) => String(d.name || '').trim()).filter(Boolean));
    const list = [...depts];
    for (const dName of docDepts) {
      const clean = String(dName || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push({ _id: clean, name: clean, description: '' });
      }
    }

    list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    res.json({ success: true, data: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPaymentOptions = async (req, res) => {
  try {
    const enabledGateways = await PaymentGateway.find({ status: 'enabled' })
      .select('name status')
      .sort({ name: 1 })
      .lean();

    res.json({
      success: true,
      data: {
        gateways: enabledGateways,
        methods: ['Credit/Debit Card', 'UPI / NetBanking', 'Mock Gateway'],
        allowCounterFallback: true,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.searchDoctors = async (req, res) => {
  try {
    const { department, q, day, date } = req.query;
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

    if (day && day !== 'All') {
      query.weekly_slots = { $elemMatch: { day, active: { $ne: false } } };
    }

    const doctors = await Doctor.find(query).sort({ department: 1, name: 1 }).lean();
    const targetDate = date || new Date().toISOString().split('T')[0];

    const waitingCounts = await Appointment.aggregate([
      {
        $match: {
          doctor: { $in: doctors.map((d) => d._id) },
          date: targetDate,
          status: { $in: ['confirmed', 'arrived'] },
        },
      },
      { $group: { _id: '$doctor', count: { $sum: 1 } } },
    ]);

    const waitMap = new Map(waitingCounts.map((w) => [String(w._id), w.count]));
    const enriched = doctors.map((d) => {
      const ahead = waitMap.get(String(d._id)) || 0;
      const avg = d.avg_consultation_mins || 15;
      return {
        ...d,
        room_number: d.room_number || 'Room 101',
        patientsAhead: ahead,
        estimatedWaitMins: ahead * avg,
      };
    });

    res.json({ success: true, data: enriched });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDoctorWaitEstimate = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const date = req.query.date || new Date().toISOString().split('T')[0];

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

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
        department: doctor.department,
        roomNumber: doctor.room_number || 'Room 101',
        visitFee: doctor.visit_fee,
        weeklySlots: doctor.weekly_slots || [],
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

exports.getPortalFreeSlots = async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const { notFound, slots, message } = await computeFreeSlots(req.params.doctorId, date);
    if (notFound) return res.status(404).json({ success: false, message: 'Doctor not found' });
    res.json({ success: true, data: slots, ...(message ? { message } : {}) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.bookAppointmentOnline = async (req, res) => {
  try {
    const {
      doctor_id,
      date,
      time_slot,
      s_time,
      e_time,
      remarks,
      visit_type = 'Consultation',
      mode = 'in-person',
      payment_mode = 'online', // 'online' | 'counter'
      payment_method = 'Credit/Debit Card',
      gateway_id = null,
      gateway_provider = 'mock_hospital_gateway',
      simulate_failure = false,
    } = req.body || {};

    if (!doctor_id || !date) {
      return res.status(400).json({ success: false, message: 'Doctor and date are required' });
    }
    if (!['online', 'counter'].includes(payment_mode)) {
      return res.status(400).json({ success: false, message: 'payment_mode must be online or counter' });
    }

    const branchId = req.headers['x-branch-id'] || req.user.branch_id || null;

    const result = await withTransaction(async (session) => {
      const patient = await resolvePatientForUser(req.user, session);
      const doctor = await Doctor.findById(doctor_id).session(session || null);
      if (!doctor) {
        const err = new Error('Selected doctor not found');
        err.statusCode = 404;
        throw err;
      }

      if (s_time && e_time) {
        const clash = await Appointment.findOne({
          doctor: doctor._id,
          date,
          status: { $ne: 'cancelled' },
          $or: [
            { s_time: { $lt: e_time, $gte: s_time } },
            { e_time: { $gt: s_time, $lte: e_time } },
            { s_time: { $lte: s_time }, e_time: { $gte: e_time } },
          ],
        }).session(session || null);

        if (clash) {
          const err = new Error('Selected clinic slot is already booked. Please choose another time.');
          err.statusCode = 409;
          throw err;
        }
      }

      const patientsAhead = await Appointment.countDocuments({
        doctor: doctor._id,
        date,
        status: { $in: ['confirmed', 'arrived'] },
      }).session(session || null);

      const avgMins = doctor.avg_consultation_mins || 15;
      const estimated_wait_mins = patientsAhead * avgMins;
      const room = doctor.room_number || 'Room 101';
      const videoRoom = mode === 'video' ? await newRoomName() : '';

      // Resolve consultation fee via priceListService if configured, fallback to doctor.visit_fee
      let consultationFee = Number(doctor.visit_fee) || 0;
      const consultSvc = await ServiceCategory.findOne({
        service_kind: { $in: ['consultation', 'Consultation'] },
      }).session(session || null);

      let ptDoc = null;
      if (patient.patient_type_id) {
        ptDoc = await PatientType.findById(patient.patient_type_id).session(session || null);
      }
      if (consultSvc && ptDoc) {
        const tierFee = await priceFor(consultSvc, ptDoc._id, 'opd');
        if (tierFee > 0 && consultationFee <= 0) {
          consultationFee = tierFee;
        }
      }

      const appointment = new Appointment({
        patient: patient._id,
        patient_name: patient.name,
        doctor: doctor._id,
        doctor_name: doctor.name,
        room_number: room,
        date,
        time_slot: time_slot || (s_time && e_time ? `${s_time} - ${e_time}` : ''),
        s_time: s_time || '',
        e_time: e_time || '',
        remarks: remarks || 'Online Patient Portal Booking',
        visit_type,
        mode,
        video_room: videoRoom,
        status: 'pending',
        payment_status: 'unpaid',
        payment_mode: consultationFee <= 0 ? 'exempt' : payment_mode,
        booked_online: true,
        estimated_wait_mins,
        branch_id: branchId || patient.branch_id || null,
      });

      let payment = null;
      let invoice = null;

      if (consultationFee <= 0) {
        appointment.status = 'confirmed';
        appointment.payment_status = 'exempt';
        await appointment.save(session ? { session } : undefined);
      } else if (payment_mode === 'counter') {
        const [inv] = await Invoice.create(
          [
            {
              patient: patient._id,
              patient_name: patient.name,
              patient_type_id: patient.patient_type_id || ptDoc?._id || null,
              patient_type_name: patient.patient_type || 'General',
              doctor: doctor._id,
              doctor_name: doctor.name,
              care_setting: 'opd',
              date,
              items: [
                {
                  service: consultSvc?._id || null,
                  service_name: consultSvc?.category || `OPD Consultation (${doctor.name})`,
                  doctor: doctor._id,
                  department: doctor.department,
                  service_kind: 'consultation',
                  quantity: 1,
                  unit_price: consultationFee,
                  total_price: consultationFee,
                },
              ],
              amount: consultationFee,
              discount: 0,
              vat: 0,
              gross_total: consultationFee,
              payments: [],
              remarks: `Portal booking (Pay at Counter) - ${date}`,
              created_by: req.user._id,
              branch_id: branchId || null,
            },
          ],
          session ? { session } : undefined
        );
        invoice = inv;
        appointment.payment_id = invoice._id;
        appointment.status = 'pending';
        appointment.payment_status = 'unpaid';
        await appointment.save(session ? { session } : undefined);
      } else {
        // Payment is required before appointment confirmation
        payment = await paymentService.processPayment({
          amount: consultationFee,
          purpose: 'consultation',
          reference_id: appointment._id,
          patient_id: patient._id,
          patient_name: patient.name,
          user_id: req.user._id,
          payment_method,
          gateway_id,
          gateway_provider,
          simulate_failure: Boolean(simulate_failure),
          metadata: {
            doctor_id: doctor._id,
            doctor_name: doctor.name,
            date,
          },
          req,
          session,
        });

        const invoiceMode =
          payment_method === 'Credit/Debit Card'
            ? 'Card'
            : payment_method === 'UPI / NetBanking'
            ? 'Online'
            : 'Online';

        const [inv] = await Invoice.create(
          [
            {
              patient: patient._id,
              patient_name: patient.name,
              patient_type_id: patient.patient_type_id || ptDoc?._id || null,
              patient_type_name: patient.patient_type || 'General',
              doctor: doctor._id,
              doctor_name: doctor.name,
              care_setting: 'opd',
              date,
              items: [
                {
                  service: consultSvc?._id || null,
                  service_name: consultSvc?.category || `OPD Consultation (${doctor.name})`,
                  doctor: doctor._id,
                  department: doctor.department,
                  service_kind: 'consultation',
                  quantity: 1,
                  unit_price: consultationFee,
                  total_price: consultationFee,
                },
              ],
              amount: consultationFee,
              discount: 0,
              vat: 0,
              gross_total: consultationFee,
              payments: [
                {
                  amount: consultationFee,
                  date: new Date().toISOString().split('T')[0],
                  paid_at: new Date(),
                  payment_mode: invoiceMode,
                  reference: payment.receipt_number || payment.transaction_id,
                  received_by: 'Patient Portal',
                  received_by_id: req.user._id,
                },
              ],
              remarks: `Portal online payment (${payment.receipt_number || payment.transaction_id})`,
              created_by: req.user._id,
              branch_id: branchId || null,
            },
          ],
          session ? { session } : undefined
        );
        invoice = inv;

        appointment.status = 'confirmed';
        appointment.payment_status = 'paid';
        appointment.payment_ref = payment._id;
        appointment.payment_id = invoice._id;
        await appointment.save(session ? { session } : undefined);
      }

      return {
        patient,
        doctor,
        appointment,
        payment,
        invoice,
        room,
        patientsAhead,
        estimated_wait_mins,
        videoRoom,
      };
    });

    if (result.invoice) {
      await calculateSharesForInvoice(result.invoice).catch(() => {});
    }

    const { patient, doctor, appointment, payment, invoice, room, patientsAhead, estimated_wait_mins, videoRoom } =
      result;

    emitToRoles(['admin', 'receptionist', 'doctor'], 'appointment:new', {
      appointmentId: appointment._id,
      token_no: appointment.token_no,
      doctorName: doctor.name,
      roomNumber: room,
      status: appointment.status,
      date,
    });

    const isCounter = appointment.payment_status === 'unpaid';
    await notifyUser({
      userId: req.user._id,
      title: isCounter ? 'Appointment Reserved (Pay at Counter)' : 'Appointment Confirmed & Token Issued',
      message: isCounter
        ? `Reservation for ${doctor.name} (${room}) on ${date} is held (${invoice?.invoice_number}). Please pay $${doctor.visit_fee} at reception counter to confirm your token.`
        : `Confirmed with ${doctor.name} on ${date}. Token #${appointment.token_no} at ${room}. Est. wait: ${estimated_wait_mins} mins.`,
      type: 'queue',
      link: '/portal/bookings',
    });

    await logAuditAction({
      userId: req.user._id,
      action: isCounter ? 'patient_portal_counter_reservation' : 'patient_portal_online_booking',
      module: 'portal',
      entity_type: 'Appointment',
      entity_id: appointment._id,
      details: {
        token_no: appointment.token_no,
        payment_mode: appointment.payment_mode,
        payment_status: appointment.payment_status,
        invoice_number: invoice?.invoice_number || null,
        doctor: doctor.name,
        date,
      },
      req,
    });

    const video_url = videoRoom ? await roomUrl(videoRoom) : '';

    res.status(201).json({
      success: true,
      message: isCounter
        ? 'Booking reserved for Pay at Counter. Complete payment at front desk to receive your queue token.'
        : 'Appointment confirmed and token issued',
      data: {
        appointment,
        patient_id: patient.patient_id,
        patient_name: patient.name,
        doctor_name: doctor.name,
        department: doctor.department,
        token_no: appointment.token_no,
        room_number: room,
        patientsAhead,
        estimated_wait_mins,
        payment_status: appointment.payment_status,
        payment_mode: appointment.payment_mode,
        invoice,
        payment,
        video_url,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.getMyBookings = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const appointments = await Appointment.find({ patient: patient._id })
      .populate('doctor', 'name department room_number visit_fee')
      .populate('payment_ref', 'receipt_number amount payment_method status')
      .populate('payment_id', 'invoice_number gross_total payments')
      .sort({ date: -1, token_no: -1, createdAt: -1 });

    res.json({ success: true, data: appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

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
      date: appointment.date,
    });

    await logAuditAction({
      userId: req.user._id,
      action: 'patient_cancel_appointment',
      module: 'portal',
      entity_type: 'Appointment',
      entity_id: appointment._id,
      details: { token_no: appointment.token_no },
      req,
    });

    res.json({ success: true, message: 'Appointment cancelled successfully', data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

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

exports.getMyLabReports = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const orders = await LabOrder.find({ patient: patient._id })
      .populate('doctor', 'name department')
      .populate('payment_ref', 'receipt_number amount payment_method status createdAt')
      .sort({ createdAt: -1 });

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
        has_report_file: Boolean(order.report_file?.storage_key || order.report_file_url),
        report_file_name: isUnlocked ? (order.report_file?.original_name || '') : null,
        report_file_mime: isUnlocked ? (order.report_file?.mime_type || '') : null,
        report_file_url:
          isUnlocked && (order.report_file?.storage_key || order.report_file_url)
            ? order.report_file?.storage_key
              ? `/api/portal/my-lab-reports/${order._id}/file`
              : order.report_file_url
            : null,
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

exports.downloadMyLabReportFile = async (req, res) => {
  try {
    const patient = await resolvePatientForUser(req.user);
    const order = await LabOrder.findOne({ _id: req.params.id, patient: patient._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Lab order not found' });
    }

    const isPaid = order.payment_status === 'paid' || order.payment_status === 'exempt';
    const isOverridden = order.emergency_override?.is_overridden === true;
    if (!isPaid && !isOverridden) {
      return res.status(403).json({
        success: false,
        paymentRequired: true,
        message: 'Laboratory investigation fee is unpaid. Complete payment or clinical emergency override to download report.',
        total_amount: order.total_amount,
        order_number: order.order_number,
      });
    }

    if (!order.report_file?.storage_key) {
      return res.status(404).json({ success: false, message: 'No uploaded report file exists for this order.' });
    }

    const buf = await readLabReportFile(order.report_file);
    const safeName = (order.report_file.original_name || order.report_file.filename || 'lab-report').replace(/["\r\n]/g, '');

    res.setHeader('Content-Type', order.report_file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buf);
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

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

    const { payment_method = 'Credit/Debit Card', gateway_id = null } = req.body || {};

    const payment = await paymentService.processPayment({
      amount: order.total_amount || 30,
      purpose: 'lab_order',
      reference_id: order._id,
      patient_id: patient._id,
      patient_name: patient.name,
      user_id: req.user._id,
      payment_method,
      gateway_id,
      metadata: { order_number: order.order_number },
      req,
    });

    order.payment_status = 'paid';
    order.payment_ref = payment._id;
    await order.save();

    res.json({
      success: true,
      message: `Payment of $${order.total_amount} approved! Lab report is now unlocked.`,
      receipt: payment.receipt_number,
      data: order,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
