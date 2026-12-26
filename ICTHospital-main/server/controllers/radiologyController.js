const Radiology = require('../models/Radiology');
const RadiologyExam = require('../models/RadiologyExam');
const Patient = require('../models/Patient');
const PatientType = require('../models/PatientType');
const Doctor = require('../models/Doctor');
const ServiceCategory = require('../models/ServiceCategory');
const Invoice = require('../models/Invoice');
const { priceFor } = require('../services/priceListService');
const { calculateSharesForInvoice } = require('../services/shareCalculator');
const { logAuditAction } = require('../middleware/audit');
const {
  resolveAssignedUser,
  emitRadiologyOrderCreated,
  emitRadiologyUpdated,
} = require('../services/diagnosticEventService');

const MODALITIES = {
  xray: 'X-ray',
  ultrasound: 'Ultrasound',
  ct: 'CT',
  mri: 'MRI',
  mammography: 'Mammography',
  fluoroscopy: 'Fluoroscopy',
  other: 'Other',
};

const billOrdersList = async (patientDoc, orders, user) => {
  const examIds = orders.map((o) => o.exam).filter(Boolean);
  const exams = await RadiologyExam.find({ _id: { $in: examIds } }).lean();
  const examMap = new Map(exams.map((e) => [String(e._id), e]));

  const ptId = patientDoc.patient_type_id || (await PatientType.findOne({ name: patientDoc.patient_type || 'General' }))?._id || null;

  const lines = [];
  const billedOrders = [];

  for (const o of orders) {
    if (o.invoice_id) continue;
    const exam = o.exam ? examMap.get(String(o.exam)) : null;
    if (!exam || !exam.service) continue;
    const svc = await ServiceCategory.findById(exam.service);
    if (!svc) continue;

    const unitPrice = await priceFor(svc, ptId, 'opd');
    lines.push({
      service: svc._id,
      service_name: o.exam_name || svc.category,
      doctor: o.doctor || null,
      department: svc.department || 'Radiology',
      service_kind: 'radiology',
      quantity: 1,
      unit_price: unitPrice,
      total_price: unitPrice,
    });
    billedOrders.push(o);
  }

  if (lines.length === 0) return null;

  const total = Math.round(lines.reduce((s, l) => s + l.total_price, 0) * 100) / 100;
  const firstDocId = orders[0]?.doctor || null;
  const firstDoc = firstDocId ? await Doctor.findById(firstDocId).select('name').lean() : null;

  const invoice = await Invoice.create({
    patient: patientDoc._id,
    patient_name: patientDoc.name,
    patient_type_id: ptId,
    patient_type_name: patientDoc.patient_type || 'General',
    doctor: firstDocId,
    doctor_name: firstDoc?.name || orders[0]?.doctor_name || '',
    care_setting: 'opd',
    date: new Date().toISOString().split('T')[0],
    items: lines,
    amount: total,
    discount: 0,
    vat: 0,
    gross_total: total,
    remarks: 'Radiology',
    created_by: user?._id || null,
  });

  await calculateSharesForInvoice(invoice);

  await Promise.all(
    billedOrders.map((o) => {
      o.invoice_id = invoice._id;
      return o.save();
    })
  );

  return invoice;
};

