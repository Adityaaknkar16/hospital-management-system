const mongoose = require('mongoose');

const smsLogSchema = new mongoose.Schema(
  {
    recipient_role: { type: String, default: 'patient' },
    recipient_name: { type: String, default: '' },
    recipient_phone: { type: String, default: '' },
    channel: { type: String, enum: ['sms', 'voice', 'in_app'], default: 'sms' },
    template_name: { type: String, default: '' },
    message: { type: String, required: true },
    status: { type: String, enum: ['queued', 'sent', 'failed'], default: 'sent' },
    sent_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SmsLog', smsLogSchema);

