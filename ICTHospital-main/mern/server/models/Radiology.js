const mongoose = require('mongoose');

const radiologySchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    exam_name: { type: String, required: true }, // e.g. "Chest X-Ray", "MRI Brain"
    category: { type: String, default: 'X-Ray' }, // X-Ray, CT, MRI, Ultrasound
    date: { type: String, default: () => new Date().toISOString().split('T')[0] },
    findings: { type: String, default: '' },
    impression: { type: String, default: '' },
    status: { type: String, enum: ['requested', 'in-progress', 'completed'], default: 'requested' },
    img_url: { type: String, default: '' },
    invoice_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Radiology', radiologySchema);

