const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    date: { type: String, required: true }, // "YYYY-MM-DD"
    time_slot: { type: String, default: '' }, // e.g. "10:00 - 10:15"
    s_time: { type: String, default: '' },
    e_time: { type: String, default: '' },
    remarks: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'arrived', 'in consultation', 'completed', 'cancelled'],
      default: 'confirmed',
    },
    // Vitals recorded at check-in / triage
    b_p: { type: String, default: '' },
    pulse: { type: String, default: '' },
    temprature: { type: String, default: '' },
    weight: { type: String, default: '' },
    // OPD queue & token management
    token_no: { type: Number, default: null },
    checked_in_at: { type: Date, default: null },
    consult_started_at: { type: Date, default: null },
    checked_out_at: { type: Date, default: null },
    visit_type: { type: String, enum: ['Consultation', 'Follow-up', 'Emergency', 'Routine'], default: 'Consultation' },
    payment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    mode: { type: String, enum: ['in-person', 'video'], default: 'in-person' },
    video_room: { type: String, default: '' },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  },
  { timestamps: true }
);

// Autoincrement token per doctor per date when status is 'arrived' or 'in consultation'
appointmentSchema.pre('save', async function (next) {
  if (['arrived', 'in consultation'].includes(this.status) && this.token_no === null && this.doctor && this.date) {
    const highest = await mongoose.model('Appointment').findOne({
      doctor: this.doctor,
      date: this.date,
      token_no: { $ne: null }
    }).sort({ token_no: -1 });
    this.token_no = highest ? highest.token_no + 1 : 1;
    if (!this.checked_in_at) {
      this.checked_in_at = new Date();
    }
  }
  next();
});

module.exports = mongoose.model('Appointment', appointmentSchema);

