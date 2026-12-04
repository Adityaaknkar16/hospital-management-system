const express = require('express');
const router = express.Router();
const {
  getSectors,
  createSector,
  getIncome,
  createIncome,
  getExpenses,
  createExpense,
  getSummary,
} = require('../controllers/accountingController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/summary', checkPermission('accounting'), getSummary);

router.route('/sectors')
  .get(checkPermission('accounting'), getSectors)
  .post(checkPermission('accounting'), createSector);

router.route('/income')
  .get(checkPermission('accounting'), getIncome)
  .post(checkPermission('accounting'), createIncome);

router.route('/expenses')
  .get(checkPermission('expense_view'), getExpenses)
  .post(checkPermission('expense_add'), createExpense);

module.exports = router;

