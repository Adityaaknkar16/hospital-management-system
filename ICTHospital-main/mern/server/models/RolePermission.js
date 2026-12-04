const mongoose = require('mongoose');

const rolePermissionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      unique: true,
      enum: ['admin', 'doctor', 'nurse', 'accountant', 'receptionist', 'pharmacist', 'laboratorist'],
    },
    permissions: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('RolePermission', rolePermissionSchema);

