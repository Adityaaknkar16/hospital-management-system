const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  getLabOrders,
  getLabOrderById,
  createLabOrder,
  saveResults,
  uploadReportFile,
  downloadReportFile,
  updateSampleStatus,
  emergencyOverride,
  getReportAccess,
  deleteLabOrder,
  getCatalogue,
  createCatalogueItem,
  updateCatalogueItem,
  deleteCatalogueItem,
} = require('../controllers/labController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');
const { ALLOWED_LAB_MIMES, MAX_LAB_FILE_BYTES } = require('../utils/fileStorage');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LAB_FILE_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_LAB_MIMES.has(file.mimetype)) {
      const err = new Error('Unsupported file type. Allowed formats: PDF, PNG, JPG, WEBP.');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});

const handleReportUpload = (req, res, next) => {
  upload.single('report')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: `File too large. Maximum allowed size is ${Math.round(MAX_LAB_FILE_BYTES / (1024 * 1024))} MB.`,
      });
    }
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  });
};

router.use(protect);

router.get('/catalogue', checkPermission('lab_test_view'), getCatalogue);
router.post('/catalogue', checkPermission('lab_test_add'), createCatalogueItem);
router.route('/catalogue/:id')
  .put(checkPermission('lab_test_update'), updateCatalogueItem)
  .delete(checkPermission('lab_test_delete'), deleteCatalogueItem);

router.route('/')
  .get(checkPermission('lab_test_view'), getLabOrders)
  .post(checkPermission('lab_test_add'), createLabOrder);

router.post('/:id/results', checkPermission('lab_test_update'), saveResults);
router.post('/:id/upload-report', checkPermission('lab_test_update'), handleReportUpload, uploadReportFile);
router.get('/:id/report-file', checkPermission('lab_test_view'), downloadReportFile);
router.post('/:id/sample-status', checkPermission('lab_test_update'), updateSampleStatus);
router.post('/:id/emergency-override', checkPermission('lab_test_update'), emergencyOverride);
router.get('/:id/access', checkPermission('lab_test_view'), getReportAccess);

router.route('/:id')
  .get(checkPermission('lab_test_view'), getLabOrderById)
  .delete(checkPermission('lab_test_delete'), deleteLabOrder);

module.exports = router;
