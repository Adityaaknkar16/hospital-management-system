const mongoose = require('mongoose');

const radiologyExamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    modality: {
      type: String,
      required: true,
      enum: ['xray', 'ultrasound', 'ct', 'mri', 'mammography', 'fluoroscopy', 'other'],
      default: 'xray',
    },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', default: null },
    report_template: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RadiologyExam', radiologyExamSchema);

