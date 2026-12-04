const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema(
  {
    patient_id: { type: String, unique: true, index: true }, // e.g. MRN / P1001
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
    mlc: { type: Boolean, default: false }, // Medico-legal case
    old_mrn: { type: String, default: '' },
    employee_no: { type: String, default: '' },
    patient_type: { type: String, default: 'General' }, // General, Panel Company, Charity, Staff
    img_url: { type: String, default: '' },
    how_added: { type: String, default: 'front desk' },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  },
  { timestamps: true }
);

// Pre-save autogenerate patient_id if not present
patientSchema.pre('save', async function (next) {
  if (!this.patient_id) {
    const count = await mongoose.model('Patient').countDocuments();
    this.patient_id = `P${1000 + count + 1}`;
  }
  if (this.birthdate && !this.age) {
    const diff = Date.now() - new Date(this.birthdate).getTime();
    const ageDate = new Date(diff);
    this.age = Math.abs(ageDate.getUTCFullYear() - 1970);
  }
  next();
});

module.exports = mongoose.model('Patient', patientSchema);

