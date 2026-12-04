const mongoose = require('mongoose');

const shareRuleSchema = new mongoose.Schema(
  {
    share_policy: { type: mongoose.Schema.Types.ObjectId, ref: 'SharePolicy', required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', default: null },
    department: { type: String, default: null },
    patient_type: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientType', default: null },
    doctor_percent: { type: Number, required: true, min: 0, max: 100, default: 0 },
    referral_percent: { type: Number, min: 0, max: 100, default: 0 },
  },
  { timestamps: true }
);

/**
 * Computes rule specificity score (higher wins, -1 if rule does not match).
 * Mirrors Laravel ShareRule::score().
 */
shareRuleSchema.methods.scoreMatch = function (serviceId, department, patientTypeId) {
  if (this.service && String(this.service) !== String(serviceId || '')) return -1;
  if (this.department && this.department !== (department || '')) return -1;
  if (this.patient_type && String(this.patient_type) !== String(patientTypeId || '')) return -1;

  let score = 0;
  if (this.service) score += 4;
  if (this.department) score += 2;
  if (this.patient_type) score += 1;
  return score;
};

module.exports = mongoose.model('ShareRule', shareRuleSchema);

