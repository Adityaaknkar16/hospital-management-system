const express = require('express');
const router = express.Router();
const {
  getMetadata,
  getConsultations,
  getConsultationById,
  getConsultationByVisit,
  saveVisitConsultation,
  saveConsultation,
  getTemplates,
  deleteTemplate,
} = require('../controllers/consultationController');
const { protect } = require('../middleware/auth');
const checkPermission = require('../middleware/checkPermission');

router.use(protect);

router.get('/meta', checkPermission('consultation_view'), getMetadata);
router.get('/templates', checkPermission('consultation_view'), getTemplates);
router.delete('/templates/:id', checkPermission('consultation_add'), deleteTemplate);

router.route('/visit/:appointmentId')
  .get(checkPermission('consultation_view'), getConsultationByVisit)
  .post(checkPermission('consultation_add'), saveVisitConsultation);

router.route('/')
  .get(checkPermission('consultation_view'), getConsultations)
  .post(checkPermission('consultation_add'), saveConsultation);

router.get('/:id', checkPermission('consultation_view'), getConsultationById);

module.exports = router;
