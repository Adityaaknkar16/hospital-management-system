const express = require('express');
const router = express.Router();
const {
  getTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  sendMessage,
  getLogs,
  deleteLog,
} = require('../controllers/messageController');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect);
router.use(adminOnly);

router.route('/templates')
  .get(getTemplates)
  .post(createTemplate);

router.route('/templates/:id')
  .put(updateTemplate)
  .delete(deleteTemplate);

router.post('/send', sendMessage);
router.get('/logs', getLogs);
router.delete('/logs/:id', deleteLog);

module.exports = router;

