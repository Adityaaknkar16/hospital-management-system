const mongoose = require('mongoose');

const admissionSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true },
    bed_number: { type: String, default: '' },
    category: { type: String, default: '' },
    attending_doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    a_time: { type: Date, default: Date.now }, // Admission timestamp
    d_time: { type: Date, default: null },     // Discharge timestamp (null = occupied)
    admission_notes: { type: String, default: '' },
    discharge_summary: { type: String, default: '' },
    status: { type: String, enum: ['admitted', 'discharged'], default: 'admitted' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Admission', admissionSchema);

