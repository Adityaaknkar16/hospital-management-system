const mongoose = require('mongoose');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const labTestItemSchema = new mongoose.Schema({
  test_name: { type: String, required: true },
  category: { type: String, default: '' },
  price: { type: Number, default: 0 },
  result: { type: String, default: '' },
  unit: { type: String, default: '' },
  reference_range: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'in-progress', 'completed'], default: 'pending' },
  reported_at: { type: Date, default: null },
});

const labOrderSchema = new mongoose.Schema(
  {
    order_number: { type: String, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    assigned_to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assigned_to_name: { type: String, default: '' },
    appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    admission_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null, index: true },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    priority: {
      type: String,
      enum: ['routine', 'urgent', 'stat'],
      default: 'routine',
    },
    room_number: { type: String, default: 'Lab Diagnostics - Room 108' },
    slot_time: { type: String, default: '9:00 AM - 5:00 PM' },
    instructions: { type: String, default: '' },
    sample_status: {
      type: String,
      enum: ['ordered', 'sample_collected', 'processing', 'completed'],
      default: 'ordered',
    },
    sample_collected_at: { type: Date, default: null },
    sample_collected_by: { type: String, default: '' },
    total_amount: { type: Number, default: 0 },
    payment_status: {
      type: String,
      enum: ['unpaid', 'paid', 'exempt'],
      default: 'unpaid',
    },
    payment_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    report_date: { type: String, default: '' },
    report_summary: { type: String, default: '' },
    report_file_url: { type: String, default: '' },
    report_file: {
      filename: { type: String, default: '' },
      original_name: { type: String, default: '' },
      mime_type: { type: String, default: '' },
      size: { type: Number, default: 0 },
      storage_driver: { type: String, enum: ['local', 's3', ''], default: '' },
      storage_key: { type: String, default: '' },
      uploaded_at: { type: Date, default: null },
      uploaded_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      uploaded_by_name: { type: String, default: '' },
    },
    status: { type: String, enum: ['pending', 'part-reported', 'completed'], default: 'pending' },
    emergency_override: {
      is_overridden: { type: Boolean, default: false },
      overridden_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      overridden_by_name: { type: String, default: '' },
      override_reason: { type: String, default: '' },
      overridden_at: { type: Date, default: null },
    },
    tests: [labTestItemSchema],
    invoice_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
  },
  { timestamps: true }
);

labOrderSchema.pre('save', async function (next) {
  if (!this.order_number) {
    const timestamp = Date.now().toString().slice(-6);
    const rand = Math.floor(100 + Math.random() * 900);
    this.order_number = `LAB-${timestamp}-${rand}`;
  }

  // Calculate total amount from test items
  if (this.tests && this.tests.length > 0) {
    this.total_amount = this.tests.reduce((acc, t) => acc + (Number(t.price) || 0), 0);
  }

  next();
});

applyFieldEncryption(labOrderSchema, {
  fields: ['instructions', 'report_summary', 'emergency_override.override_reason'],
  arraySubfields: [{ arrayPath: 'tests', fields: ['result'] }],
});

module.exports = mongoose.model('LabOrder', labOrderSchema);
