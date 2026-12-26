const mongoose = require('mongoose');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const radiologySchema = new mongoose.Schema(
  {
    order_number: { type: String, unique: true, sparse: true },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'RadiologyExam', default: null },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    doctor_name: { type: String, default: '' },
    assigned_to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assigned_to_name: { type: String, default: '' },
    appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    exam_name: { type: String, required: true },
    modality: {
      type: String,
      enum: ['xray', 'ultrasound', 'ct', 'mri', 'mammography', 'fluoroscopy', 'other'],
      default: 'xray',
    },
    category: { type: String, default: 'X-Ray' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    urgent: { type: Boolean, default: false },
    clinical_notes: { type: String, default: '' },
    findings: { type: String, default: '' },
    impression: { type: String, default: '' },
    status: {
      type: String,
      enum: ['ordered', 'scheduled', 'done', 'reported', 'cancelled', 'requested', 'in-progress', 'completed'],
      default: 'ordered',
    },
    scheduled_at: { type: Date, default: null },
    performed_at: { type: Date, default: null },
    reported_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reported_by_name: { type: String, default: '' },
    reported_at: { type: Date, default: null },
    img_url: { type: String, default: '' },
    invoice_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
  },
  { timestamps: true }
);

radiologySchema.pre('save', function (next) {
  if (!this.order_number) {
    const ts = Date.now().toString().slice(-6);
    const rand = Math.floor(100 + Math.random() * 900);
    this.order_number = `RAD-${ts}-${rand}`;
  }
  next();
});

applyFieldEncryption(radiologySchema, {
  fields: ['clinical_notes', 'findings', 'impression'],
});

module.exports = mongoose.model('Radiology', radiologySchema);
