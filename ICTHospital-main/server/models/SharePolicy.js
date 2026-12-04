const mongoose = require('mongoose');

const sharePolicySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    notes: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SharePolicy', sharePolicySchema);

