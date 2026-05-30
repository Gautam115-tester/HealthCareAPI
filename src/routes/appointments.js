const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/appointmentController');

const createRules = [
  body('patientId').notEmpty().withMessage('patientId is required.'),
  body('doctorId').notEmpty().withMessage('doctorId is required.'),
  body('appointmentDate').isISO8601().withMessage('appointmentDate must be a valid date (YYYY-MM-DD).'),
  body('appointmentTime')
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('appointmentTime must be in HH:MM format (e.g. 14:30).'),
  validate,
];

router.use(authenticate);

// GET /api/appointments
router.get('/', ctrl.getAll);

// GET /api/appointments/:id
router.get('/:id', ctrl.getById);

// POST /api/appointments
router.post('/', authorize('admin', 'doctor', 'nurse'), createRules, ctrl.create);

// PUT /api/appointments/:id
router.put('/:id', authorize('admin', 'doctor', 'nurse'), ctrl.update);

// PATCH /api/appointments/:id/status
router.patch('/:id/status', authorize('admin', 'doctor', 'nurse'), ctrl.updateStatus);

// DELETE /api/appointments/:id
router.delete('/:id', authorize('admin'), ctrl.remove);

module.exports = router;
