const mongoose = require('mongoose');
const { nextSequentialCode } = require('../utils/sequence');

const pharmacyIssueItemSchema = new mongoose.Schema({
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
  medicine_name: { type: String, required: true },
  strength: { type: String, default: '' },
  dose: { type: String, default: '' },
  quantity_issued: { type: Number, required: true, min: 1 },
  unit_price: { type: Number, default: 0 },
  total_price: { type: Number, default: 0 },
});

const pharmacyIssueSchema = new mongoose.Schema(
  {
    issue_number: { type: String, unique: true, sparse: true },
    admission: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', required: true, index: true },
    admission_number: { type: String, default: '' },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    patient_name: { type: String, default: '' },
    prescription: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', default: null },
    rx_number: { type: String, default: '' },
    items: [pharmacyIssueItemSchema],
    total_amount: { type: Number, default: 0 },
    notes: { type: String, default: '' },
    issued_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    issued_by_name: { type: String, default: '' },
    issued_at: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['issued', 'partially_returned', 'returned'],
      default: 'issued',
    },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  },
  { timestamps: true }
);

pharmacyIssueSchema.pre('save', async function (next) {
  if (!this.issue_number) {
    this.issue_number = await nextSequentialCode(mongoose.model('PharmacyIssue'), 'issue_number', {
      prefix: 'ISS-',
      startAt: 1000,
    });
  }
  next();
});

module.exports = mongoose.model('PharmacyIssue', pharmacyIssueSchema);
