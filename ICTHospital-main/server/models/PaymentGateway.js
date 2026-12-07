const mongoose = require('mongoose');
const { applyFieldEncryption } = require('../utils/mongooseEncryption');

const paymentGatewaySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    status: { type: String, enum: ['enabled', 'disabled'], default: 'disabled' },
    merchant_key: { type: String, default: '' },
    salt: { type: String, default: '' },
    APIUsername: { type: String, default: '' },
    APIPassword: { type: String, default: '' },
    APISignature: { type: String, default: '' },
  },
  { timestamps: true }
);

// Write-only secrets are never returned to the frontend
paymentGatewaySchema.methods.toSafeJSON = function () {
  return {
    _id: this._id,
    name: this.name,
    status: this.status,
    has_merchant_key: Boolean(this.merchant_key),
    has_salt: Boolean(this.salt),
    has_APIUsername: Boolean(this.APIUsername),
    has_APIPassword: Boolean(this.APIPassword),
    has_APISignature: Boolean(this.APISignature),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

applyFieldEncryption(paymentGatewaySchema, {
  fields: ['merchant_key', 'salt', 'APIUsername', 'APIPassword', 'APISignature'],
});

module.exports = mongoose.model('PaymentGateway', paymentGatewaySchema);

