const mongoose = require('mongoose');
const { nextSequentialCode } = require('../utils/sequence');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const prescriptionItemSchema = new mongoose.Schema({
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
  name: { type: String, default: '' },
  medicine_name: { type: String, required: true },
  strength: { type: String, default: '' },
  dose: { type: String, default: '' },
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
    enum: ['before', 'after', 'with', 'after meals', 'before meals', 'with meals', 'empty stomach', 'as needed'],
    default: 'after',
  },
  duration_days: { type: Number, default: 5, min: 1 },
  days: { type: Number, default: 5, min: 1 },
  duration: { type: String, default: '5 days' },
  instructions: { type: String, default: 'After meals' },
});

prescriptionItemSchema.pre('validate', function (next) {
  if (!this.medicine_name && this.name) {
    this.medicine_name = this.name;
  }
  if (!this.name && this.medicine_name) {
    this.name = this.medicine_name;
  }
  next();
});

// Helper to normalize structured medicine fields & timing/duration
prescriptionItemSchema.pre('save', function (next) {
  if (!this.name && this.medicine_name) this.name = this.medicine_name;
  if (!this.medicine_name && this.name) this.medicine_name = this.name;

  if (this.strength || this.dose) {
    if (!this.dosage) {
      this.dosage = [this.strength, this.dose].filter(Boolean).join(' ').trim();
    }
  } else if (this.dosage) {
    this.strength = this.dosage;
  }

  const dur = Number(this.duration_days ?? this.days) || 5;
  this.duration_days = dur;
  this.days = dur;
  this.duration = `${dur} days`;

  if (this.timing && (!this.frequency || /^\d-\d-\d(-\d)?$/.test(this.frequency))) {
    const m = this.timing.morning ? '1' : '0';
    const a = this.timing.afternoon ? '1' : '0';
    const e = this.timing.evening ? '1' : '0';
    const n = this.timing.night ? '1' : '0';
    this.frequency = this.timing.night ? `${m}-${a}-${e}-${n}` : `${m}-${a}-${e}`;
  }
  next();
});

const prescriptionSchema = new mongoose.Schema(
  {
    rx_number: { type: String, unique: true, sparse: true, index: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    assigned_to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assigned_to_name: { type: String, default: '' },
    appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    admission_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null, index: true },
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

prescriptionSchema.pre('save', async function (next) {
  if (!this.rx_number) {
    this.rx_number = await nextSequentialCode(mongoose.model('Prescription'), 'rx_number', {
      prefix: 'RX-',
      startAt: 1000,
    });
  }
  next();
});

applyFieldEncryption(prescriptionSchema, {
  fields: ['symptom', 'diagnosis', 'advice', 'note'],
  arraySubfields: [{ arrayPath: 'items', fields: ['instructions'] }],
});

module.exports = mongoose.model('Prescription', prescriptionSchema);
