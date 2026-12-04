const mongoose = require('mongoose');

const patientTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    kind: {
      type: String,
      required: true,
      enum: ['general', 'panel', 'charity', 'online', 'staff'],
      default: 'general',
    },
    company: { type: String, default: '' },
    is_default: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

patientTypeSchema.statics.bucketForKind = (kind) => {
  if (kind === 'panel') return 'Panel';
  if (kind === 'charity') return 'Charity';
  return 'Private';
};

module.exports = mongoose.model('PatientType', patientTypeSchema);

