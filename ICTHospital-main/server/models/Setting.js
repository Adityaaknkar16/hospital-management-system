const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema(
  {
    hospital_name: { type: String, default: 'ICTHospital Management System' },
    address: { type: String, default: '123 Medical Center Boulevard' },
    phone: { type: String, default: '+1 (555) 019-2834' },
    email: { type: String, default: 'info@icthospital.com' },
    currency: { type: String, default: 'USD ($)' },
    sms_gateway: { type: String, default: 'ICTCore' },
    livekit_url: { type: String, default: '' },
    telemedicine_base_url: { type: String, default: 'https://meet.jit.si' },
    telemedicine_room_prefix: { type: String, default: 'icthospital' },
    appointment_reminder_enabled: { type: Boolean, default: true },
    appointment_reminder_days: { type: Number, default: 1 },
    payment_reminder_enabled: { type: Boolean, default: false },
    timezone: { type: String, default: 'UTC' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);
