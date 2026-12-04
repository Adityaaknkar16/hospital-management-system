const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', default: null },
  service_name: { type: String, required: true },
  quantity: { type: Number, default: 1 },
  unit_price: { type: Number, required: true },
  total_price: { type: Number, required: true },
});

const invoicePaymentSchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  date: { type: String, default: () => new Date().toISOString().split('T')[0] },
  payment_mode: { type: String, enum: ['Cash', 'Card', 'Cheque', 'Online', 'Insurance'], default: 'Cash' },
  reference: { type: String, default: '' },
  received_by: { type: String, default: 'Cashier' },
  created_at: { type: Date, default: Date.now },
});

const invoiceSchema = new mongoose.Schema(
  {
    invoice_number: { type: String, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    doctor_name: { type: String, default: '' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    items: [invoiceItemSchema],
    payments: [invoicePaymentSchema],
    amount: { type: Number, required: true, default: 0 }, // Subtotal
    discount: { type: Number, default: 0 },
    vat: { type: Number, default: 0 },
    gross_total: { type: Number, required: true, default: 0 },
    remarks: { type: String, default: '' },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtuals for paid, balance, and settlement status
invoiceSchema.virtual('amount_paid').get(function () {
  if (!this.payments || !this.payments.length) return 0;
  return this.payments.reduce((acc, p) => acc + (p.amount || 0), 0);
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
    const count = await mongoose.model('Invoice').countDocuments();
    this.invoice_number = `INV-${10000 + count + 1}`;
  }
  next();
});

module.exports = mongoose.model('Invoice', invoiceSchema);

