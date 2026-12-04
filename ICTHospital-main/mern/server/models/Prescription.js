const mongoose = require('mongoose');

const prescriptionItemSchema = new mongoose.Schema({
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
  medicine_name: { type: String, required: true },
  dosage: { type: String, default: '' }, // e.g. "500mg"
  frequency: { type: String, default: '1-0-1' }, // e.g. "1-0-1", "TDS", "OD"
  days: { type: Number, default: 5 },
  instructions: { type: String, default: 'After meals' },
});

const prescriptionSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    symptom: { type: String, default: '' },
    advice: { type: String, default: '' },
    note: { type: String, default: '' },
    validity: { type: Number, default: 30 }, // Days valid
    items: [prescriptionItemSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Prescription', prescriptionSchema);

