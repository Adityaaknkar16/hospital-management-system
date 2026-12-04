const mongoose = require('mongoose');

const rolePermissionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      unique: true,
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
    },
    permissions: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('RolePermission', rolePermissionSchema);
