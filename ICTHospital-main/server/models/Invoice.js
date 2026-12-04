const mongoose = require('mongoose');
const { nextSequentialCode } = require('../utils/sequence');

const invoiceItemSchema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', default: null },
  service_name: { type: String, required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
  department: { type: String, default: '' },
  service_kind: { type: String, default: '' },
  quantity: { type: Number, default: 1 },
  unit_price: { type: Number, required: true },
  total_price: { type: Number, required: true },
});

const invoicePaymentSchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  date: { type: String, default: () => new Date().toISOString().split('T')[0] },
  paid_at: { type: Date, default: Date.now },
  payment_mode: {
    type: String,
    enum: ['Cash', 'Bank transfer', 'Card', 'Cheque', 'Online', 'Insurance', 'Write-off'],
    default: 'Cash',
  },
  reference: { type: String, default: '' },
  received_by: { type: String, default: 'Cashier' },
  received_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  shift_close_id: { type: mongoose.Schema.Types.ObjectId, ref: 'CashClose', default: null },
  created_at: { type: Date, default: Date.now },
});

const invoiceSchema = new mongoose.Schema(
  {
    invoice_number: { type: String, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    patient_type_id: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientType', default: null },
    patient_type_name: { type: String, default: 'General' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    doctor_name: { type: String, default: '' },
    referring_doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    referring_doctor_name: { type: String, default: '' },
    care_setting: { type: String, enum: ['opd', 'ipd'], default: 'opd' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    items: [invoiceItemSchema],
    payments: [invoicePaymentSchema],
    amount: { type: Number, required: true, default: 0 },
    discount: { type: Number, default: 0 },
    vat: { type: Number, default: 0 },
    gross_total: { type: Number, required: true, default: 0 },
    remarks: { type: String, default: '' },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

invoiceSchema.virtual('amount_paid').get(function () {
  if (!this.payments || !this.payments.length) return 0;
  return Math.round(this.payments.reduce((acc, p) => acc + (p.amount || 0), 0) * 100) / 100;
});

invoiceSchema.virtual('cash_collected').get(function () {
  if (!this.payments || !this.payments.length) return 0;
  return Math.round(
    this.payments
      .filter((p) => String(p.payment_mode || '').toLowerCase() !== 'write-off')
      .reduce((acc, p) => acc + (p.amount || 0), 0) * 100
  ) / 100;
});

invoiceSchema.virtual('write_off_total').get(function () {
  if (!this.payments || !this.payments.length) return 0;
  return Math.round(
    this.payments
      .filter((p) => String(p.payment_mode || '').toLowerCase() === 'write-off')
      .reduce((acc, p) => acc + (p.amount || 0), 0) * 100
  ) / 100;
});

invoiceSchema.virtual('balance').get(function () {
  const paid = this.amount_paid;
  return Math.max(0, Math.round((this.gross_total - paid) * 100) / 100);
});

invoiceSchema.virtual('settlement').get(function () {
  const paid = this.amount_paid;
  if (paid <= 0) return 'unpaid';
  if (this.balance > 0.01) return 'part paid';
  return 'paid';
});

invoiceSchema.pre('save', async function (next) {
  if (!this.invoice_number) {
    this.invoice_number = await nextSequentialCode(mongoose.model('Invoice'), 'invoice_number', {
      prefix: 'INV-',
      startAt: 10000,
    });
  }
  next();
});

module.exports = mongoose.model('Invoice', invoiceSchema);
