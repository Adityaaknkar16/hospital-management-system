const mongoose = require('mongoose');

const doctorShareSchema = new mongoose.Schema(
  {
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    invoice_item_id: { type: String, required: true },
    service_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    doctor_name: { type: String, default: '' },
    role: { type: String, enum: ['performing', 'referring'], default: 'performing' },
    share_rule: { type: mongoose.Schema.Types.ObjectId, ref: 'ShareRule', default: null },
    base_amount: { type: Number, required: true, default: 0 },
    percent: { type: Number, required: true, default: 0 },
    amount: { type: Number, required: true, default: 0 },
    status: { type: String, enum: ['pending', 'approved', 'paid'], default: 'pending', index: true },
    approved_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approved_at: { type: Date, default: null },
    paid_at: { type: Date, default: null },
    payout_ref: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DoctorShare', doctorShareSchema);

