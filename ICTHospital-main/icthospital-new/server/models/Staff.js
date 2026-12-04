const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    staff_type: {
      type: String,
      required: true,
      enum: ['nurse', 'pharmacist', 'laboratorist', 'receptionist', 'accountant'],
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, default: '' },
    img_url: { type: String, default: '' },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Staff', staffSchema);

