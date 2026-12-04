const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, default: '' },
    department: { type: String, required: true },
    department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    share_policy: { type: mongoose.Schema.Types.ObjectId, ref: 'SharePolicy', default: null },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    room_number: { type: String, default: 'Room 101' },
    avg_consultation_mins: { type: Number, default: 15 },
    profile: { type: String, default: '' },
    img_url: { type: String, default: '' },
    visit_fee: { type: Number, default: 0 },
    weekly_slots: [
      {
        day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
        start_time: String,
        end_time: String,
        slot_duration: { type: Number, default: 15 },
        active: { type: Boolean, default: true },
      },
    ],
    blocked_dates: [{ date: String, start_time: String, end_time: String, reason: String }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Doctor', doctorSchema);
