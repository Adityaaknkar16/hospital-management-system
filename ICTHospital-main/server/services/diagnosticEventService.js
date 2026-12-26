const User = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const socketService = require('../config/socket');

const STAFF_QUEUE_ROLES = ['admin', 'doctor', 'nurse', 'nursing_supervisor', 'receptionist'];
const DIAGNOSTIC_WATCHER_ROLES = ['laboratorist', 'doctor', 'admin', 'nurse', 'nursing_supervisor', 'receptionist'];
const LAB_ORDER_WATCHER_ROLES = ['laboratorist', 'doctor', 'admin', 'nurse', 'nursing_supervisor'];

const emitQueueUpdated = (extraData = {}) => {
  socketService.emitToRoles(STAFF_QUEUE_ROLES, 'queue:updated', {
    timestamp: new Date(),
    ...extraData,
  });
};

const resolvePatientAndDoctor = async (order, { patientDoc, doctorDoc } = {}) => {
  const patientId = order.patient?._id || order.patient || null;
  const doctorId = order.doctor?._id || order.doctor || null;
  const needPatientLookup = !patientDoc && !order.patient_name && patientId;
  const needDoctorLookup = !doctorDoc && doctorId;

  const [resolvedPatient, resolvedDoctor] = await Promise.all([
    patientDoc || (needPatientLookup ? Patient.findById(patientId).select('name patient_id').lean() : Promise.resolve(null)),
    doctorDoc || (needDoctorLookup ? Doctor.findById(doctorId).select('name department user_id').lean() : Promise.resolve(null)),
  ]);

  return {
    patientId,
    doctorId,
    patientName: order.patient_name || resolvedPatient?.name || 'Patient',
    doctorName: order.doctor_name || resolvedDoctor?.name || 'Attending Doctor',
    doctorUserId: resolvedDoctor?.user_id || null,
  };
};

const notifyStaffRoleUsers = async (role, { excludeUserId, title, message, type = 'info', link = '/laboratory' }) => {
  const users = await User.find({ group: role, active: { $ne: false } }).select('_id').lean();
  const excluded = excludeUserId ? String(excludeUserId) : '';
  await Promise.all(
    users
      .filter((u) => String(u._id) !== excluded)
      .map((u) =>
        socketService.notifyUser({
          userId: u._id,
          title,
          message,
          type,
          link,
        })
      )
  );
};

const emitLabOrderCreated = async (order, { patientDoc, doctorDoc, actorUserId } = {}) => {
  if (!order) return;

  const { patientId, doctorId, patientName, doctorName, doctorUserId } = await resolvePatientAndDoctor(order, {
    patientDoc,
    doctorDoc,
  });

  const testNames = (order.tests || []).map((t) => t.test_name).filter(Boolean);
  const payload = {
    orderId: order._id,
    order_number: order.order_number,
    patientId,
    patient_name: patientName,
    doctorId,
    doctor_name: doctorName,
    appointment_id: order.appointment_id || null,
    admission_id: order.admission_id || null,
    testCount: testNames.length,
    tests: testNames,
    priority: order.priority || 'routine',
    status: order.status || 'pending',
    sample_status: order.sample_status || 'ordered',
    date: order.date || new Date().toISOString().split('T')[0],
  };

  socketService.emitToRoles(LAB_ORDER_WATCHER_ROLES, 'lab:new_order', payload);
  emitQueueUpdated({
    source: 'lab_order',
    orderId: order._id,
    order_number: order.order_number,
    patientId,
    appointment_id: order.appointment_id || null,
  });

  if (patientId) {
    socketService.emitToPatient(patientId, 'lab:order_placed', {
      orderId: order._id,
      order_number: order.order_number,
      tests: testNames,
      room_number: order.room_number,
      slot_time: order.slot_time,
      total_amount: order.total_amount,
    });
  }

  const notifications = [];

  if (patientId) {
    notifications.push(
      User.findOne({ patient_id: patientId })
        .select('_id')
        .lean()
        .then((patientUser) => {
          if (!patientUser) return null;
          return socketService.notifyUser({
            userId: patientUser._id,
            title: `Lab Investigation Ordered: ${order.order_number}`,
            message: `Dr. ${doctorName} ordered ${testNames.length} test(s). Please report to ${order.room_number || 'Lab Diagnostics'}.`,
            type: 'info',
            link: '/portal/lab-reports',
          });
        })
    );
  }

  notifications.push(
    notifyStaffRoleUsers('laboratorist', {
      excludeUserId: actorUserId,
      title: `New Lab Order: ${order.order_number}`,
      message: `${testNames.length} test(s) checked for ${patientName} (${testNames.slice(0, 3).join(', ')}).`,
      type: order.priority === 'stat' ? 'warning' : 'info',
      link: '/laboratory',
    })
  );

  if (doctorUserId && String(doctorUserId) !== String(actorUserId || '')) {
    notifications.push(
      socketService.notifyUser({
        userId: doctorUserId,
        title: `Lab Order Queued: ${order.order_number}`,
        message: `${testNames.length} test(s) ordered for ${patientName} and sent to Laboratory.`,
        type: 'info',
        link: '/laboratory',
      })
    );
  }

  await Promise.all(notifications);
};

