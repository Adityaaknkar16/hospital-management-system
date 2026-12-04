const mongoose = require('mongoose');

const prescriptionItemSchema = new mongoose.Schema({
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
  medicine_name: { type: String, required: true },
  dosage: { type: String, default: '' },
  frequency: { type: String, default: '1-0-1' },
  timing: {
    morning: { type: Boolean, default: true },
    afternoon: { type: Boolean, default: false },
    evening: { type: Boolean, default: true },
    night: { type: Boolean, default: false },
  },
  food_relation: {
    type: String,
    enum: ['after meals', 'before meals', 'with meals', 'empty stomach', 'as needed'],
    default: 'after meals',
  },
  days: { type: Number, default: 5 },
  duration: { type: String, default: '5 days' },
  instructions: { type: String, default: 'After meals' },
});

// Helper to compute standard 1-0-1 display string from timing object
prescriptionItemSchema.pre('save', function (next) {
  if (this.timing) {
    const m = this.timing.morning ? '1' : '0';
    const a = this.timing.afternoon ? '1' : '0';
    const e = this.timing.evening ? '1' : '0';
    const n = this.timing.night ? '1' : '0';
    // If night is set, show 4-slot format (e.g. 1-0-0-1), else 3-slot format (1-0-1)
    if (this.timing.night) {
      this.frequency = `${m}-${a}-${e}-${n}`;
    } else {
      this.frequency = `${m}-${a}-${e}`;
    }
  }
  next();
});

const prescriptionSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    symptom: { type: String, default: '' },
    diagnosis: { type: String, default: '' },
    advice: { type: String, default: '' },
    note: { type: String, default: '' },
    validity: { type: Number, default: 30 },
    outcome: {
      type: String,
      enum: ['continue_opd', 'recommend_admission', 'referral', 'discharge'],
      default: 'continue_opd',
    },
    follow_up_date: { type: String, default: '' },
    admission_recommended: { type: Boolean, default: false },
    admission_department: { type: String, default: '' },
    admission_urgency: {
      type: String,
      enum: ['routine', 'urgent', 'emergency'],
      default: 'routine',
    },
    dispense_status: {
      type: String,
      enum: ['pending', 'partially_dispensed', 'dispensed', 'cancelled'],
      default: 'pending',
    },
    items: [prescriptionItemSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Prescription', prescriptionSchema);
