const mongoose = require('mongoose');
const Prescription = require('../models/Prescription');
const Patient = require('../models/Patient');
const { escapeRegex } = require('./encryption');
const { buildPatientSearchFilter } = require('./patientSearch');

/**
 * Shared prescription lookup supporting Prescription ID (rx_number / _id)
 * and Patient ID (patient_id MRN / _id / name / blind-indexed contacts).
 */
const lookupPrescriptions = async ({
  q = '',
  patient = '',
  doctor = '',
  date = '',
  dispense_status = '',
  admission_id = '',
  limit = 100,
} = {}) => {
  const filter = {};
  if (patient) filter.patient = patient;
  if (doctor) filter.doctor = doctor;
  if (date) filter.date = date;
  if (dispense_status) filter.dispense_status = dispense_status;
  if (admission_id) filter.admission_id = admission_id;

  const term = String(q || '').trim();
  if (term) {
    const safeRegex = new RegExp(escapeRegex(term), 'i');
    const orClauses = [
      { rx_number: safeRegex },
      { patient_name: safeRegex },
    ];

    if (mongoose.Types.ObjectId.isValid(term)) {
      orClauses.push({ _id: term }, { patient: term });
    }

    const matchedPatients = await Patient.find(buildPatientSearchFilter(term))
      .select('_id')
      .limit(50)
      .lean();
    if (matchedPatients.length > 0) {
      orClauses.push({ patient: { $in: matchedPatients.map((p) => p._id) } });
    }

    filter.$or = orClauses;
  }

  return Prescription.find(filter)
    .populate('patient', 'name patient_id phone age sex bloodgroup')
    .populate('doctor', 'name department room_number')
    .populate('assigned_to', 'firstname lastname login group')
    .sort({ createdAt: -1 })
    .limit(limit);
};

module.exports = { lookupPrescriptions };
