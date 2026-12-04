const mongoose = require('mongoose');

const consultTemplateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    fields: {
      presenting_complaint: { type: String, default: '' },
      history: { type: String, default: '' },
      provisional_diagnosis: { type: String, default: '' },
      diagnosis: { type: String, default: '' },
      plan: { type: String, default: '' },
      treatment: { type: String, default: '' },
      follow_up_notes: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ConsultTemplate', consultTemplateSchema);

