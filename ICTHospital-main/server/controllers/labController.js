const LabOrder = require('../models/LabOrder');
const LabCategory = require('../models/LabCategory');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const socketService = require('../config/socket');
const { logAuditAction } = require('../middleware/audit');
const { saveLabReportFile, readLabReportFile } = require('../utils/fileStorage');

const notifyReportReady = async (order) => {
  const patientId = order.patient?._id || order.patient;
  const doctorId = order.doctor?._id || order.doctor;

  socketService.emitToPatient(patientId, 'lab:report_ready', {
    orderId: order._id,
    order_number: order.order_number,
    payment_status: order.payment_status,
    has_report_file: Boolean(order.report_file?.storage_key || order.report_file_url),
  });

  const patientUser = await User.findOne({ patient_id: patientId });
  if (patientUser) {
    await socketService.notifyUser({
      userId: patientUser._id,
      title: `Report Ready: ${order.order_number}`,
      message: 'Your laboratory test results and report are ready in your portal.',
      type: 'clinical',
      link: '/portal/lab-reports',
    });
  }

  if (doctorId) {
    const doctorDoc = await Doctor.findById(doctorId).select('user_id name').lean();
    if (doctorDoc?.user_id) {
      await socketService.notifyUser({
        userId: doctorDoc.user_id,
        title: `Lab Report Ready: ${order.order_number}`,
        message: `Diagnostic report for ${order.patient_name || 'patient'} is ready to review in the patient record.`,
        type: 'clinical',
        link: `/patients/${patientId}`,
      });
    }
  }
};

