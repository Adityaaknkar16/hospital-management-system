const express = require('express');
const router = express.Router();
const {
  getInvoices,
  getInvoiceById,
  createInvoice,
  recordPayment,
  deleteInvoice,
  getServices,
  createService,
  updateService,
  deleteService,
} = require('../controllers/invoiceController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/services/all', checkPermission('service_view'), getServices);
router.post('/services', checkPermission('service_add'), createService);
router.route('/services/:id')
  .put(checkPermission('service_update'), updateService)
  .delete(checkPermission('service_delete'), deleteService);

router.route('/')
  .get(checkPermission('invoice_view'), getInvoices)
  .post(checkPermission('payment_add'), createInvoice);

router.route('/:id')
  .get(checkPermission('invoice_view'), getInvoiceById)
  .delete(checkPermission('payment_delete'), deleteInvoice);

router.post('/:id/pay', checkPermission('payment_add'), recordPayment);

module.exports = router;
