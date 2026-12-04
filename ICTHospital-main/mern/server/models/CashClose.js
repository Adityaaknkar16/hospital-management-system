const mongoose = require('mongoose');

const cashCloseSchema = new mongoose.Schema(
  {
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    shift: { type: String, enum: ['Morning', 'Evening', 'Night'], default: 'Morning' },
    closed_by: { type: String, required: true },
    system_cash: { type: Number, required: true },
    counted_cash: { type: Number, required: true },
    difference: { type: Number, default: 0 },
    card_total: { type: Number, default: 0 },
    online_total: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashClose', cashCloseSchema);

