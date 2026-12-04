const Branch = require('../models/Branch');
const User = require('../models/User');

exports.getBranches = async (req, res) => {
  try {
    const [branches, users] = await Promise.all([
      Branch.find().sort({ is_main: -1, name: 1 }).lean(),
      User.find().select('firstname lastname login group branch_id').sort({ firstname: 1 }).lean(),
    ]);
    res.json({ success: true, data: branches, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createBranch = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'Branch name is required' });

    const exists = await Branch.findOne({ name });
    if (exists) return res.status(409).json({ success: false, message: 'A branch with that name already exists' });

    const branch = await Branch.create({
      name,
      address: req.body.address || '',
      phone: req.body.phone || '',
      email: req.body.email || '',
      is_main: Boolean(req.body.is_main),
      active: req.body.active !== undefined ? Boolean(req.body.active) : true,
    });
    res.status(201).json({ success: true, message: `${branch.name} added`, data: branch });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateBranch = async (req, res) => {
  try {
    const branch = await Branch.findById(req.params.id);
    if (!branch) return res.status(404).json({ success: false, message: 'Branch not found' });

    const name = String(req.body.name || branch.name).trim();
    const clash = await Branch.findOne({ name, _id: { $ne: branch._id } });
    if (clash) return res.status(409).json({ success: false, message: 'A branch with that name already exists' });

    branch.name = name;
    branch.address = req.body.address ?? branch.address;
    branch.phone = req.body.phone ?? branch.phone;
    branch.email = req.body.email ?? branch.email;
    if (req.body.is_main !== undefined) branch.is_main = Boolean(req.body.is_main);
    if (req.body.active !== undefined) branch.active = Boolean(req.body.active);
    await branch.save();

    res.json({ success: true, message: `Saved ${branch.name}`, data: branch });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.assignUsers = async (req, res) => {
  try {
    const branch = await Branch.findById(req.params.id);
    if (!branch) return res.status(404).json({ success: false, message: 'Branch not found' });

    const userIds = Array.isArray(req.body.users) ? req.body.users : [];
    await User.updateMany({ branch_id: branch._id, _id: { $nin: userIds } }, { $set: { branch_id: null } });
    if (userIds.length > 0) {
      await User.updateMany({ _id: { $in: userIds } }, { $set: { branch_id: branch._id } });
    }

    res.json({ success: true, message: `${userIds.length} user(s) assigned to ${branch.name}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.switchBranch = async (req, res) => {
  try {
    if (req.user.branch_id) {
      return res.status(403).json({ success: false, message: 'Your account is locked to a single branch.' });
    }

    const { branch_id } = req.body;
    if (!branch_id) {
      return res.json({ success: true, branch: null, message: 'Viewing all branches' });
    }

    const branch = await Branch.findOne({ _id: branch_id, active: true }).lean();
    if (!branch) return res.status(404).json({ success: false, message: 'Active branch not found' });

    res.json({ success: true, branch, message: `Switched active branch view to ${branch.name}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

