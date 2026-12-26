const User = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const socketService = require('../config/socket');

const STAFF_QUEUE_ROLES = ['admin', 'doctor', 'nurse', 'nursing_supervisor', 'receptionist'];
const DIAGNOSTIC_WATCHER_ROLES = ['laboratorist', 'doctor', 'admin', 'nurse', 'nursing_supervisor', 'receptionist'];
const LAB_ORDER_WATCHER_ROLES = ['laboratorist', 'doctor', 'admin', 'nurse', 'nursing_supervisor'];
const PHARMACY_WATCHER_ROLES = ['pharmacist', 'doctor', 'admin', 'nurse', 'nursing_supervisor', 'receptionist'];

const emitQueueUpdated = (extraData = {}) => {
  socketService.emitToRoles(STAFF_QUEUE_ROLES, 'queue:updated', {
    timestamp: new Date(),
    ...extraData,
  });
};

const resolveAssignedUser = async (assignedToId) => {
  if (!assignedToId) return null;
  const user = await User.findById(assignedToId).select('firstname lastname login group active').lean();
  if (!user || user.active === false) return null;
  return {
    _id: user._id,
    name: `${user.firstname || ''} ${user.lastname || ''}`.trim() || user.login,
    group: user.group,
  };
};

const resolvePatientAndDoctor = async (record, { patientDoc, doctorDoc } = {}) => {
  const patientId = record.patient?._id || record.patient || null;
  const doctorId = record.doctor?._id || record.doctor || null;
  const needPatientLookup = !patientDoc && !record.patient_name && patientId;
  const needDoctorLookup = !doctorDoc && doctorId;

  const [resolvedPatient, resolvedDoctor] = await Promise.all([
    patientDoc || (needPatientLookup ? Patient.findById(patientId).select('name patient_id').lean() : Promise.resolve(null)),
    doctorDoc || (needDoctorLookup ? Doctor.findById(doctorId).select('name department user_id').lean() : Promise.resolve(null)),
  ]);

  return {
    patientId,
    doctorId,
    patientName: record.patient_name || resolvedPatient?.name || 'Patient',
    patientCode: resolvedPatient?.patient_id || '',
    doctorName: record.doctor_name || resolvedDoctor?.name || 'Attending Doctor',
    doctorUserId: resolvedDoctor?.user_id || null,
  };
};

const dispatchReferralEvents = ({ roles, assignedToId, payload }) => {
  if (assignedToId) {
    socketService.emitToUser(assignedToId, 'referral:received', {
      ...payload,
      appointedToYou: true,
    });
  }
  socketService.emitToRoles(roles, 'referral:received', {
    ...payload,
    appointedToYou: false,
  });
};

const emitLabOrderCreated = async (order, { patientDoc, doctorDoc, actorUserId, assignedUser } = {}) => {
  if (!order) return;

  const { patientId, doctorId, patientName, patientCode, doctorName, doctorUserId } = await resolvePatientAndDoctor(order, {
    patientDoc,
    doctorDoc,
  });

  const assignedToId = order.assigned_to?._id || order.assigned_to || assignedUser?._id || null;
  const assignedToName = order.assigned_to_name || assignedUser?.name || '';
  const testNames = (order.tests || []).map((t) => t.test_name).filter(Boolean);

  const payload = {
    department: 'laboratory',
    departmentLabel: 'Laboratory',
    orderId: order._id,
    reference: order.order_number,
    order_number: order.order_number,
    patientId,
    patient_code: patientCode,
    patient_name: patientName,
    doctorId,
    doctor_name: doctorName,
    assigned_to: assignedToId,
    assigned_to_name: assignedToName,
    appointment_id: order.appointment_id || null,
    admission_id: order.admission_id || null,
    testCount: testNames.length,
    tests: testNames,
    priority: order.priority || 'routine',
    status: order.status || 'pending',
    sample_status: order.sample_status || 'ordered',
    date: order.date || new Date().toISOString().split('T')[0],
    link: '/laboratory',
  };

  socketService.emitToRoles(LAB_ORDER_WATCHER_ROLES, 'lab:new_order', payload);
  dispatchReferralEvents({ roles: LAB_ORDER_WATCHER_ROLES, assignedToId, payload });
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
            message: `${doctorName} ordered ${testNames.length} test(s). Please report to ${order.room_number || 'Lab Diagnostics'}.`,
            type: 'info',
            link: '/portal/lab-reports',
            metadata: { department: 'laboratory', orderId: order._id, order_number: order.order_number },
          });
        })
    );
  }

  if (assignedToId) {
    notifications.push(
      socketService.notifyUser({
        userId: assignedToId,
        title: `[Assigned to You] Lab Referral: ${order.order_number}`,
        message: `${doctorName} referred ${patientName}${patientCode ? ` (${patientCode})` : ''} to you for: ${testNames.slice(0, 3).join(', ') || `${testNames.length} test(s)`}.`,
        type: order.priority === 'stat' ? 'urgent' : 'clinical',
        link: '/laboratory',
        metadata: {
          department: 'laboratory',
          appointed: true,
          orderId: order._id,
          order_number: order.order_number,
          patientName,
          doctorName,
        },
      })
    );
  }

  notifications.push(
    socketService.notifyRole({
      role: 'laboratorist',
      excludeUserId: assignedToId || actorUserId,
      title: `New Lab Referral: ${order.order_number}`,
      message: `${doctorName} referred ${patientName} (${testNames.slice(0, 3).join(', ') || `${testNames.length} test(s)`})${assignedToName ? ` — Assigned to ${assignedToName}` : ''}.`,
      type: order.priority === 'stat' ? 'warning' : 'clinical',
      link: '/laboratory',
      metadata: {
        department: 'laboratory',
        appointed: false,
        orderId: order._id,
        order_number: order.order_number,
        patientName,
        doctorName,
        assignedToName,
      },
    })
  );

  if (doctorUserId && String(doctorUserId) !== String(actorUserId || '') && String(doctorUserId) !== String(assignedToId || '')) {
    notifications.push(
      socketService.notifyUser({
        userId: doctorUserId,
        title: `Lab Referral Sent: ${order.order_number}`,
        message: `${testNames.length} test(s) ordered for ${patientName} and sent to Laboratory.`,
        type: 'info',
        link: '/laboratory',
        metadata: { department: 'laboratory', orderId: order._id, order_number: order.order_number },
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
            metadata: { department: 'laboratory', orderId: order._id, order_number: order.order_number },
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
        metadata: { department: 'laboratory', orderId: order._id, order_number: order.order_number, patientId },
      })
    );
  }

  await Promise.all(tasks);
};

