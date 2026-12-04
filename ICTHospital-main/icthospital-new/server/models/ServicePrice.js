const mongoose = require('mongoose');

const servicePriceSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', required: true },
    patient_type: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientType', required: true },
    opd_price: { type: Number, default: null },
    ipd_price: { type: Number, default: null },
  },
  { timestamps: true }
);

servicePriceSchema.index({ service: 1, patient_type: 1 }, { unique: true });

module.exports = mongoose.model('ServicePrice', servicePriceSchema);