const emitLabStatusChanged = (order, sampleStatus) => {
  if (!order) return;
  const patientId = order.patient?._id || order.patient;
  const payload = {
    orderId: order._id,
    order_number: order.order_number,
    patientId,
    appointment_id: order.appointment_id || null,
    sample_status: sampleStatus || order.sample_status,
    status: order.status,
    timestamp: new Date(),
  };

  if (patientId) {
    socketService.emitToPatient(patientId, 'lab:status_changed', payload);
  }
  socketService.emitToRoles(DIAGNOSTIC_WATCHER_ROLES, 'lab:status_changed', payload);
  emitQueueUpdated({
    source: 'lab_status',
    orderId: order._id,
    order_number: order.order_number,
    appointment_id: order.appointment_id || null,
  });
};

const emitLabReportReady = async (order) => {
  if (!order) return;
  const { patientId, doctorUserId, patientName } = await resolvePatientAndDoctor(order);

  const payload = {
    orderId: order._id,
    order_number: order.order_number,
    patientId,
    appointment_id: order.appointment_id || null,
    payment_status: order.payment_status,
    has_report_file: Boolean(order.report_file?.storage_key || order.report_file_url),
  };

  if (patientId) {
    socketService.emitToPatient(patientId, 'lab:report_ready', payload);
  }
  socketService.emitToRoles(DIAGNOSTIC_WATCHER_ROLES, 'lab:report_ready', payload);
  emitQueueUpdated({
    source: 'lab_report_ready',
    orderId: order._id,
    order_number: order.order_number,
    patientId,
    appointment_id: order.appointment_id || null,
  });

  const tasks = [];
  if (patientId) {
    tasks.push(
      User.findOne({ patient_id: patientId })
        .select('_id')
        .lean()
        .then((patientUser) => {
          if (!patientUser) return null;
          return socketService.notifyUser({
            userId: patientUser._id,
            title: `Report Ready: ${order.order_number}`,
            message: 'Your laboratory test results and report are ready in your portal.',
            type: 'clinical',
            link: '/portal/lab-reports',
          });
        })
    );
  }

  if (doctorUserId && patientId) {
    tasks.push(
      socketService.notifyUser({
        userId: doctorUserId,
        title: `Lab Report Ready: ${order.order_number}`,
        message: `Diagnostic report for ${patientName} is ready to review in the patient record.`,
        type: 'clinical',
        link: `/patients/${patientId}`,
      })
    );
  }

  await Promise.all(tasks);
};

const emitRadiologyOrderCreated = async (orders = [], { patientDoc, doctorDoc, actorUserId } = {}) => {
  const list = Array.isArray(orders) ? orders : [orders].filter(Boolean);
  if (list.length === 0) return;

  const first = list[0];
  const { patientId, patientName, doctorUserId } = await resolvePatientAndDoctor(first, {
    patientDoc,
    doctorDoc,
  });

  const payload = {
    orderIds: list.map((o) => o._id),
    exams: list.map((o) => o.exam_name),
    patientId,
    patient_name: patientName,
    appointment_id: first.appointment_id || null,
    urgent: list.some((o) => o.urgent),
    count: list.length,
    timestamp: new Date(),
  };

  socketService.emitToRoles(DIAGNOSTIC_WATCHER_ROLES, 'radiology:new_order', payload);
  if (patientId) {
    socketService.emitToPatient(patientId, 'radiology:order_placed', payload);
  }
  emitQueueUpdated({
    source: 'radiology_order',
    patientId,
    appointment_id: first.appointment_id || null,
  });

  if (doctorUserId && String(doctorUserId) !== String(actorUserId || '')) {
    await socketService.notifyUser({
      userId: doctorUserId,
      title: 'Radiology Exam Ordered',
      message: `${list.length} imaging exam(s) queued for ${patientName}.`,
      type: 'info',
      link: '/radiology',
    });
  }
};

const emitRadiologyUpdated = (order) => {
  if (!order) return;
  const patientId = order.patient?._id || order.patient;
  const payload = {
    orderId: order._id,
    order_number: order.order_number,
    patientId,
    appointment_id: order.appointment_id || null,
    status: order.status,
    timestamp: new Date(),
  };

  socketService.emitToRoles(DIAGNOSTIC_WATCHER_ROLES, 'radiology:status_changed', payload);
  if (patientId) {
    socketService.emitToPatient(patientId, 'radiology:status_changed', payload);
  }
  emitQueueUpdated({
    source: 'radiology_status',
    orderId: order._id,
    appointment_id: order.appointment_id || null,
  });
};

module.exports = {
  STAFF_QUEUE_ROLES,
  emitQueueUpdated,
  emitLabOrderCreated,
  emitLabStatusChanged,
  emitLabReportReady,
  emitRadiologyOrderCreated,
  emitRadiologyUpdated,
};
