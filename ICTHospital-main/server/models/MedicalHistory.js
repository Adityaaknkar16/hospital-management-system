const mongoose = require('mongoose');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const medicalHistorySchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, enum: ['Allergy', 'Surgery', 'Chronic Condition', 'Family History', 'Other'], default: 'Other' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    img_url: { type: String, default: '' },
    title_hash: { type: String, default: '', index: true, select: false },
  },
  { timestamps: true }
);

applyFieldEncryption(medicalHistorySchema, {
  fields: ['title', 'description'],
  blindIndexes: [
    { field: 'title', hashField: 'title_hash', context: 'history.title', normalizer: 'default' },
  ],
});

module.exports = mongoose.model('MedicalHistory', medicalHistorySchema);

