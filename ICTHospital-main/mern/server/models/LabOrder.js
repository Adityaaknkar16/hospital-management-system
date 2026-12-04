const mongoose = require('mongoose');

const labTestItemSchema = new mongoose.Schema({
  test_name: { type: String, required: true },
  category: { type: String, default: '' },
  price: { type: Number, default: 0 },
  result: { type: String, default: '' },
  reference_range: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'in-progress', 'completed'], default: 'pending' },
  reported_at: { type: Date, default: null },
});

const labOrderSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    report_date: { type: String, default: '' },
    report_summary: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'part-reported', 'completed'], default: 'pending' },
    tests: [labTestItemSchema],
    invoice_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LabOrder', labOrderSchema);

