const express = require('express');
const router = express.Router();
const {
  getSectors,
  createSector,
  updateSector,
  deleteSector,
  getIncome,
  createIncome,
  updateIncome,
  deleteIncome,
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  getSummary,
} = require('../controllers/accountingController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/summary', checkPermission('accounting'), getSummary);

router.route('/sectors')
  .get(checkPermission('accounting'), getSectors)
  .post(checkPermission('accounting'), createSector);

router.route('/sectors/:id')
  .put(checkPermission('accounting'), updateSector)
  .delete(checkPermission('accounting'), deleteSector);

router.route('/income')
  .get(checkPermission('accounting'), getIncome)
  .post(checkPermission('accounting'), createIncome);

router.route('/income/:id')
  .put(checkPermission('accounting'), updateIncome)
  .delete(checkPermission('accounting'), deleteIncome);

router.route('/expenses')
  .get(checkPermission('expense_view'), getExpenses)
  .post(checkPermission('expense_add'), createExpense);

router.route('/expenses/:id')
  .put(checkPermission('expense_update'), updateExpense)
  .delete(checkPermission('expense_delete'), deleteExpense);

module.exports = router;
