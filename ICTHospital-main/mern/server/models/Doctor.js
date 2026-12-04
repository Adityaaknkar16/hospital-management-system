const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, default: '' },
    department: { type: String, required: true }, // department name or ref
    department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    profile: { type: String, default: '' }, // qualifications / bio
    img_url: { type: String, default: '' },
    visit_fee: { type: Number, default: 0 },
    share_policy_id: { type: mongoose.Schema.Types.ObjectId, ref: 'DoctorSharePolicy', default: null },
    weekly_slots: [
      {
        day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
        start_time: String, // e.g. "09:00"
        end_time: String,   // e.g. "13:00"
        slot_duration: { type: Number, default: 15 }, // minutes
      }
    ],
    blocked_dates: [{ date: String, reason: String }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Doctor', doctorSchema);

