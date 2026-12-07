const mongoose = require('mongoose');
const { nextSequentialCode } = require('../utils/sequence');

const admissionSchema = new mongoose.Schema(
  {
    admission_number: { type: String, unique: true, sparse: true, index: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true },
    bed_number: { type: String, default: '' },
    category: { type: String, default: '' },
    attending_doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    a_time: { type: Date, default: Date.now },
    d_time: { type: Date, default: null },
    admission_notes: { type: String, default: '' },
    discharge_summary: { type: String, default: '' },
    status: { type: String, enum: ['admitted', 'discharged'], default: 'admitted' },
  },
  { timestamps: true }
);

admissionSchema.pre('save', async function (next) {
  if (!this.admission_number) {
    this.admission_number = await nextSequentialCode(mongoose.model('Admission'), 'admission_number', {
      prefix: 'ADM-',
      startAt: 1000,
    });
  }
  next();
});

module.exports = mongoose.model('Admission', admissionSchema);

