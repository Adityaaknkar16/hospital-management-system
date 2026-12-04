const mongoose = require('mongoose');

const visitFeeSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    visit_type: {
      type: String,
      required: true,
      enum: ['first', 'follow_up', 'emergency', 'routine'],
      default: 'first',
    },
    shift: {
      type: String,
      required: true,
      enum: ['all', 'morning', 'evening', 'night'],
      default: 'all',
    },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', required: true },
    fee: { type: Number, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('VisitFee', visitFeeSchema);