exports.getLabOrders = async (req, res) => {
  try {
    const { status, sample_status, patient, doctor, payment_status } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (sample_status) filter.sample_status = sample_status;
    if (patient) filter.patient = patient;
    if (doctor) filter.doctor = doctor;
    if (payment_status) filter.payment_status = payment_status;

    const orders = await LabOrder.find(filter)
      .populate('patient', 'name patient_id phone age sex bloodgroup')
      .populate('doctor', 'name department room_number')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: orders.length, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getLabOrderById = async (req, res) => {
  try {
    const order = await LabOrder.findById(req.params.id)
      .populate('patient')
      .populate('doctor');
    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });
    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createLabOrder = async (req, res) => {
  try {
    const {
      patient,
      doctor,
      appointment_id,
      admission_id = null,
      date,
      priority = 'routine',
      instructions = '',
      tests = [],
      report_summary = '',
      room_number = 'Lab Diagnostics - Room 108',
      slot_time = '9:00 AM - 5:00 PM',
    } = req.body;

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
    ]);

    if (!patientDoc || !doctorDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Doctor not found' });
    }

    const total = tests.reduce((sum, t) => sum + (Number(t.price) || 0), 0);

    const order = await LabOrder.create({
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
      appointment_id: appointment_id || null,
      admission_id: admission_id || null,
      date: date || new Date().toISOString().split('T')[0],
      priority,
      instructions,
      room_number,
      slot_time,
      tests: tests || [],
      total_amount: total,
      report_summary: report_summary || '',
      status: 'pending',
      sample_status: 'ordered',
      payment_status: 'unpaid',
    });

    // Real-time broadcasts
    // 1. Alert Lab Technicians
    socketService.emitToRole('laboratorist', 'lab:new_order', {
      orderId: order._id,
      order_number: order.order_number,
      patient_name: patientDoc.name,
      testCount: order.tests.length,
      priority: order.priority,
    });

    // 2. Alert Patient App
    socketService.emitToPatient(patientDoc._id, 'lab:order_placed', {
      orderId: order._id,
      order_number: order.order_number,
      tests: order.tests.map((t) => t.test_name),
      room_number: order.room_number,
      slot_time: order.slot_time,
      total_amount: order.total_amount,
    });

    // 3. In-app notification
    const patientUser = await User.findOne({ patient_id: patientDoc._id });
    if (patientUser) {
      await socketService.notifyUser({
        userId: patientUser._id,
        title: `Lab Investigation Ordered: ${order.order_number}`,
        message: `Dr. ${doctorDoc.name} ordered ${order.tests.length} tests. Please report to ${order.room_number}.`,
        type: 'info',
        link: '/portal/lab-reports',
      });
    }

    await logAuditAction({
      userId: req.user?._id,
      action: 'doctor_order_lab_tests',
      module: 'clinical',
      details: `Ordered ${order.tests.length} tests (${order.order_number}) for ${patientDoc.name}`,
      entityId: order._id,
      entityType: 'LabOrder',
      req,
    });

    res.status(201).json({
      success: true,
      message: `Laboratory request ${order.order_number} submitted successfully`,
      data: order,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSampleStatus = async (req, res) => {
  try {
    const { sample_status } = req.body;
    const order = await LabOrder.findById(req.params.id)
      .populate('patient')
      .populate('doctor');

    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });

    order.sample_status = sample_status;
    if (sample_status === 'sample_collected') {
      order.sample_collected_at = new Date();
      order.sample_collected_by = req.user ? `${req.user.firstname} ${req.user.lastname}` : 'Lab Staff';
    }

    await order.save();

    // Broadcast status update
    socketService.emitToPatient(order.patient._id, 'lab:status_changed', {
      order_number: order.order_number,
      sample_status,
      timestamp: new Date(),
    });
    socketService.emitToRole('doctor', 'lab:status_changed', {
      order_number: order.order_number,
      sample_status,
    });

    await logAuditAction({
      userId: req.user?._id,
      action: 'lab_sample_status_update',
      module: 'clinical',
      details: `Updated sample status of ${order.order_number} to ${sample_status}`,
      entityId: order._id,
      entityType: 'LabOrder',
      req,
    });

    res.json({ success: true, message: `Sample status updated to ${sample_status}`, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.saveResults = async (req, res) => {
  try {
    const order = await LabOrder.findById(req.params.id)
      .populate('patient')
      .populate('doctor');

    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });

    const { tests, report_summary, report_file_url } = req.body;
    if (tests && Array.isArray(tests)) {
      order.tests = tests;
    }
    if (report_summary !== undefined) {
      order.report_summary = report_summary;
    }
    if (report_file_url) {
      order.report_file_url = report_file_url;
    }

    const allCompleted = order.tests.length > 0 && order.tests.every((t) => t.status === 'completed' && t.result);
    const anyCompleted = order.tests.some((t) => t.status === 'completed' || t.result);

    if (allCompleted) {
      order.status = 'completed';
      order.sample_status = 'completed';
      order.report_date = new Date().toISOString().split('T')[0];
    } else if (anyCompleted) {
      order.status = 'part-reported';
      order.sample_status = 'processing';
    }

    await order.save();

    // If report is completed, notify patient and ordering doctor
    if (order.status === 'completed') {
      await notifyReportReady(order);
    }

    await logAuditAction({
      userId: req.user?._id,
      action: 'lab_results_saved',
      module: 'clinical',
      details: `Saved results for ${order.order_number}. Overall Status: ${order.status}`,
      entityId: order._id,
      entityType: 'LabOrder',
      req,
    });

    res.json({ success: true, message: 'Lab results saved successfully', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.uploadReportFile = async (req, res) => {
  try {
    const order = await LabOrder.findById(req.params.id).populate('patient').populate('doctor');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Lab order not found' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select a PDF or image report file to upload.' });
    }

    const saved = await saveLabReportFile({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
      orderNumber: order.order_number,
    });

    const uploaderName = req.user ? `${req.user.firstname} ${req.user.lastname}`.trim() || req.user.login : 'Lab Staff';
    order.report_file = {
      ...saved,
      uploaded_at: new Date(),
      uploaded_by: req.user?._id || null,
      uploaded_by_name: uploaderName,
    };
    order.report_file_url = `/api/lab/${order._id}/report-file`;

    const markReady = req.body?.mark_ready === 'true' || req.body?.mark_ready === true;
    if (markReady) {
      order.status = 'completed';
      order.sample_status = 'completed';
      if (!order.report_date) {
        order.report_date = new Date().toISOString().split('T')[0];
      }
    }

    await order.save();

    if (markReady) {
      await notifyReportReady(order);
    }

    await logAuditAction({
      userId: req.user?._id,
      action: 'lab_report_uploaded',
      module: 'clinical',
      entityId: order._id,
      entityType: 'LabOrder',
      details: {
        order_number: order.order_number,
        file_name: saved.original_name,
        mime_type: saved.mime_type,
        size: saved.size,
        storage_driver: saved.storage_driver,
      },
      req,
    });

    res.json({
      success: true,
      message: `Uploaded lab report "${saved.original_name}" for ${order.order_number}`,
      data: order,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.downloadReportFile = async (req, res) => {
  try {
    const order = await LabOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Lab order not found' });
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

exports.emergencyOverride = async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Clinical emergency justification reason is mandatory.' });
    }

    const order = await LabOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });

    order.emergency_override = {
      is_overridden: true,
      overridden_by: req.user?._id,
      overridden_by_name: req.user ? `${req.user.firstname} ${req.user.lastname} (${req.user.group})` : 'Authorized Staff',
      override_reason: reason.trim(),
      overridden_at: new Date(),
    };

    await order.save();

    await logAuditAction({
      userId: req.user?._id,
      action: 'lab_emergency_override',
      module: 'clinical',
      details: `Emergency override granted for Lab Order ${order.order_number}: ${reason.trim()}`,
      entityId: order._id,
      entityType: 'LabOrder',
      req,
    });

    res.json({
      success: true,
      message: `Emergency override authorized for ${order.order_number}. Diagnostic results are now unlocked.`,
      data: order,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getReportAccess = async (req, res) => {
  try {
    const order = await LabOrder.findById(req.params.id)
      .populate('patient')
      .populate('doctor');

    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });

    const isPaid = order.payment_status === 'paid' || order.payment_status === 'exempt';
    const isOverridden = order.emergency_override?.is_overridden === true;
    const isDoctorOrStaff = req.user && ['admin', 'doctor', 'nurse', 'laboratorist'].includes(req.user.group);

    // Patients cannot access unless paid or clinically overridden
    if (!isPaid && !isOverridden && !isDoctorOrStaff) {
      return res.status(403).json({
        success: false,
        paymentRequired: true,
        message: 'Laboratory investigation fee is unpaid. Complete payment or request clinical override to view results.',
        total_amount: order.total_amount,
        order_number: order.order_number,
      });
    }

    res.json({
      success: true,
      data: {
        order_number: order.order_number,
        patient: order.patient,
        doctor: order.doctor,
        date: order.date,
        report_date: order.report_date,
        report_summary: order.report_summary,
        tests: order.tests,
        status: order.status,
        emergency_override: order.emergency_override,
        isUnlocked: true,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteLabOrder = async (req, res) => {
  try {
    const order = await LabOrder.findByIdAndDelete(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Lab order not found' });
    res.json({ success: true, message: 'Lab order deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCatalogue = async (req, res) => {
  try {
    const catalogue = await LabCategory.find().sort({ category: 1 });
    res.json({ success: true, count: catalogue.length, data: catalogue });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCatalogueItem = async (req, res) => {
  try {
    const item = await LabCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Test catalogue item added', data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateCatalogueItem = async (req, res) => {
  try {
    const item = await LabCategory.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!item) return res.status(404).json({ success: false, message: 'Catalogue item not found' });
    res.json({ success: true, message: 'Test catalogue item updated', data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteCatalogueItem = async (req, res) => {
  try {
    const item = await LabCategory.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Catalogue item not found' });
    res.json({ success: true, message: 'Test catalogue item removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