const emitRadiologyOrderCreated = async (orders = [], { patientDoc, doctorDoc, actorUserId, assignedUser } = {}) => {
  const list = Array.isArray(orders) ? orders : [orders].filter(Boolean);
  if (list.length === 0) return;

  const first = list[0];
  const { patientId, patientName, patientCode, doctorName, doctorUserId } = await resolvePatientAndDoctor(first, {
    patientDoc,
    doctorDoc,
  });

  const assignedToId = first.assigned_to?._id || first.assigned_to || assignedUser?._id || null;
  const assignedToName = first.assigned_to_name || assignedUser?.name || '';
  const examNames = list.map((o) => o.exam_name).filter(Boolean);
  const orderNums = list.map((o) => o.order_number).filter(Boolean);
  const isUrgent = list.some((o) => o.urgent);

  const payload = {
    department: 'radiology',
    departmentLabel: 'Radiology',
    orderIds: list.map((o) => o._id),
    reference: orderNums.join(', '),
    exams: examNames,
    patientId,
    patient_code: patientCode,
    patient_name: patientName,
    doctor_name: doctorName,
    assigned_to: assignedToId,
    assigned_to_name: assignedToName,
    appointment_id: first.appointment_id || null,
    urgent: isUrgent,
    count: list.length,
    link: '/radiology',
    timestamp: new Date(),
  };

  socketService.emitToRoles(DIAGNOSTIC_WATCHER_ROLES, 'radiology:new_order', payload);
  dispatchReferralEvents({ roles: DIAGNOSTIC_WATCHER_ROLES, assignedToId, payload });
  if (patientId) {
    socketService.emitToPatient(patientId, 'radiology:order_placed', payload);
  }
  emitQueueUpdated({
    source: 'radiology_order',
    patientId,
    appointment_id: first.appointment_id || null,
  });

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
            title: `Radiology Exam Ordered${orderNums[0] ? `: ${orderNums[0]}` : ''}`,
            message: `${doctorName} ordered ${examNames.join(', ')} (${list.length} imaging exam${list.length > 1 ? 's' : ''}).`,
            type: 'clinical',
            link: '/portal/bookings',
            metadata: { department: 'radiology', reference: orderNums[0] || '' },
          });
        })
    );
  }

  if (assignedToId) {
    notifications.push(
      socketService.notifyUser({
        userId: assignedToId,
        title: `[Assigned to You] Radiology Referral: ${orderNums.join(', ') || 'New Exam'}`,
        message: `${doctorName} referred ${patientName}${patientCode ? ` (${patientCode})` : ''} to Radiology for: ${examNames.join(', ')}.`,
        type: isUrgent ? 'urgent' : 'clinical',
        link: '/radiology',
        metadata: {
          department: 'radiology',
          appointed: true,
          reference: orderNums.join(', '),
          patientName,
          doctorName,
        },
      })
    );
  }

  const excludeId = assignedToId || actorUserId;
  notifications.push(
    socketService.notifyRole({
      role: 'laboratorist',
      excludeUserId: excludeId,
      title: `Radiology Referral: ${orderNums.join(', ') || 'New Exam'}`,
      message: `${doctorName} referred ${patientName} for ${examNames.join(', ')}${assignedToName ? ` — Assigned to ${assignedToName}` : ''}.`,
      type: isUrgent ? 'warning' : 'clinical',
      link: '/radiology',
      metadata: { department: 'radiology', appointed: false, patientName, doctorName, assignedToName },
    }),
    socketService.notifyRole({
      role: 'nurse',
      excludeUserId: excludeId,
      title: `Radiology Referral: ${orderNums.join(', ') || 'New Exam'}`,
      message: `${patientName} referred to Radiology for ${examNames.join(', ')}${assignedToName ? ` (Assigned: ${assignedToName})` : ''}.`,
      type: isUrgent ? 'warning' : 'clinical',
      link: '/radiology',
      metadata: { department: 'radiology', appointed: false, patientName, doctorName, assignedToName },
    })
  );

  if (doctorUserId && String(doctorUserId) !== String(actorUserId || '') && String(doctorUserId) !== String(assignedToId || '')) {
    notifications.push(
      socketService.notifyUser({
        userId: doctorUserId,
        title: 'Radiology Exam Ordered',
        message: `${list.length} imaging exam(s) queued for ${patientName}.`,
        type: 'info',
        link: '/radiology',
        metadata: { department: 'radiology' },
      })
    );
  }

  await Promise.all(notifications);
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

