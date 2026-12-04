const User = require('../models/User');
const RolePermission = require('../models/RolePermission');
const { ROLES, PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = require('../config/permissions');

// @desc    List all users
// @route   GET /api/users
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create new user
// @route   POST /api/users
exports.createUser = async (req, res) => {
  try {
    const { firstname, lastname, login, email, password, group, desc, phone, branch_id } = req.body;

    const existingUser = await User.findOne({
      $or: [{ login: login.trim() }, { email: email.trim().toLowerCase() }],
    });

    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Username or email already in use' });
    }

    const user = await User.create({
      firstname,
      lastname,
      login: login.trim(),
      email: email.trim().toLowerCase(),
      password,
      group: group || 'receptionist',
      desc,
      phone,
      branch_id: branch_id || null,
    });

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        id: user._id,
        firstname: user.firstname,
        lastname: user.lastname,
        login: user.login,
        email: user.email,
        group: user.group,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get user by id
// @route   GET /api/users/:id
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update user
// @route   PUT /api/users/:id
exports.updateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    user.firstname = req.body.firstname || user.firstname;
    user.lastname = req.body.lastname !== undefined ? req.body.lastname : user.lastname;
    user.email = req.body.email || user.email;
    user.group = req.body.group || user.group;
    user.desc = req.body.desc !== undefined ? req.body.desc : user.desc;
    user.phone = req.body.phone !== undefined ? req.body.phone : user.phone;
    if (req.body.active !== undefined) user.active = req.body.active;
    if (req.body.password) user.password = req.body.password;

    await user.save();
    res.json({ success: true, message: 'User updated successfully', data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.login === 'admin') {
      return res.status(400).json({ success: false, message: 'Primary administrator account cannot be deleted' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get permissions matrix
// @route   GET /api/users/permissions/matrix
exports.getPermissionsMatrix = async (req, res) => {
  try {
    const roleDocs = await RolePermission.find();
    const roleMap = {};

    Object.values(ROLES).forEach(role => {
      const found = roleDocs.find(r => r.role === role);
      roleMap[role] = found ? found.permissions : (DEFAULT_ROLE_PERMISSIONS[role] || []);
    });

    res.json({
      success: true,
      roles: ROLES,
      allPermissions: PERMISSIONS,
      matrix: roleMap,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update role permissions
// @route   POST /api/users/permissions/update
exports.updateRolePermissions = async (req, res) => {
  try {
    const { role, permissions } = req.body;
    if (!role || !Array.isArray(permissions)) {
      return res.status(400).json({ success: false, message: 'Invalid role or permissions payload' });
    }

    let roleDoc = await RolePermission.findOne({ role });
    if (roleDoc) {
      roleDoc.permissions = permissions;
      await roleDoc.save();
    } else {
      roleDoc = await RolePermission.create({ role, permissions });
    }

    res.json({ success: true, message: `Permissions updated for role [${role}]`, data: roleDoc });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

