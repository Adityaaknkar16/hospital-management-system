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
    timezone: { type: String, default: 'UTC' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);

