const express = require('express');
const router = express.Router();
const {
  getSales,
  getSaleById,
  dispense,
} = require('../controllers/pharmacyController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.route('/')
  .get(checkPermission('pharmacy_stock_view'), getSales)
  .post(checkPermission('pharmacy_sale'), dispense);

router.get('/:id', checkPermission('pharmacy_stock_view'), getSaleById);

module.exports = router;