const emitPharmacyReferralCreated = async (prescription, { patientDoc, doctorDoc, actorUserId, assignedUser } = {}) => {
  if (!prescription) return;

  const { patientId, patientName, patientCode, doctorName, doctorUserId } = await resolvePatientAndDoctor(prescription, {
    patientDoc,
    doctorDoc,
  });

  const assignedToId = prescription.assigned_to?._id || prescription.assigned_to || assignedUser?._id || null;
  const assignedToName = prescription.assigned_to_name || assignedUser?.name || '';
  const items = prescription.items || [];
  const medNames = items.map((i) => i.medicine_name || i.name).filter(Boolean);
  const rxRef = prescription.rx_number || String(prescription._id).slice(-6);

  const payload = {
    department: 'pharmacy',
    departmentLabel: 'Pharmacy',
    prescriptionId: prescription._id,
    reference: rxRef,
    rx_number: prescription.rx_number,
    patientId,
    patient_id: patientCode,
    patient_name: patientName,
    doctor_name: doctorName,
    assigned_to: assignedToId,
    assigned_to_name: assignedToName,
    appointment_id: prescription.appointment_id || null,
    admission_id: prescription.admission_id || null,
    date: prescription.date,
    itemCount: items.length,
    medicines: medNames,
    link: '/pharmacy',
    timestamp: new Date(),
  };

  socketService.emitToRoles(PHARMACY_WATCHER_ROLES, 'prescription:new', payload);
  dispatchReferralEvents({ roles: PHARMACY_WATCHER_ROLES, assignedToId, payload });
  emitQueueUpdated({
    source: 'pharmacy_referral',
    prescriptionId: prescription._id,
    rx_number: prescription.rx_number,
    patientId,
    appointment_id: prescription.appointment_id || null,
  });

  if (patientId) {
    socketService.emitToPatient(patientId, 'prescription:issued', {
      prescriptionId: prescription._id,
      rx_number: prescription.rx_number,
      doctor_name: doctorName,
      advice: prescription.advice,
      items,
    });
  }

  if (prescription.admission_recommended) {
    const admPayload = {
      prescriptionId: prescription._id,
      patient_id: patientCode,
      patient_name: patientName,
      department: prescription.admission_department,
      urgency: prescription.admission_urgency,
    };
    socketService.emitToRole('nurse', 'admission:recommended', admPayload);
    socketService.emitToRole('nursing_supervisor', 'admission:recommended', admPayload);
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
            title: `Digital Prescription from ${doctorName}`,
            message: `Your prescription (${rxRef}) is finalized with ${items.length} medication(s) and sent to Pharmacy.`,
            type: 'clinical',
            link: '/portal/prescriptions',
            metadata: { department: 'pharmacy', prescriptionId: prescription._id, rx_number: rxRef },
          });
        })
    );
  }

  if (assignedToId) {
    notifications.push(
      socketService.notifyUser({
        userId: assignedToId,
        title: `[Assigned to You] Pharmacy Referral: ${rxRef}`,
        message: `${doctorName} sent ${patientName}${patientCode ? ` (${patientCode})` : ''} to Pharmacy with ${items.length} medication(s): ${medNames.slice(0, 3).join(', ')}.`,
        type: 'clinical',
        link: '/pharmacy',
        metadata: {
          department: 'pharmacy',
          appointed: true,
          prescriptionId: prescription._id,
          rx_number: rxRef,
          patientName,
          doctorName,
        },
      })
    );
  }

  notifications.push(
    socketService.notifyRole({
      role: 'pharmacist',
      excludeUserId: assignedToId || actorUserId,
      title: `New Pharmacy Referral: ${rxRef}`,
      message: `${doctorName} prescribed ${items.length} medication(s) for ${patientName}${assignedToName ? ` — Assigned to ${assignedToName}` : ''}.`,
      type: 'clinical',
      link: '/pharmacy',
      metadata: {
        department: 'pharmacy',
        appointed: false,
        prescriptionId: prescription._id,
        rx_number: rxRef,
        patientName,
        doctorName,
        assignedToName,
      },
    })
  );

  if (doctorUserId && String(doctorUserId) !== String(actorUserId || '') && String(doctorUserId) !== String(assignedToId || '')) {
    notifications.push(
      socketService.notifyUser({
        userId: doctorUserId,
        title: `Pharmacy Referral Sent: ${rxRef}`,
        message: `Prescription for ${patientName} queued in Pharmacy (${items.length} items).`,
        type: 'info',
        link: '/prescriptions',
        metadata: { department: 'pharmacy', prescriptionId: prescription._id, rx_number: rxRef },
      })
    );
  }

  if (prescription.admission_recommended) {
    const admUrgent = prescription.admission_urgency === 'emergency' ? 'urgent' : 'admission';
    notifications.push(
      socketService.notifyRole({
        role: 'nursing_supervisor',
        excludeUserId: actorUserId,
        title: `Admission Recommended: ${patientName}`,
        message: `${doctorName} recommended ${prescription.admission_urgency} admission to ${prescription.admission_department || 'Ward'}.`,
        type: admUrgent,
        link: '/beds',
        metadata: { department: 'nursing', prescriptionId: prescription._id, patientName },
      })
    );
  }

  await Promise.all(notifications);
};

