const mongoose = require('mongoose');

const medicalHistorySchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    title: { type: String, required: true }, // e.g. "Hypertension", "Appendectomy 2021"
    description: { type: String, default: '' },
    category: { type: String, enum: ['Allergy', 'Surgery', 'Chronic Condition', 'Family History', 'Other'], default: 'Other' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    img_url: { type: String, default: '' }, // Scans, reports or attachments
  },
  { timestamps: true }
);

module.exports = mongoose.model('MedicalHistory', medicalHistorySchema);

