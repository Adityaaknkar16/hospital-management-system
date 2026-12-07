const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    firstname: { type: String, required: true },
    lastname: { type: String, default: '' },
    login: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true },
    group: {
      type: String,
      required: true,
      enum: [
        'admin',
        'doctor',
        'nurse',
        'nursing_supervisor',
        'accountant',
        'receptionist',
        'pharmacist',
        'laboratorist',
        'housekeeping',
        'patient',
      ],
      default: 'receptionist',
    },
    // Links Patient account to the clinical Patient record
    patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', default: null },
    patient_code: { type: String, default: null, index: true },
    desc: { type: String, default: '' },
    phone: { type: String, default: '' },
    branch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Never serialize password hashes in API JSON outputs
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  },
});

userSchema.set('toObject', {
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