const emitPharmacyDispensed = async (record, prescription, { actorUserId } = {}) => {
  if (!record) return;
  const patientId = record.patient?._id || record.patient || prescription?.patient?._id || prescription?.patient;
  const rxRef = record.rx_number || prescription?.rx_number || '';
  const payload = {
    department: 'pharmacy',
    prescriptionId: prescription?._id || record.prescription_id || record.prescription || null,
    rx_number: rxRef,
    dispense_status: prescription?.dispense_status || 'dispensed',
    patientId,
    patient_name: record.patient_name || prescription?.patient_name || 'Patient',
    timestamp: new Date(),
  };

  socketService.emitToRoles(PHARMACY_WATCHER_ROLES, 'prescription:dispensed', payload);
  emitQueueUpdated({
    source: 'pharmacy_dispensed',
    rx_number: rxRef,
    patientId,
  });

  if (patientId) {
    socketService.emitToPatient(patientId, 'prescription:dispensed', payload);
    const patientUser = await User.findOne({ patient_id: patientId }).select('_id').lean();
    if (patientUser) {
      await socketService.notifyUser({
        userId: patientUser._id,
        title: `Medications Ready / Dispensed${rxRef ? `: ${rxRef}` : ''}`,
        message: 'Your prescribed medications have been prepared/dispensed by Pharmacy.',
        type: 'clinical',
        link: '/portal/prescriptions',
        metadata: { department: 'pharmacy', rx_number: rxRef },
      });
    }
  }

  const docId = prescription?.doctor?._id || prescription?.doctor || record.doctor || null;
  if (docId) {
    const doc = await Doctor.findById(docId).select('user_id').lean();
    if (doc?.user_id && String(doc.user_id) !== String(actorUserId || '')) {
      await socketService.notifyUser({
        userId: doc.user_id,
        title: `Pharmacy Dispensed${rxRef ? `: ${rxRef}` : ''}`,
        message: `Medications for ${payload.patient_name} marked ${payload.dispense_status}.`,
        type: 'info',
        link: '/prescriptions',
        metadata: { department: 'pharmacy', rx_number: rxRef },
      });
    }
  }
};

module.exports = {
  STAFF_QUEUE_ROLES,
  resolveAssignedUser,
  emitQueueUpdated,
  emitLabOrderCreated,
  emitLabStatusChanged,
  emitLabReportReady,
  emitRadiologyOrderCreated,
  emitRadiologyUpdated,
  emitPharmacyReferralCreated,
  emitPharmacyDispensed,
};
