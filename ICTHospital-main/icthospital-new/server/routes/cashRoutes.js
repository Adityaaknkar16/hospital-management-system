const express = require('express');
const router = express.Router();
const {
  getCashClose,
  storeCashClose,
  getCashCloseById,
  getDayBook,
  getSettlement,
  settlePatient,
} = require('../controllers/cashController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/close', checkPermission('cash_close'), getCashClose);
router.post('/close', checkPermission('cash_close'), storeCashClose);
router.get('/close/:id', checkPermission('cash_close'), getCashCloseById);

router.get('/day-book', checkPermission('view_payment_reports'), getDayBook);
router.get('/settlement', checkPermission('payment_add'), getSettlement);
router.post('/settlement/:patientId', checkPermission('payment_add'), settlePatient);

module.exports = router;

