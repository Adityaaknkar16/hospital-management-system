const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');
const { getAuditLogs } = require('../controllers/auditController');

router.use(protect);
router.get('/', checkPermission('audit_log_view'), getAuditLogs);

module.exports = router;

