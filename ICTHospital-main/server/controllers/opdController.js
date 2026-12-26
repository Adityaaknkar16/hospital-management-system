const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');
const PatientType = require('../models/PatientType');
const VisitFee = require('../models/VisitFee');
const ServiceCategory = require('../models/ServiceCategory');
const Invoice = require('../models/Invoice');
const { priceFor } = require('../services/priceListService');
const { calculateSharesForInvoice } = require('../services/shareCalculator');
const User = require('../models/User');
const { newRoomName, roomUrl } = require('../utils/telemedicine');
const { computeFreeSlots } = require('../utils/slots');
const { emitToRoles, emitToPatient, emitToRole, notifyUser } = require('../config/socket');
const { logAuditAction } = require('../middleware/audit');

const LabOrder = require('../models/LabOrder');
const Radiology = require('../models/Radiology');
const Prescription = require('../models/Prescription');
const { STAFF_QUEUE_ROLES } = require('../services/diagnosticEventService');

// Broadcast queue updates strictly to authenticated staff role rooms (never unauthenticated global broadcast)
const broadcastQueueUpdate = (extraData = {}) => {
  emitToRoles(STAFF_QUEUE_ROLES, 'queue:updated', { timestamp: new Date(), ...extraData });
};

exports.getQueue = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const { doctor, date, includeAll } = req.query;
    const branchId = req.headers['x-branch-id'] || req.query.branch_id || null;

    const filter = {
      date: date || today,
    };

    if (includeAll === 'true') {
      filter.status = {
        $in: ['pending', 'confirmed', 'arrived', 'in consultation', 'awaiting_reports', 'skipped', 'no-show', 'completed'],
      };
    } else {
      filter.status = { $in: ['confirmed', 'arrived', 'in consultation', 'awaiting_reports', 'skipped'] };
    }

    if (doctor) filter.doctor = doctor;
    if (branchId) {
      filter.$or = [{ branch_id: branchId }, { branch_id: null }];
    }

    const queue = await Appointment.find(filter)
      .populate('patient', 'name patient_id age sex phone bloodgroup')
      .populate('doctor', 'name department room_number avg_consultation_mins')
      .lean();

    // Priority ordering: emergency (1), urgent (2), normal (3)
    const priorityWeight = { emergency: 1, urgent: 2, normal: 3 };
    const statusWeight = {
      'in consultation': 1,
      arrived: 2,
      confirmed: 3,
      awaiting_reports: 4,
      skipped: 5,
      pending: 6,
      'no-show': 7,
      completed: 8,
    };

    queue.sort((a, b) => {
      const pA = priorityWeight[a.priority] || 3;
      const pB = priorityWeight[b.priority] || 3;
      if (pA !== pB) return pA - pB;

      const sA = statusWeight[a.status] || 99;
      const sB = statusWeight[b.status] || 99;
      if (sA !== sB) return sA - sB;

      return (a.token_no || 999) - (b.token_no || 999);
    });

    const queueDate = filter.date || new Date().toISOString().split('T')[0];
    const apptIds = queue.map((q) => q._id);
    const patientIds = queue.map((q) => q.patient?._id || q.patient).filter(Boolean);

    const [labOrders, radOrders, rxOrders] = queue.length > 0
      ? await Promise.all([
          LabOrder.find({
            $or: [
              { appointment_id: { $in: apptIds } },
              { patient: { $in: patientIds }, date: queueDate },
            ],
          })
            .select('order_number patient doctor assigned_to assigned_to_name appointment_id date status sample_status payment_status emergency_override report_file report_file_url room_number slot_time tests priority createdAt')
            .sort({ createdAt: -1 })
            .lean(),
          Radiology.find({
            $or: [
              { appointment_id: { $in: apptIds } },
              { patient: { $in: patientIds }, date: queueDate },
            ],
          })
            .select('order_number patient assigned_to assigned_to_name appointment_id date exam_name modality urgent status createdAt')
            .sort({ createdAt: -1 })
            .lean(),
          Prescription.find({
            $or: [
              { appointment_id: { $in: apptIds } },
              { patient: { $in: patientIds }, date: queueDate },
            ],
          })
            .select('rx_number patient assigned_to assigned_to_name appointment_id date dispense_status items createdAt')
            .sort({ createdAt: -1 })
            .lean(),
        ])
      : [[], [], []];

    const enrichedQueue = queue.map((q) => {
      const qIdStr = String(q._id);
      const qPatientStr = String(q.patient?._id || q.patient || '');

      const matchingLabs = labOrders.filter((o) => {
        if (o.appointment_id) return String(o.appointment_id) === qIdStr;
        return String(o.patient?._id || o.patient || '') === qPatientStr;
      });
      const matchingRads = radOrders.filter((r) => {
        if (r.appointment_id) return String(r.appointment_id) === qIdStr;
        return String(r.patient?._id || r.patient || '') === qPatientStr;
      });
      const matchingRx = rxOrders.filter((p) => {
        if (p.appointment_id) return String(p.appointment_id) === qIdStr;
        return String(p.patient?._id || p.patient || '') === qPatientStr;
      });

      const labItems = matchingLabs.map((o) => ({
        _id: o._id,
        order_number: o.order_number,
        status: o.status,
        sample_status: o.sample_status,
        payment_status: o.payment_status,
        assigned_to: o.assigned_to || null,
        assigned_to_name: o.assigned_to_name || '',
        has_report_file: Boolean(o.report_file?.storage_key || o.report_file_url),
        room_number: o.room_number,
        slot_time: o.slot_time,
        priority: o.priority,
        tests: (o.tests || []).map((t) => ({
          test_name: t.test_name,
          status: t.status,
          result: t.result,
          unit: t.unit,
        })),
      }));

      const readyLabs = labItems.filter((o) => o.status === 'completed');
      const testNames = labItems.flatMap((o) => o.tests.map((t) => t.test_name)).filter(Boolean);

      return {
        ...q,
        lab_orders: labItems,
        radiology_orders: matchingRads,
        prescriptions: matchingRx,
        lab_summary: {
          orderCount: labItems.length,
          testCount: testNames.length,
          pendingOrders: labItems.filter((o) => o.status !== 'completed').length,
          readyCount: readyLabs.length,
          hasReadyReport: readyLabs.length > 0,
          testNames,
          orderNumbers: labItems.map((o) => o.order_number).filter(Boolean),
        },
        radiology_summary: {
          orderCount: matchingRads.length,
          pendingCount: matchingRads.filter((r) => !['reported', 'completed', 'cancelled'].includes(r.status)).length,
          reportedCount: matchingRads.filter((r) => ['reported', 'completed'].includes(r.status)).length,
          examNames: matchingRads.map((r) => r.exam_name).filter(Boolean),
        },
        prescription_summary: {
          orderCount: matchingRx.length,
          pendingCount: matchingRx.filter((p) => p.dispense_status !== 'dispensed').length,
          dispensedCount: matchingRx.filter((p) => p.dispense_status === 'dispensed').length,
          rxNumbers: matchingRx.map((p) => p.rx_number).filter(Boolean),
          medCount: matchingRx.reduce((sum, p) => sum + (p.items?.length || 0), 0),
        },
      };
    });

    res.json({ success: true, count: enrichedQueue.length, data: enrichedQueue });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.walkIn = async (req, res) => {
  try {
    const { patient, doctor, visit_type = 'Consultation', b_p, pulse, temprature, weight, remarks, priority = 'normal' } = req.body;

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
      room_number: doctorDoc.room_number || 'Room 101',
      date: today,
      status: 'arrived',
      priority,
      visit_type,
      b_p: b_p || '',
      pulse: pulse || '',
      temprature: temprature || '',
      weight: weight || '',
      remarks: remarks || 'Walk-in patient',
      branch_id: req.headers['x-branch-id'] || req.user?.branch_id || null,
    });

    broadcastQueueUpdate({ doctorId: doctor, appointmentId: appointment._id });

    await logAuditAction({
      userId: req.user?._id,
      action: 'opd_walk_in_token',
      module: 'clinical',
      details: `Generated walk-in token #${appointment.token_no} for ${patientDoc.name} with Dr. ${doctorDoc.name}`,
      entityId: appointment._id,
      entityType: 'Appointment',
      req,
    });

    res.status(201).json({
      success: true,
      message: `Token #${appointment.token_no} generated for Dr. ${doctorDoc.name} (${appointment.room_number})`,
      data: appointment,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.checkIn = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'arrived';
    if (!appointment.checked_in_at) appointment.checked_in_at = new Date();
    if (req.body.b_p) appointment.b_p = req.body.b_p;
    if (req.body.pulse) appointment.pulse = req.body.pulse;
    if (req.body.temprature) appointment.temprature = req.body.temprature;
    if (req.body.weight) appointment.weight = req.body.weight;
    if (req.body.priority) appointment.priority = req.body.priority;

    await appointment.save();

    broadcastQueueUpdate({ doctorId: appointment.doctor, appointmentId: appointment._id });

    res.json({
      success: true,
      message: `Checked in. Token #${appointment.token_no} assigned.`,
      data: appointment,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.callIn = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'name patient_id user_id')
      .populate('doctor', 'name department room_number');

    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    const room = appointment.room_number || appointment.doctor?.room_number || 'Room 101';
    appointment.room_number = room;
    appointment.status = 'in consultation';
    appointment.called_at = new Date();
    if (!appointment.consult_started_at) {
      appointment.consult_started_at = new Date();
    }
    await appointment.save();

    const callPayload = {
      appointmentId: appointment._id,
      token_no: appointment.token_no,
      patient_name: appointment.patient?.name || appointment.patient_name,
      doctor_name: appointment.doctor?.name || appointment.doctor_name,
      room_number: room,
      priority: appointment.priority,
      called_at: appointment.called_at,
    };

    // Emit to staff roles and targeted patient room (never broadcast globally to unrelated connections)
    emitToRoles(STAFF_QUEUE_ROLES, 'queue:called', callPayload);
    broadcastQueueUpdate({ doctorId: appointment.doctor?._id });

    if (appointment.patient?._id) {
      emitToPatient(appointment.patient._id, 'queue:called', callPayload);
      const patientUser = await User.findOne({ patient_id: appointment.patient._id });
      if (patientUser) {
        await notifyUser({
          userId: patientUser._id,
          title: `You are next: Token #${appointment.token_no}`,
          message: `${appointment.doctor?.name || appointment.doctor_name} is ready for you in ${room}. Please proceed inside.`,
          type: 'queue',
          link: '/portal/bookings',
          metadata: { appointmentId: appointment._id, token_no: appointment.token_no, room_number: room },
        });
      }
    }

    await logAuditAction({
      userId: req.user?._id,
      action: 'doctor_call_patient',
      module: 'clinical',
      details: `Called Token #${appointment.token_no} (${appointment.patient_name}) to ${room}`,
      entityId: appointment._id,
      entityType: 'Appointment',
      req,
    });

    res.json({ success: true, message: `Calling Token #${appointment.token_no} into ${room}`, data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.callNext = async (req, res) => {
  try {
    const { doctorId } = req.body;
    if (!doctorId) {
      return res.status(400).json({ success: false, message: 'doctorId is required to call next patient' });
    }

    const today = new Date().toISOString().split('T')[0];

    // Find waiting patients for this doctor
    const waitingCandidates = await Appointment.find({
      doctor: doctorId,
      date: today,
      status: { $in: ['confirmed', 'arrived'] },
    })
      .populate('patient', 'name patient_id')
      .populate('doctor', 'name department room_number');

    if (waitingCandidates.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No waiting patients found in your clinic queue for today.',
      });
    }

    // Sort by priority first (emergency -> urgent -> normal), then token_no
    const priorityWeight = { emergency: 1, urgent: 2, normal: 3 };
    waitingCandidates.sort((a, b) => {
      const pA = priorityWeight[a.priority] || 3;
      const pB = priorityWeight[b.priority] || 3;
      if (pA !== pB) return pA - pB;
      return (a.token_no || 999) - (b.token_no || 999);
    });

    const nextAppt = waitingCandidates[0];
    const room = nextAppt.room_number || nextAppt.doctor?.room_number || 'Room 101';
    nextAppt.room_number = room;
    nextAppt.status = 'in consultation';
    nextAppt.called_at = new Date();
    nextAppt.consult_started_at = new Date();
    await nextAppt.save();

    const callPayload = {
      appointmentId: nextAppt._id,
      token_no: nextAppt.token_no,
      patient_name: nextAppt.patient?.name || nextAppt.patient_name,
      doctor_name: nextAppt.doctor?.name || nextAppt.doctor_name,
      room_number: room,
      priority: nextAppt.priority,
      called_at: nextAppt.called_at,
    };

    emitToRoles(STAFF_QUEUE_ROLES, 'queue:called', callPayload);
    broadcastQueueUpdate({ doctorId: nextAppt.doctor?._id });

    if (nextAppt.patient?._id) {
      emitToPatient(nextAppt.patient._id, 'queue:called', callPayload);
      const patientUser = await User.findOne({ patient_id: nextAppt.patient._id });
      if (patientUser) {
        await notifyUser({
          userId: patientUser._id,
          title: `You are next: Token #${nextAppt.token_no}`,
          message: `${nextAppt.doctor?.name || nextAppt.doctor_name} is ready for you in ${room}. Please proceed inside.`,
          type: 'queue',
          link: '/portal/bookings',
          metadata: { appointmentId: nextAppt._id, token_no: nextAppt.token_no, room_number: room },
        });
      }
    }

    await logAuditAction({
      userId: req.user?._id,
      action: 'doctor_call_next_patient',
      module: 'clinical',
      details: `Called Next Patient: Token #${nextAppt.token_no} (${nextAppt.patient_name}) into ${room}`,
      entityId: nextAppt._id,
      entityType: 'Appointment',
      req,
    });

    res.json({
      success: true,
      message: `Called Next: Token #${nextAppt.token_no} (${nextAppt.patient_name}) to ${room}`,
      data: nextAppt,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.skipPatient = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'skipped';
    await appointment.save();

    broadcastQueueUpdate({ doctorId: appointment.doctor });

    await logAuditAction({
      userId: req.user?._id,
      action: 'doctor_skip_patient',
      module: 'clinical',
      details: `Skipped Token #${appointment.token_no} (${appointment.patient_name})`,
      entityId: appointment._id,
      entityType: 'Appointment',
      req,
    });

    res.json({ success: true, message: `Token #${appointment.token_no} marked as skipped.`, data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.markNoShow = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'no-show';
    await appointment.save();

    broadcastQueueUpdate({ doctorId: appointment.doctor });

    await logAuditAction({
      userId: req.user?._id,
      action: 'doctor_noshow_patient',
      module: 'clinical',
      details: `Marked Token #${appointment.token_no} (${appointment.patient_name}) as No-Show`,
      entityId: appointment._id,
      entityType: 'Appointment',
      req,
    });

    res.json({ success: true, message: `Token #${appointment.token_no} marked as No-Show.`, data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.setPriority = async (req, res) => {
  try {
    const { priority } = req.body;
    if (!['normal', 'urgent', 'emergency'].includes(priority)) {
      return res.status(400).json({ success: false, message: 'Priority must be normal, urgent, or emergency' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.priority = priority;
    await appointment.save();

    broadcastQueueUpdate({ doctorId: appointment.doctor });

    await logAuditAction({
      userId: req.user?._id,
      action: 'triage_priority_update',
      module: 'clinical',
      details: `Changed priority for Token #${appointment.token_no} (${appointment.patient_name}) to ${priority.toUpperCase()}`,
      entityId: appointment._id,
      entityType: 'Appointment',
      req,
    });

    res.json({ success: true, message: `Priority set to ${priority}`, data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.awaitingReports = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'awaiting_reports';
    await appointment.save();

    broadcastQueueUpdate({ doctorId: appointment.doctor, appointmentId: appointment._id });
    if (appointment.patient) {
      emitToPatient(appointment.patient, 'queue:updated', {
        appointmentId: appointment._id,
        status: 'awaiting_reports',
      });
    }

    await logAuditAction({
      userId: req.user?._id,
      action: 'opd_awaiting_reports',
      module: 'clinical',
      details: `Marked Token #${appointment.token_no || '-'} (${appointment.patient_name}) as awaiting reports`,
      entityId: appointment._id,
      entityType: 'Appointment',
      req,
    });

    res.json({
      success: true,
      message: `Token #${appointment.token_no || '-'} placed on Awaiting Reports; doctor can call next patient.`,
      data: appointment,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.done = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

    appointment.status = 'completed';
    appointment.checked_out_at = new Date();
    await appointment.save();

    broadcastQueueUpdate({ doctorId: appointment.doctor });

    await logAuditAction({
      userId: req.user?._id,
      action: 'doctor_finish_consultation',
      module: 'clinical',
      details: `Completed consultation for Token #${appointment.token_no} (${appointment.patient_name})`,
      entityId: appointment._id,
      entityType: 'Appointment',
      req,
    });

    res.json({ success: true, message: 'Consultation marked completed', data: appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const VISIT_TYPE_MAP = {
  Consultation: 'first',
  'Follow-up': 'follow_up',
  Emergency: 'emergency',
  Routine: 'routine',
  first: 'first',
  follow_up: 'follow_up',
  emergency: 'emergency',
  routine: 'routine',
};

const resolveShift = (dateObj = new Date()) => {
  const hr = dateObj.getHours();
  if (hr >= 7 && hr < 14) return 'morning';
  if (hr >= 14 && hr < 21) return 'evening';
  return 'night';
};

exports.getHistory = async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const from = req.query.from || today;
    const to = req.query.to || from;
    const { doctor, status } = req.query;

    const filter = { date: { $gte: from, $lte: to } };
    if (doctor) filter.doctor = doctor;
    if (status === 'active') filter.status = { $ne: 'cancelled' };
    else if (status) filter.status = status;

    const visits = await Appointment.find(filter)
      .populate('patient', 'name patient_id phone')
      .populate('doctor', 'name department room_number')
      .populate('payment_id', 'invoice_number gross_total payments')
      .sort({ date: -1, token_no: 1, s_time: 1 });

    const enriched = visits.map((v) => {
      const obj = v.toObject();
      const checkedIn = v.checked_in_at ? new Date(v.checked_in_at).getTime() : null;
      const started = v.consult_started_at ? new Date(v.consult_started_at).getTime() : null;
      const checkedOut = v.checked_out_at ? new Date(v.checked_out_at).getTime() : null;
      obj.wait_mins = checkedIn && started ? Math.max(0, Math.round((started - checkedIn) / 60000)) : null;
      obj.treatment_mins = started && checkedOut ? Math.max(0, Math.round((checkedOut - started) / 60000)) : null;
      return obj;
    });

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getVisitFees = async (req, res) => {
  try {
    const fees = await VisitFee.find()
      .populate('doctor', 'name department')
      .populate('service', 'category c_price')
      .sort({ visit_type: 1, shift: 1 });
    res.json({ success: true, data: fees });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.storeVisitFee = async (req, res) => {
  try {
    const { doctor, visit_type = 'first', shift = 'all', service, fee } = req.body;
    if (!service) {
      return res.status(400).json({ success: false, message: 'Billable service is required' });
    }

    const clash = await VisitFee.findOne({
      active: true,
      visit_type,
      shift,
      doctor: doctor || null,
    });
    if (clash) {
      return res.status(409).json({
        success: false,
        message: `A visit fee already exists for ${visit_type} (${shift} shift) on this doctor scope. Remove it first.`,
      });
    }

    const created = await VisitFee.create({
      doctor: doctor || null,
      visit_type,
      shift,
      service,
      fee: fee !== '' && fee !== null && fee !== undefined ? Number(fee) : null,
      active: true,
    });

    const populated = await VisitFee.findById(created._id)
      .populate('doctor', 'name department')
      .populate('service', 'category c_price');

    res.status(201).json({ success: true, message: 'Visit fee saved', data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.destroyVisitFee = async (req, res) => {
  try {
    const deleted = await VisitFee.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Visit fee not found' });
    res.json({ success: true, message: 'Visit fee removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.billVisit = async (req, res) => {
  try {
    const visit = await Appointment.findById(req.params.id);
    if (!visit) return res.status(404).json({ success: false, message: 'Visit not found' });

    if (visit.payment_id) {
      const existing = await Invoice.findById(visit.payment_id);
      if (existing) {
        return res.json({
          success: true,
          message: `Visit already billed on invoice ${existing.invoice_number}`,
          data: existing,
        });
      }
    }

    if (req.body.visit_type) {
      visit.visit_type = req.body.visit_type;
      await visit.save();
    }

    const normalizedType = VISIT_TYPE_MAP[visit.visit_type] || 'first';
    const currentShift = resolveShift();

    // Specificity order: exact doctor + shift -> exact doctor + all shifts -> any doctor + shift -> any doctor + all shifts
    const candidates = await VisitFee.find({
      active: true,
      visit_type: normalizedType,
      $or: [{ doctor: visit.doctor }, { doctor: null }],
      shift: { $in: [currentShift, 'all'] },
    }).populate('service');

    candidates.sort((a, b) => {
      const score = (x) => (x.doctor ? 2 : 0) + (x.shift !== 'all' ? 1 : 0);
      return score(b) - score(a);
    });

    const feeRule = candidates[0];
    const patient = await Patient.findById(visit.patient);
    const doctor = await Doctor.findById(visit.doctor);

    let unitPrice = doctor?.visit_fee || 50;
    let serviceDoc = feeRule?.service || null;

    if (serviceDoc) {
      const ptId = patient?.patient_type_id || (await PatientType.findOne({ name: patient?.patient_type || 'General' }))?._id || null;
      const typedPrice = await priceFor(serviceDoc, ptId, 'opd');
      unitPrice = feeRule.fee !== null && feeRule.fee !== undefined ? Number(feeRule.fee) : typedPrice;
    } else {
      serviceDoc = await ServiceCategory.findOne({ service_kind: { $in: ['consultation', 'Consultation'] } });
      if (serviceDoc) unitPrice = serviceDoc.c_price;
    }

    const invoice = await Invoice.create({
      patient: visit.patient,
      patient_name: visit.patient_name || patient?.name || '',
      patient_type_id: patient?.patient_type_id || null,
      patient_type_name: patient?.patient_type || 'General',
      doctor: visit.doctor,
      doctor_name: visit.doctor_name || doctor?.name || '',
      care_setting: 'opd',
      date: new Date().toISOString().split('T')[0],
      items: [
        {
          service: serviceDoc?._id || null,
          service_name: serviceDoc?.category || `OPD Visit (${visit.visit_type})`,
          doctor: visit.doctor,
          department: doctor?.department || '',
          service_kind: 'consultation',
          quantity: 1,
          unit_price: unitPrice,
          total_price: unitPrice,
        },
      ],
      amount: unitPrice,
      discount: 0,
      vat: 0,
      gross_total: unitPrice,
      remarks: `OPD visit, Token #${visit.token_no || '-'}`,
      created_by: req.user?._id || null,
    });

    await calculateSharesForInvoice(invoice);

    visit.payment_id = invoice._id;
    await visit.save();

    res.status(201).json({
      success: true,
      message: `Visit fee billed on invoice ${invoice.invoice_number} ($${unitPrice})`,
      data: invoice,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getFreeSlots = async (req, res) => {
  try {
    const { doctor, date } = req.query;
    if (!doctor || !date) {
      return res.status(400).json({ success: false, message: 'doctor and date query parameters are required' });
    }
    const { notFound, slots, message } = await computeFreeSlots(doctor, date);
    if (notFound) return res.status(404).json({ success: false, message: 'Doctor not found' });
    res.json({ success: true, data: slots, ...(message ? { message } : {}) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createVideoRoom = async (req, res) => {
  try {
    const visit = await Appointment.findById(req.params.id);
    if (!visit) return res.status(404).json({ success: false, message: 'Appointment not found' });

    if (!visit.video_room) {
      visit.video_room = await newRoomName();
    }
    visit.mode = 'video';
    await visit.save();

    const url = await roomUrl(visit.video_room);
    res.json({ success: true, data: { video_room: visit.video_room, video_url: url, appointment: visit } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