exports.getRadiologyList = async (req, res) => {
  try {
    const { status = 'open', modality, from, to, patient } = req.query;
    const filter = {};
    if (status === 'open') {
      filter.status = { $in: ['ordered', 'scheduled', 'done', 'requested', 'in-progress'] };
    } else if (status && status !== 'all') {
      filter.status = status;
    }
    if (modality) filter.modality = modality;
    if (patient) filter.patient = patient;
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = from;
      if (to) filter.date.$lte = to;
    }

    const list = await Radiology.find(filter)
      .populate('patient', 'name patient_id phone sex age')
      .populate('doctor', 'name department')
      .populate('assigned_to', 'firstname lastname login group')
      .populate('exam', 'name modality report_template service')
      .populate('reported_by', 'firstname lastname login')
      .populate('invoice_id', 'invoice_number gross_total payments')
      .sort({ urgent: -1, createdAt: 1 })
      .limit(300);

    res.json({ success: true, count: list.length, modalities: MODALITIES, data: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getRadiologyOrderById = async (req, res) => {
  try {
    const order = await Radiology.findById(req.params.id)
      .populate('patient')
      .populate('doctor')
      .populate('exam')
      .populate('reported_by', 'firstname lastname login')
      .populate('invoice_id', 'invoice_number gross_total payments');
    if (!order) return res.status(404).json({ success: false, message: 'Radiology order not found' });

    const history = await Radiology.find({
      patient: order.patient._id,
      _id: { $ne: order._id },
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({ success: true, data: order, history });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createRadiologyOrder = async (req, res) => {
  try {
    const { patient, doctor, assigned_to = null, appointment_id = null, exams, exam_name, category, urgent = false, clinical_notes = '', bill = false } = req.body;

    const patientDoc = await Patient.findById(patient);
    if (!patientDoc) return res.status(404).json({ success: false, message: 'Patient not found' });

    const [doctorDoc, assignedUser] = await Promise.all([
      doctor ? Doctor.findById(doctor) : Promise.resolve(null),
      assigned_to ? resolveAssignedUser(assigned_to) : Promise.resolve(null),
    ]);

    const created = [];
    if (Array.isArray(exams) && exams.length > 0) {
      const examDocs = await RadiologyExam.find({ _id: { $in: exams } });
      for (const ex of examDocs) {
        const order = await Radiology.create({
          exam: ex._id,
          exam_name: ex.name,
          modality: ex.modality,
          category: MODALITIES[ex.modality] || ex.modality,
          patient,
          patient_name: patientDoc.name,
          doctor: doctor || null,
          doctor_name: doctorDoc?.name || '',
          assigned_to: assignedUser?._id || null,
          assigned_to_name: assignedUser?.name || '',
          appointment_id: appointment_id || null,
          urgent: Boolean(urgent),
          clinical_notes,
          date: new Date().toISOString().split('T')[0],
          status: 'ordered',
        });
        created.push(order);
      }
    } else if (exam_name) {
      const order = await Radiology.create({
        patient,
        patient_name: patientDoc.name,
        doctor: doctor || null,
        doctor_name: doctorDoc?.name || '',
        assigned_to: assignedUser?._id || null,
        assigned_to_name: assignedUser?.name || '',
        appointment_id: appointment_id || null,
        exam_name,
        modality: category && MODALITIES[category.toLowerCase()] ? category.toLowerCase() : 'xray',
        category: category || 'X-Ray',
        urgent: Boolean(urgent),
        clinical_notes,
        date: new Date().toISOString().split('T')[0],
        status: 'ordered',
      });
      created.push(order);
    } else {
      return res.status(400).json({ success: false, message: 'Select at least one radiology exam' });
    }

    let invoice = null;
    if (bill && created.length > 0) {
      invoice = await billOrdersList(patientDoc, created, req.user);
    }

    await emitRadiologyOrderCreated(created, {
      patientDoc,
      doctorDoc,
      actorUserId: req.user?._id,
      assignedUser,
    });

    await logAuditAction({
      req,
      action: 'radiology_order_created',
      module: 'radiology',
      entity_type: 'Radiology',
      entity_id: created[0]?._id,
      details: { patient: patientDoc.name, count: created.length, billed: Boolean(invoice) },
    });

    res.status(201).json({
      success: true,
      message: `${created.length} radiology exam(s) ordered${invoice ? ` and billed on ${invoice.invoice_number}` : ''}`,
      data: created.length === 1 ? created[0] : created,
      invoice,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateFindings = async (req, res) => {
  try {
    const { action, scheduled_at, findings, impression, status, img_url } = req.body;
    const order = await Radiology.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Radiology record not found' });

    if (order.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'This order was cancelled' });
    }

    if (action) {
      switch (action) {
        case 'schedule':
          order.status = 'scheduled';
          order.scheduled_at = scheduled_at ? new Date(scheduled_at) : new Date();
          break;
        case 'done':
          order.status = order.status === 'reported' ? 'reported' : 'done';
          order.performed_at = order.performed_at || new Date();
          break;
        case 'report':
          if (!String(impression || '').trim()) {
            return res.status(400).json({ success: false, message: 'A radiology report requires an impression' });
          }
          order.status = 'reported';
          order.findings = findings ?? order.findings;
          order.impression = impression;
          order.performed_at = order.performed_at || new Date();
          order.reported_by = req.user?._id || null;
          order.reported_by_name = req.user ? `${req.user.firstname} ${req.user.lastname}`.trim() : 'Radiologist';
          order.reported_at = new Date();
          break;
        case 'cancel':
          if (order.status === 'reported' || order.status === 'completed') {
            return res.status(400).json({ success: false, message: 'A reported exam cannot be cancelled' });
          }
          order.status = 'cancelled';
          break;
        default:
          return res.status(400).json({ success: false, message: 'Invalid radiology workflow action' });
      }
    } else {
      if (findings !== undefined) order.findings = findings;
      if (impression !== undefined) order.impression = impression;
      if (img_url !== undefined) order.img_url = img_url;
      order.status = status || 'reported';
      order.reported_by = req.user?._id || null;
      order.reported_by_name = req.user ? `${req.user.firstname} ${req.user.lastname}`.trim() : 'Radiologist';
      order.reported_at = new Date();
    }

    await order.save();
    emitRadiologyUpdated(order);
    res.json({ success: true, message: 'Radiology order updated', data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.billOrder = async (req, res) => {
  try {
    const order = await Radiology.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Radiology order not found' });
    if (order.invoice_id) {
      return res.status(400).json({ success: false, message: 'This exam has already been billed' });
    }

    const patientDoc = await Patient.findById(order.patient);
    if (!patientDoc) return res.status(404).json({ success: false, message: 'Patient not found' });

    const invoice = await billOrdersList(patientDoc, [order], req.user);
    if (!invoice) {
      return res.status(400).json({
        success: false,
        message: 'This exam has no linked billable service. Link a service under Radiology Exam Catalogue.',
      });
    }

    res.json({ success: true, message: `Billed on invoice ${invoice.invoice_number}`, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCatalogue = async (req, res) => {
  try {
    const exams = await RadiologyExam.find()
      .populate('service', 'category c_price')
      .sort({ modality: 1, name: 1 });
    res.json({ success: true, modalities: MODALITIES, data: exams });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createExam = async (req, res) => {
  try {
    const exam = await RadiologyExam.create({
      name: req.body.name,
      modality: req.body.modality || 'xray',
      service: req.body.service || null,
      report_template: req.body.report_template || '',
      active: req.body.active !== undefined ? Boolean(req.body.active) : true,
    });
    res.status(201).json({ success: true, message: 'Radiology exam added to catalogue', data: exam });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateExam = async (req, res) => {
  try {
    const exam = await RadiologyExam.findByIdAndUpdate(
      req.params.id,
      {
        name: req.body.name,
        modality: req.body.modality,
        service: req.body.service || null,
        report_template: req.body.report_template || '',
        active: req.body.active !== undefined ? Boolean(req.body.active) : true,
      },
      { new: true }
    );
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found' });
    res.json({ success: true, message: `Saved ${exam.name}`, data: exam });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
