const express = require('express');
const router = express.Router();
const {
  getSettings,
  updateSettings,
  getBranches,
  createBranch,
} = require('../controllers/settingController');
const { protect, adminOnly } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(getSettings)
  .put(adminOnly, updateSettings);

router.route('/branches')
  .get(checkPermission('branch_view'), getBranches)
  .post(checkPermission('branch_add'), createBranch);

module.exports = router;

