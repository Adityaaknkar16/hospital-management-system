const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    patient_name: { type: String, default: '' },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    doctor_name: { type: String, default: '' },
    room_number: { type: String, default: '' },
    date: { type: String, required: true },
    time_slot: { type: String, default: '' },
    s_time: { type: String, default: '' },
    e_time: { type: String, default: '' },
    remarks: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'arrived',
        'in consultation',
        'awaiting_reports',
        'completed',
        'cancelled',
        'no-show',
        'skipped',
      ],
      default: 'confirmed',
    },
    priority: {
      type: String,
      enum: ['normal', 'urgent', 'emergency'],
      default: 'normal',
    },
    booked_online: { type: Boolean, default: false },
    payment_mode: {
      type: String,
      enum: ['online', 'counter', 'exempt'],
      default: 'counter',
    },
    payment_status: {
      type: String,
      enum: ['unpaid', 'paid', 'exempt', 'refunded'],
      default: 'unpaid',
    },
    payment_ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    b_p: { type: String, default: '' },
    pulse: { type: String, default: '' },
    temprature: { type: String, default: '' },
    weight: { type: String, default: '' },
    token_no: { type: Number, default: null },
    called_at: { type: Date, default: null },
    checked_in_at: { type: Date, default: null },
    consult_started_at: { type: Date, default: null },
    checked_out_at: { type: Date, default: null },
    estimated_wait_mins: { type: Number, default: 0 },
    visit_type: {
      type: String,
      enum: ['Consultation', 'Follow-up', 'Emergency', 'Routine', 'first', 'follow_up', 'emergency', 'routine'],
      default: 'Consultation',
    },
    payment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    mode: { type: String, enum: ['in-person', 'video'], default: 'in-person' },
    video_room: { type: String, default: '' },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  },
  { timestamps: true }
);

appointmentSchema.pre('save', async function (next) {
  if (['arrived', 'in consultation', 'confirmed'].includes(this.status) && this.token_no === null && this.doctor && this.date) {
    const highest = await mongoose.model('Appointment').findOne({
      doctor: this.doctor,
      date: this.date,
      token_no: { $ne: null },
    }).sort({ token_no: -1 });

    this.token_no = highest && highest.token_no ? highest.token_no + 1 : 1;
    if (!this.checked_in_at && this.status === 'arrived') {
      this.checked_in_at = new Date();
    }
  }

  if (!this.room_number && this.doctor) {
    const doc = await mongoose.model('Doctor').findById(this.doctor).select('room_number');
    if (doc && doc.room_number) {
      this.room_number = doc.room_number;
    }
  }

  next();
});

module.exports = mongoose.model('Appointment', appointmentSchema);
