const Consultation = require('../models/Consultation');
const ConsultTemplate = require('../models/ConsultTemplate');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const LabOrder = require('../models/LabOrder');
const LabCategory = require('../models/LabCategory');
const Radiology = require('../models/Radiology');
const RadiologyExam = require('../models/RadiologyExam');
const Prescription = require('../models/Prescription');
const { logAuditAction } = require('../middleware/audit');
const {
  resolveAssignedUser,
  emitQueueUpdated,
  emitLabOrderCreated,
  emitRadiologyOrderCreated,
  emitPharmacyReferralCreated,
} = require('../services/diagnosticEventService');

const SYSTEMS = {
  gpe: 'General physical examination',
  heent: 'HEENT',
  cvs: 'Cardiovascular',
  chest: 'Chest and lungs',
  abdomen: 'Abdomen',
  cns: 'Neurological',
  msk: 'Musculoskeletal',
  skin: 'Skin',
};

const PAST_CONDITIONS = {
  diabetes: 'Diabetes',
  hypertension: 'Hypertension',
  asthma: 'Asthma',
  ihd: 'Ischaemic heart disease',
  epilepsy: 'Epilepsy',
  bleeding: 'Bleeding disorder',
  tb: 'Tuberculosis',
  hepatitis: 'Hepatitis',
};

const VACCINES = [
  'BCG', 'OPV/IPV', 'Pentavalent (DTP-HepB-Hib)', 'PCV', 'Rotavirus',
  'Measles/MR', 'Typhoid', 'Td (adult)', 'Hepatitis B', 'Influenza', 'COVID-19',
];

const obstetricDates = (lmp) => {
  if (!lmp) return { edd: null, gestational_age: null };
  const lmpDate = new Date(lmp);
  if (Number.isNaN(lmpDate.getTime())) return { edd: null, gestational_age: null };
  const eddDate = new Date(lmpDate.getTime() + 280 * 86400000);
  const diffDays = Math.floor((Date.now() - lmpDate.getTime()) / 86400000);
  const gestational_age = diffDays >= 0 ? `${Math.floor(diffDays / 7)}w ${diffDays % 7}d` : null;
  return { edd: eddDate.toISOString().split('T')[0], gestational_age };
};

exports.getMetadata = async (req, res) => {
  res.json({
    success: true,
    data: {
      systems: SYSTEMS,
      pastConditions: PAST_CONDITIONS,
      vaccines: VACCINES,
    },
  });
};

