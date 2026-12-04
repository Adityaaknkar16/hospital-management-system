const mongoose = require('mongoose');

const cashCloseSchema = new mongoose.Schema(
  {
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    shift: { type: String, enum: ['Morning', 'Evening', 'Night'], default: 'Morning' },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    cashier_name: { type: String, default: '' },
    closed_by: { type: String, required: true },
    closed_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    opened_at: { type: Date, default: null },
    closed_at: { type: Date, default: Date.now },
    payments_count: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    system_cash: { type: Number, required: true, default: 0 },
    bank_transfer: { type: Number, default: 0 },
    card_total: { type: Number, default: 0 },
    cheque_total: { type: Number, default: 0 },
    online_total: { type: Number, default: 0 },
    write_off_total: { type: Number, default: 0 },
    counted_cash: { type: Number, default: null },
    difference: { type: Number, default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashClose', cashCloseSchema);
