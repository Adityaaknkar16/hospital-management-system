const mongoose = require('mongoose');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const consultationSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    chief_complaint: { type: String, default: '' },
    presenting_complaint: { type: String, default: '' },
    history: { type: String, default: '' },
    examination: { type: mongoose.Schema.Types.Mixed, default: {} },
    provisional_diagnosis: { type: String, default: '' },
    diagnosis: { type: String, default: '' },
    treatment_plan: { type: String, default: '' },
    plan: { type: String, default: '' },
    treatment: { type: String, default: '' },
    follow_up_date: { type: String, default: '' },
    follow_up_notes: { type: String, default: '' },
    allergies: { type: String, default: '' },
    past_history: { type: mongoose.Schema.Types.Mixed, default: {} },
    social_history: { type: mongoose.Schema.Types.Mixed, default: {} },
    specialty: { type: mongoose.Schema.Types.Mixed, default: {} },
    immunizations: { type: mongoose.Schema.Types.Mixed, default: {} },
    vitals: {
      b_p: { type: String, default: '' },
      pulse: { type: String, default: '' },
      temprature: { type: String, default: '' },
      weight: { type: String, default: '' },
    },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'completed'], default: 'draft' },
    completed_at: { type: Date, default: null },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

applyFieldEncryption(consultationSchema, {
  fields: [
    'chief_complaint',
    'presenting_complaint',
    'history',
    'provisional_diagnosis',
    'diagnosis',
    'treatment_plan',
    'plan',
    'treatment',
    'follow_up_notes',
    'allergies',
    'notes',
    'vitals.b_p',
    'vitals.pulse',
    'vitals.temprature',
    'vitals.weight',
  ],
  jsonFields: ['examination', 'past_history', 'social_history', 'specialty', 'immunizations'],
});

module.exports = mongoose.model('Consultation', consultationSchema);