exports.getConsultations = async (req, res) => {
  try {
    const { patient, doctor, date } = req.query;
    const filter = {};
    if (patient) filter.patient = patient;
    if (doctor) filter.doctor = doctor;
    if (date) filter.date = date;

    const list = await Consultation.find(filter)
      .populate('patient', 'name patient_id age sex phone')
      .populate('doctor', 'name department')
      .populate('appointment', 'token_no status time_slot')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getConsultationById = async (req, res) => {
  try {
    const c = await Consultation.findById(req.params.id)
      .populate('patient')
      .populate('doctor')
      .populate('appointment');
    if (!c) return res.status(404).json({ success: false, message: 'Consultation not found' });
    res.json({ success: true, data: c });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Loads or initializes the consultation for a visit (carrying forward allergies,
 * past history, social history and immunizations from the patient's previous visit).
 */
exports.getConsultationByVisit = async (req, res) => {
  try {
    const visit = await Appointment.findById(req.params.appointmentId)
      .populate('patient')
      .populate('doctor');
    if (!visit) return res.status(404).json({ success: false, message: 'Visit not found' });

    let consultation = await Consultation.findOne({ appointment: visit._id });
    if (!consultation) {
      const last = await Consultation.findOne({ patient: visit.patient._id })
        .sort({ date: -1, createdAt: -1 })
        .lean();

      consultation = {
        appointment: visit._id,
        patient: visit.patient._id,
        patient_name: visit.patient.name,
        doctor: visit.doctor._id,
        doctor_name: visit.doctor.name,
        date: visit.date || new Date().toISOString().split('T')[0],
        allergies: last?.allergies || '',
        past_history: last?.past_history || {},
        social_history: last?.social_history || {},
        immunizations: last?.immunizations || {},
        examination: {},
        specialty: {},
        vitals: {
          b_p: visit.b_p || '',
          pulse: visit.pulse || '',
          temprature: visit.temprature || '',
          weight: visit.weight || '',
        },
        status: 'draft',
      };
    }

    const [previous, templates, labCatalogue, radiologyCatalogue, labOrders, radiologyOrders, prescriptions] = await Promise.all([
      Consultation.find({ patient: visit.patient._id, appointment: { $ne: visit._id } })
        .populate('doctor', 'name')
        .sort({ date: -1, createdAt: -1 })
        .limit(5)
        .lean(),
      ConsultTemplate.find({ $or: [{ doctor: null }, { doctor: visit.doctor._id }] }).sort({ name: 1 }).lean(),
      LabCategory.find().sort({ category: 1 }).lean(),
      RadiologyExam.find({ active: true }).sort({ modality: 1, name: 1 }).lean(),
      LabOrder.find({
        $or: [
          { appointment_id: visit._id },
          { patient: visit.patient._id, date: visit.date || new Date().toISOString().split('T')[0] },
        ],
      })
        .sort({ createdAt: -1 })
        .lean(),
      Radiology.find({
        $or: [
          { appointment_id: visit._id },
          { patient: visit.patient._id, date: visit.date || new Date().toISOString().split('T')[0] },
        ],
      })
        .sort({ createdAt: -1 })
        .lean(),
      Prescription.find({
        $or: [
          { appointment_id: visit._id },
          { patient: visit.patient._id, date: visit.date || new Date().toISOString().split('T')[0] },
        ],
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        visit,
        patient: visit.patient,
        doctor: visit.doctor,
        consultation,
        previous,
        templates,
        labCatalogue,
        radiologyCatalogue,
        labOrders,
        radiologyOrders,
        prescriptions,
        systems: SYSTEMS,
        pastConditions: PAST_CONDITIONS,
        vaccines: VACCINES,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.saveVisitConsultation = async (req, res) => {
  try {
    const visit = await Appointment.findById(req.params.appointmentId);
    if (!visit) return res.status(404).json({ success: false, message: 'Appointment not found' });

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(visit.patient),
      Doctor.findById(visit.doctor),
    ]);

    const {
      presenting_complaint = '',
      chief_complaint = '',
      history = '',
      provisional_diagnosis = '',
      diagnosis = '',
      plan = '',
      treatment_plan = '',
      treatment = '',
      follow_up_date = '',
      follow_up_notes = '',
      allergies = '',
      examination = {},
      past_history = {},
      social_history = {},
      specialty = {},
      immunizations = {},
      vitals = {},
      notes = '',
      action = 'save',
      lab_test_ids = [],
      lab_assigned_to = null,
      radiology_exam_ids = [],
      radiology_assigned_to = null,
      radiology_urgent = false,
      pharmacy_items = [],
      pharmacy_assigned_to = null,
      pharmacy_advice = '',
      template_name = '',
    } = req.body;

    const specialtyData = { ...specialty };
    if (specialtyData.gynae?.lmp) {
      const calc = obstetricDates(specialtyData.gynae.lmp);
      specialtyData.gynae = { ...specialtyData.gynae, ...calc };
    }

    let c = await Consultation.findOne({ appointment: visit._id });
    if (!c) {
      c = new Consultation({
        appointment: visit._id,
        patient: visit.patient,
        patient_name: patientDoc?.name || visit.patient_name,
        doctor: visit.doctor,
        doctor_name: doctorDoc?.name || visit.doctor_name,
        date: visit.date || new Date().toISOString().split('T')[0],
        created_by: req.user?._id || null,
      });
    }

    c.presenting_complaint = presenting_complaint || chief_complaint;
    c.chief_complaint = c.presenting_complaint;
    c.history = history;
    c.provisional_diagnosis = provisional_diagnosis;
    c.diagnosis = diagnosis;
    c.plan = plan || treatment_plan;
    c.treatment_plan = c.plan;
    c.treatment = treatment;
    c.follow_up_date = follow_up_date;
    c.follow_up_notes = follow_up_notes;
    c.allergies = allergies;
    c.examination = examination;
    c.past_history = past_history;
    c.social_history = social_history;
    c.specialty = specialtyData;
    c.immunizations = immunizations;
    c.vitals = {
      b_p: vitals.b_p ?? visit.b_p ?? '',
      pulse: vitals.pulse ?? visit.pulse ?? '',
      temprature: vitals.temprature ?? visit.temprature ?? '',
      weight: vitals.weight ?? visit.weight ?? '',
    };
    c.notes = notes;

    if (action === 'complete') {
      c.status = 'completed';
      c.completed_at = new Date();
    }

    await c.save();

    // Sync vitals & status back to the visit appointment
    if (vitals.b_p !== undefined) visit.b_p = vitals.b_p;
    if (vitals.pulse !== undefined) visit.pulse = vitals.pulse;
    if (vitals.temprature !== undefined) visit.temprature = vitals.temprature;
    if (vitals.weight !== undefined) visit.weight = vitals.weight;

    if (action === 'complete') {
      visit.status = 'completed';
      if (!visit.consult_started_at) visit.consult_started_at = new Date();
      if (!visit.checked_out_at) visit.checked_out_at = new Date();
    } else if (action === 'awaiting_reports') {
      visit.status = 'awaiting_reports';
      if (!visit.consult_started_at) visit.consult_started_at = new Date();
    } else if (['scheduled', 'confirmed', 'arrived'].includes(visit.status)) {
      visit.status = 'in consultation';
      if (!visit.checked_in_at) visit.checked_in_at = new Date();
      if (!visit.consult_started_at) visit.consult_started_at = new Date();
    }
    await visit.save();

    const extras = [];
    let createdLabOrder = null;
    const createdRadiologyOrders = [];
    let createdPrescription = null;

    const [labAssignedUser, radAssignedUser, pharmAssignedUser] = await Promise.all([
      lab_assigned_to ? resolveAssignedUser(lab_assigned_to) : Promise.resolve(null),
      radiology_assigned_to ? resolveAssignedUser(radiology_assigned_to) : Promise.resolve(null),
      pharmacy_assigned_to ? resolveAssignedUser(pharmacy_assigned_to) : Promise.resolve(null),
    ]);

    if (Array.isArray(lab_test_ids) && lab_test_ids.length > 0) {
      const cats = await LabCategory.find({ _id: { $in: lab_test_ids } }).lean();
      if (cats.length > 0) {
        const tests = cats.map((cat) => ({
          test_name: cat.category,
          category: cat.category,
          price: cat.price || 0,
          reference_range: cat.reference_range || '',
          status: 'pending',
        }));
        const totalAmount = tests.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
        const labOrder = await LabOrder.create({
          patient: visit.patient,
          patient_name: patientDoc?.name || visit.patient_name,
          doctor: visit.doctor,
          doctor_name: doctorDoc?.name || visit.doctor_name,
          assigned_to: labAssignedUser?._id || null,
          assigned_to_name: labAssignedUser?.name || '',
          appointment_id: visit._id,
          admission_id: visit.admission_id || null,
          date: visit.date || new Date().toISOString().split('T')[0],
          total_amount: totalAmount,
          tests,
        });
        createdLabOrder = labOrder;
        await emitLabOrderCreated(labOrder, {
          patientDoc,
          doctorDoc,
          actorUserId: req.user?._id,
          assignedUser: labAssignedUser,
        });
        extras.push(`Lab order ${labOrder.order_number} raised`);
      }
    }

    if (Array.isArray(radiology_exam_ids) && radiology_exam_ids.length > 0) {
      const exams = await RadiologyExam.find({ _id: { $in: radiology_exam_ids } }).lean();
      for (const ex of exams) {
        const radOrder = await Radiology.create({
          exam: ex._id,
          exam_name: ex.name,
          modality: ex.modality,
          category: ex.modality,
          patient: visit.patient,
          patient_name: patientDoc?.name || visit.patient_name,
          doctor: visit.doctor,
          doctor_name: doctorDoc?.name || visit.doctor_name,
          assigned_to: radAssignedUser?._id || null,
          assigned_to_name: radAssignedUser?.name || '',
          appointment_id: visit._id,
          date: visit.date || new Date().toISOString().split('T')[0],
          urgent: Boolean(radiology_urgent),
          clinical_notes: provisional_diagnosis || '',
          status: 'ordered',
        });
        createdRadiologyOrders.push(radOrder);
      }
      if (createdRadiologyOrders.length > 0) {
        await emitRadiologyOrderCreated(createdRadiologyOrders, {
          patientDoc,
          doctorDoc,
          actorUserId: req.user?._id,
          assignedUser: radAssignedUser,
        });
        extras.push(`${createdRadiologyOrders.length} radiology exam(s) ordered`);
      }
    }

    const validPharmItems = (Array.isArray(pharmacy_items) ? pharmacy_items : [])
      .filter((it) => String(it?.medicine_name || it?.name || '').trim())
      .map((it) => {
        const medName = String(it.medicine_name || it.name || '').trim();
        const dur = Number(it.duration_days ?? it.days) || 5;
        return {
          medicine: it.medicine || null,
          name: medName,
          medicine_name: medName,
          strength: it.strength || '',
          dose: it.dose || '1 tablet',
          dosage: [it.strength, it.dose].filter(Boolean).join(' ').trim() || it.dosage || '',
          frequency: it.frequency || '1-0-1',
          food_relation: it.food_relation || 'after',
          duration_days: dur,
          days: dur,
          duration: `${dur} days`,
          instructions: it.instructions || 'Take as directed',
        };
      });

    if (validPharmItems.length > 0) {
      createdPrescription = await Prescription.create({
        patient: visit.patient,
        patient_name: patientDoc?.name || visit.patient_name,
        doctor: visit.doctor,
        doctor_name: doctorDoc?.name || visit.doctor_name,
        assigned_to: pharmAssignedUser?._id || null,
        assigned_to_name: pharmAssignedUser?.name || '',
        appointment_id: visit._id,
        admission_id: visit.admission_id || null,
        date: visit.date || new Date().toISOString().split('T')[0],
        symptom: c.presenting_complaint || '',
        diagnosis: c.diagnosis || c.provisional_diagnosis || '',
        advice: String(pharmacy_advice || c.treatment || c.plan || '').trim(),
        dispense_status: 'pending',
        items: validPharmItems,
      });

      await emitPharmacyReferralCreated(createdPrescription, {
        patientDoc,
        doctorDoc,
        actorUserId: req.user?._id,
        assignedUser: pharmAssignedUser,
      });
      extras.push(`Pharmacy Rx ${createdPrescription.rx_number || ''} referred (${validPharmItems.length} med(s))`);
    }

    if (!createdLabOrder && createdRadiologyOrders.length === 0 && !createdPrescription) {
      emitQueueUpdated({
        source: 'consultation_saved',
        appointment_id: visit._id,
        status: visit.status,
      });
    }

    if (template_name && String(template_name).trim()) {
      await ConsultTemplate.create({
        name: String(template_name).trim(),
        doctor: visit.doctor,
        fields: {
          presenting_complaint: c.presenting_complaint,
          history: c.history,
          provisional_diagnosis: c.provisional_diagnosis,
          diagnosis: c.diagnosis,
          plan: c.plan,
          treatment: c.treatment,
          follow_up_notes: c.follow_up_notes,
        },
      });
      extras.push(`Template "${String(template_name).trim()}" saved`);
    }

    await logAuditAction({
      req,
      action: action === 'complete' ? 'consultation_completed' : 'consultation_saved',
      module: 'clinical',
      entity_type: 'Consultation',
      entity_id: c._id,
      details: { patient: c.patient_name, diagnosis: c.diagnosis, extras },
    });

    res.json({
      success: true,
      message: `${action === 'complete' ? 'Consultation completed' : 'Consultation saved'}${extras.length ? `. ${extras.join('. ')}` : ''}`,
      data: c,
      visitStatus: visit.status,
      labOrder: createdLabOrder,
      radiologyOrders: createdRadiologyOrders,
      prescription: createdPrescription,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Backwards-compatible direct create endpoint
exports.saveConsultation = async (req, res) => {
  try {
    const { appointment, patient, doctor, chief_complaint, presenting_complaint, examination, diagnosis, treatment_plan, plan, follow_up_date, notes } = req.body;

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
      chief_complaint: chief_complaint || presenting_complaint || '',
      presenting_complaint: presenting_complaint || chief_complaint || '',
      examination,
      diagnosis,
      treatment_plan: treatment_plan || plan || '',
      plan: plan || treatment_plan || '',
      follow_up_date,
      notes,
      status: 'completed',
      completed_at: new Date(),
      created_by: req.user?._id || null,
    });

    if (appointment) {
      await Appointment.findByIdAndUpdate(appointment, { status: 'completed', checked_out_at: new Date() });
    }

    res.status(201).json({ success: true, message: 'Consultation notes saved', data: consultation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getTemplates = async (req, res) => {
  try {
    const templates = await ConsultTemplate.find().populate('doctor', 'name').sort({ name: 1 });
    res.json({ success: true, data: templates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteTemplate = async (req, res) => {
  try {
    const t = await ConsultTemplate.findByIdAndDelete(req.params.id);
    if (!t) return res.status(404).json({ success: false, message: 'Template not found' });
    res.json({ success: true, message: 'Template removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
