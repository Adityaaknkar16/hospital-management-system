const Prescription = require('../models/Prescription');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const { logAuditAction } = require('../middleware/audit');
const { lookupPrescriptions } = require('../utils/prescriptionLookup');
const { resolveAssignedUser, emitPharmacyReferralCreated } = require('../services/diagnosticEventService');

const normalizePrescriptionItems = (items = []) =>
  (Array.isArray(items) ? items : []).map((raw) => {
    const item = { ...(raw || {}) };
    const medName = String(item.medicine_name || item.name || '').trim();
    item.medicine_name = medName;
    item.name = medName;

    const dur = Number(item.duration_days ?? item.days) || 5;
    item.duration_days = dur;
    item.days = dur;
    item.duration = `${dur} days`;

    if (item.strength || item.dose) {
      if (!item.dosage) {
        item.dosage = [item.strength, item.dose].filter(Boolean).join(' ').trim();
      }
    } else if (item.dosage) {
      item.strength = item.dosage;
    }

    return item;
  });

exports.getPrescriptions = async (req, res) => {
  try {
    const { q, patient, doctor, date, dispense_status, admission_id } = req.query;
    const prescriptions = await lookupPrescriptions({
      q,
      patient,
      doctor,
      date,
      dispense_status,
      admission_id,
    });

    res.json({ success: true, count: prescriptions.length, data: prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.lookupPrescriptionsEndpoint = async (req, res) => {
  try {
    const { q = '', dispense_status = '' } = req.query;
    const prescriptions = await lookupPrescriptions({ q, dispense_status, limit: 50 });
    res.json({ success: true, count: prescriptions.length, data: prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPrescriptionById = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('patient')
      .populate('doctor');
    if (!prescription) return res.status(404).json({ success: false, message: 'Prescription not found' });
    res.json({ success: true, data: prescription });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createPrescription = async (req, res) => {
  try {
    const {
      patient,
      doctor,
      assigned_to = null,
      appointment_id,
      admission_id = null,
      date,
      symptom,
      diagnosis,
      advice,
      note,
      validity,
      outcome = 'continue_opd',
      follow_up_date,
      admission_recommended = false,
      admission_department = '',
      admission_urgency = 'routine',
      items = [],
    } = req.body;

    const [patientDoc, doctorDoc, assignedUser] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
      assigned_to ? resolveAssignedUser(assigned_to) : Promise.resolve(null),
    ]);

    if (!patientDoc || !doctorDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Doctor not found' });
    }

    const prescription = await Prescription.create({
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
      assigned_to: assignedUser?._id || null,
      assigned_to_name: assignedUser?.name || '',
      appointment_id: appointment_id || null,
      admission_id: admission_id || null,
      date: date || new Date().toISOString().split('T')[0],
      symptom,
      diagnosis,
      advice,
      note,
      validity: validity || 30,
      outcome,
      follow_up_date: follow_up_date || '',
      admission_recommended: outcome === 'recommend_admission' || admission_recommended,
      admission_department: admission_department || doctorDoc.department,
      admission_urgency,
      dispense_status: 'pending',
      items: normalizePrescriptionItems(items),
    });

    await emitPharmacyReferralCreated(prescription, {
      patientDoc,
      doctorDoc,
      actorUserId: req.user?._id,
      assignedUser,
    });

    await logAuditAction({
      userId: req.user?._id,
      action: 'doctor_prescribe_medication',
      module: 'clinical',
      details: `Prescribed ${prescription.items.length} medications for ${patientDoc.name} (${patientDoc.patient_id}). Outcome: ${outcome}`,
      entityId: prescription._id,
      entityType: 'Prescription',
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Prescription finalized and pushed to Patient Portal & Pharmacy',
      data: prescription,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updatePrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!prescription) return res.status(404).json({ success: false, message: 'Prescription not found' });

    res.json({ success: true, message: 'Prescription updated successfully', data: prescription });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deletePrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findByIdAndDelete(req.params.id);
    if (!prescription) return res.status(404).json({ success: false, message: 'Prescription not found' });
    res.json({ success: true, message: 'Prescription deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
