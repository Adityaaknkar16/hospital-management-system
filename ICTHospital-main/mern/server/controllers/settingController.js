const Setting = require('../models/Setting');
const Branch = require('../models/Branch');

// @desc    Get hospital settings
// @route   GET /api/settings
exports.getSettings = async (req, res) => {
  try {
    let settings = await Setting.findOne();
    if (!settings) {
      settings = await Setting.create({});
    }
    res.json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update hospital settings
// @route   PUT /api/settings
exports.updateSettings = async (req, res) => {
  try {
    let settings = await Setting.findOne();
    if (!settings) {
      settings = await Setting.create(req.body);
    } else {
      Object.assign(settings, req.body);
      await settings.save();
    }
    res.json({ success: true, message: 'Hospital settings saved', data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get hospital branches
// @route   GET /api/settings/branches
exports.getBranches = async (req, res) => {
  try {
    const branches = await Branch.find().sort({ is_main: -1, name: 1 });
    res.json({ success: true, data: branches });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create branch
// @route   POST /api/settings/branches
exports.createBranch = async (req, res) => {
  try {
    const branch = await Branch.create(req.body);
    res.status(201).json({ success: true, message: 'Hospital branch registered', data: branch });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

