const mongoose = require('mongoose');
const { nextSequentialCode } = require('../utils/sequence');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const patientSchema = new mongoose.Schema(
  {
    patient_id: { type: String, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    alt_phone: { type: String, trim: true, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    doctor_name: { type: String, default: '' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    sex: { type: String, enum: ['Male', 'Female', 'Other', 'male', 'female', 'other'], default: 'Male' },
    birthdate: { type: Date, default: null },
    age: { type: Number, default: 0 },
    bloodgroup: { type: String, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''], default: '' },
    father_name: { type: String, default: '' },
    cnic: { type: String, default: '' },
    guardian_relation: { type: String, default: '' },
    guardian_mrn: { type: String, default: '' },
    mlc: { type: Boolean, default: false },
    old_mrn: { type: String, default: '' },
    employee_no: { type: String, default: '' },
    patient_type: { type: String, default: 'General' },
    patient_type_id: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientType', default: null },
    img_url: { type: String, default: '' },
    how_added: { type: String, default: 'front desk' },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    phone_hash: { type: String, default: '', index: true, select: false },
    alt_phone_hash: { type: String, default: '', index: true, select: false },
    email_hash: { type: String, default: '', index: true, select: false },
    cnic_hash: { type: String, default: '', index: true, select: false },
    old_mrn_hash: { type: String, default: '', index: true, select: false },
  },
  { timestamps: true }
);

patientSchema.pre('save', async function (next) {
  if (!this.patient_id) {
    this.patient_id = await nextSequentialCode(mongoose.model('Patient'), 'patient_id', {
      prefix: 'P',
      startAt: 1000,
    });
  }
  if (this.birthdate) {
    const dob = new Date(this.birthdate);
    if (!Number.isNaN(dob.getTime())) {
      const today = new Date();
      let age = today.getUTCFullYear() - dob.getUTCFullYear();
      const m = today.getUTCMonth() - dob.getUTCMonth();
      if (m < 0 || (m === 0 && today.getUTCDate() < dob.getUTCDate())) {
        age--;
      }
      this.age = Math.max(0, age);
    }
  }
  next();
});

applyFieldEncryption(patientSchema, {
  fields: [
    'phone',
    'alt_phone',
    'email',
    'address',
    'father_name',
    'cnic',
    'guardian_mrn',
    'old_mrn',
    'employee_no',
  ],
  blindIndexes: [
    { field: 'phone', hashField: 'phone_hash', context: 'patient.phone', normalizer: 'phone' },
    { field: 'alt_phone', hashField: 'alt_phone_hash', context: 'patient.phone', normalizer: 'phone' },
    { field: 'email', hashField: 'email_hash', context: 'patient.email', normalizer: 'email' },
    { field: 'cnic', hashField: 'cnic_hash', context: 'patient.cnic', normalizer: 'cnic' },
    { field: 'old_mrn', hashField: 'old_mrn_hash', context: 'patient.old_mrn', normalizer: 'default' },
  ],
});

module.exports = mongoose.model('Patient', patientSchema);
