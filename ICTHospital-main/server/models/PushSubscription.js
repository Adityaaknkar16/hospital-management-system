const mongoose = require('mongoose');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const pushSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    endpoint: {
      type: String,
      required: true,
      trim: true,
    },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    user_agent: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

pushSubscriptionSchema.index({ user: 1, endpoint: 1 }, { unique: true });

applyFieldEncryption(pushSubscriptionSchema, {
  fields: ['keys.p256dh', 'keys.auth'],
});

module.exports = mongoose.model('PushSubscription', pushSubscriptionSchema);
