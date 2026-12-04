const mongoose = require('mongoose');

const consultationSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    chief_complaint: { type: String, default: '' },
    examination: { type: String, default: '' },
    diagnosis: { type: String, default: '' },
    treatment_plan: { type: String, default: '' },
    follow_up_date: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Consultation', consultationSchema);

