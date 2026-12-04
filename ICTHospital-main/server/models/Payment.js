const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      default: null,
      index: true,
    },
    patient_name: {
      type: String,
      default: '',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    purpose: {
      type: String,
      enum: ['consultation', 'lab_order', 'pharmacy_dispense', 'inpatient_advance', 'final_bill', 'other'],
      required: true,
      index: true,
    },
    reference_id: {
      type: String,
      default: null,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
    payment_method: {
      type: String,
      enum: ['Mock Gateway', 'Credit/Debit Card', 'Cash', 'UPI / NetBanking', 'Insurance', 'Cheque'],
      default: 'Mock Gateway',
    },
    transaction_id: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    receipt_number: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    gateway_provider: {
      type: String,
      default: 'mock_hospital_gateway',
    },
    gateway_response: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    paid_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.pre('save', function (next) {
  if (!this.receipt_number) {
    const random = Math.floor(100000 + Math.random() * 900000);
    this.receipt_number = `RCT-${Date.now().toString().slice(-6)}-${random}`;
  }
  if (!this.transaction_id && this.status === 'success') {
    this.transaction_id = `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  }
  next();
});

module.exports = mongoose.model('Payment', paymentSchema);

