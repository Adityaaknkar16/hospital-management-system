const Prescription = require('../models/Prescription');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const { emitToRole, emitToPatient, notifyUser } = require('../config/socket');
const { logAuditAction } = require('../middleware/audit');
const { lookupPrescriptions } = require('../utils/prescriptionLookup');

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

    const [patientDoc, doctorDoc] = await Promise.all([
      Patient.findById(patient),
      Doctor.findById(doctor),
    ]);

    if (!patientDoc || !doctorDoc) {
      return res.status(404).json({ success: false, message: 'Patient or Doctor not found' });
    }

    const prescription = await Prescription.create({
      patient,
      patient_name: patientDoc.name,
      doctor,
      doctor_name: doctorDoc.name,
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

    // Real-time broadcasts
    // 1. Notify Pharmacy Panel of new digital prescription awaiting dispensing
    emitToRole('pharmacist', 'prescription:new', {
      prescriptionId: prescription._id,
      patient_id: patientDoc.patient_id,
      patient_name: patientDoc.name,
      doctor_name: doctorDoc.name,
      date: prescription.date,
      itemCount: prescription.items.length,
    });

    // 2. Push prescription alert to Patient App
    emitToPatient(patientDoc._id, 'prescription:issued', {
      prescriptionId: prescription._id,
      doctor_name: doctorDoc.name,
      advice: prescription.advice,
      items: prescription.items,
    });

    // 3. In-app notification to patient user account
    const patientUser = await User.findOne({ patient_id: patientDoc._id });
    if (patientUser) {
      await notifyUser({
        userId: patientUser._id,
        title: `Digital Prescription from Dr. ${doctorDoc.name}`,
        message: `Your prescription has been finalized with ${prescription.items.length} prescribed medications.`,
        type: 'clinical',
        link: '/portal/prescriptions',
      });
    }

    // 4. If admission recommended, notify Nursing Supervisor and Bed Ward
    if (prescription.admission_recommended) {
      emitToRole('nurse', 'admission:recommended', {
        prescriptionId: prescription._id,
        patient_id: patientDoc.patient_id,
        patient_name: patientDoc.name,
        department: prescription.admission_department,
        urgency: prescription.admission_urgency,
      });
      emitToRole('nursing_supervisor', 'admission:recommended', {
        prescriptionId: prescription._id,
        patient_id: patientDoc.patient_id,
        patient_name: patientDoc.name,
        department: prescription.admission_department,
        urgency: prescription.admission_urgency,
      });
    }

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
