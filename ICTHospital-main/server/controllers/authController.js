const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Patient = require('../models/Patient');
const RolePermission = require('../models/RolePermission');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');
const { getJwtSecret } = require('../config/jwt');
const { buildPatientEmailFilter } = require('../utils/patientSearch');
const { withTransaction } = require('../utils/transaction');

const generateToken = (id) => {
  return jwt.sign({ id }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

exports.login = async (req, res) => {
  try {
    const { login, password } = req.body;
    if (!login || !password) {
      return res.status(400).json({ success: false, message: 'Please provide username/email and password' });
    }

    const user = await User.findOne({
      $or: [{ login: login.trim() }, { email: login.trim().toLowerCase() }],
    });

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!user.active) {
      return res.status(403).json({ success: false, message: 'Account has been disabled. Contact administrator.' });
    }

    let permissions = [];
    if (user.group === 'admin') {
      permissions = ['*'];
    } else {
      const roleDoc = await RolePermission.findOne({ role: user.group });
      permissions = roleDoc && roleDoc.permissions ? roleDoc.permissions : (DEFAULT_ROLE_PERMISSIONS[user.group] || []);
    }

    const token = generateToken(user._id);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        firstname: user.firstname,
        lastname: user.lastname,
        login: user.login,
        email: user.email,
        group: user.group,
        patient_id: user.patient_id,
        patient_code: user.patient_code,
        branch_id: user.branch_id,
        permissions,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Self-service Patient Registration
// @route   POST /api/auth/register-patient
// @access  Public
exports.registerPatient = async (req, res) => {
  try {
    const {
      firstname = '',
      lastname = '',
      name = '',
      login: preferredLogin = '',
      email,
      phone = '',
      password,
      existing_patient_id = '',
      sex = 'Other',
      birthdate,
      age,
      bloodgroup = 'O+',
      address = '',
    } = req.body || {};

    let resolvedFirst = String(firstname || '').trim();
    let resolvedLast = String(lastname || '').trim();
    if (!resolvedFirst && name && String(name).trim()) {
      const parts = String(name).trim().split(/\s+/);
      resolvedFirst = parts[0] || '';
      if (!resolvedLast && parts.length > 1) {
        resolvedLast = parts.slice(1).join(' ');
      }
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!resolvedFirst || !normalizedEmail || !rawPassword) {
      return res.status(400).json({ success: false, message: 'Full name, email and password are required' });
    }
    if (rawPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    let loginUsername = String(preferredLogin || '').trim();
    if (!loginUsername) {
      loginUsername = normalizedEmail.split('@')[0] + Math.floor(10 + Math.random() * 90);
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { login: loginUsername }],
    });
    if (existingUser) {
      const msg =
        existingUser.email === normalizedEmail
          ? 'An account with this email already exists'
          : 'This portal username is already taken';
      return res.status(409).json({ success: false, message: msg });
    }

    const { patient, user } = await withTransaction(async (session) => {
      let matchedPatient = null;
      if (existing_patient_id) {
        matchedPatient = await Patient.findOne({ patient_id: String(existing_patient_id).trim() }).session(session || null);
      }
      if (!matchedPatient) {
        const emailFilter = buildPatientEmailFilter(normalizedEmail);
        if (emailFilter) {
          matchedPatient = await Patient.findOne(emailFilter).session(session || null);
        }
      }

      if (!matchedPatient) {
        const numericAge = age !== undefined && age !== '' && Number.isFinite(Number(age)) ? Number(age) : 0;
        const [createdPatient] = await Patient.create(
          [
            {
              name: [resolvedFirst, resolvedLast].filter(Boolean).join(' '),
              email: normalizedEmail,
              phone: String(phone || '').trim(),
              sex,
              birthdate: birthdate ? new Date(birthdate) : null,
              age: numericAge,
              bloodgroup,
              address,
              patient_type: 'General',
              how_added: 'self registration',
            },
          ],
          session ? { session } : undefined
        );
        matchedPatient = createdPatient;
      }

      const [createdUser] = await User.create(
        [
          {
            firstname: resolvedFirst,
            lastname: resolvedLast,
            login: loginUsername,
            email: normalizedEmail,
            password: rawPassword,
            group: 'patient',
            patient_id: matchedPatient._id,
            patient_code: matchedPatient.patient_id,
            phone: String(phone || '').trim(),
          },
        ],
        session ? { session } : undefined
      );

      return { patient: matchedPatient, user: createdUser };
    });

    const token = generateToken(user._id);
    const permissions = DEFAULT_ROLE_PERMISSIONS['patient'] || [];

    res.status(201).json({
      success: true,
      message: 'Patient account created successfully',
      token,
      user: {
        id: user._id,
        firstname: user.firstname,
        lastname: user.lastname,
        login: user.login,
        email: user.email,
        group: user.group,
        patient_id: patient._id,
        patient_code: patient.patient_id,
        permissions,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    let permissions = [];
    if (user.group === 'admin') {
      permissions = ['*'];
    } else {
      const roleDoc = await RolePermission.findOne({ role: user.group });
      permissions = roleDoc && roleDoc.permissions ? roleDoc.permissions : (DEFAULT_ROLE_PERMISSIONS[user.group] || []);
    }

    res.json({
      success: true,
      user: {
        ...user.toObject(),
        permissions,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.firstname = req.body.firstname || user.firstname;
    user.lastname = req.body.lastname !== undefined ? req.body.lastname : user.lastname;
    user.phone = req.body.phone !== undefined ? req.body.phone : user.phone;
    user.desc = req.body.desc !== undefined ? req.body.desc : user.desc;

    if (req.body.password) {
      user.password = req.body.password;
    }

    const updatedUser = await user.save();
    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: updatedUser._id,
        firstname: updatedUser.firstname,
        lastname: updatedUser.lastname,
        login: updatedUser.login,
        email: updatedUser.email,
        group: updatedUser.group,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
