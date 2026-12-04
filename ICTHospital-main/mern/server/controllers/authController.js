const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RolePermission = require('../models/RolePermission');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');

const generateToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is required');
  return jwt.sign({ id }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { login, password } = req.body;
    if (!login || !password) {
      return res.status(400).json({ success: false, message: 'Please provide username/email and password' });
    }

    // Support login by username or email
    const user = await User.findOne({
      $or: [{ login: login.trim() }, { email: login.trim().toLowerCase() }],
    });

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!user.active) {
      return res.status(403).json({ success: false, message: 'Account has been disabled. Contact administrator.' });
    }

    // Fetch user permissions
    let permissions = [];
    if (user.group === 'admin') {
      permissions = ['*']; // Full access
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
        branch_id: user.branch_id,
        permissions,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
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

// @desc    Update user profile
// @route   PUT /api/auth/profile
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

