const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/patientController');

const createRules = [
  body('firstName').trim().notEmpty().withMessage('firstName is required.'),
  body('lastName').trim().notEmpty().withMessage('lastName is required.'),
  body('dateOfBirth').isISO8601().withMessage('dateOfBirth must be a valid date (YYYY-MM-DD).'),
  body('gender').isIn(['male', 'female', 'other']).withMessage("gender must be 'male', 'female', or 'other'."),
  body('bloodGroup')
    .isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
    .withMessage('bloodGroup must be a valid blood group.'),
  body('phone').notEmpty().withMessage('phone is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  validate,
];

// All patient routes require authentication
router.use(authenticate);

// GET /api/patients
router.get('/', ctrl.getAll);

// GET /api/patients/:id
router.get('/:id', ctrl.getById);

// GET /api/patients/:id/appointments
router.get('/:id/appointments', ctrl.getAppointments);

// GET /api/patients/:id/records
router.get('/:id/records', ctrl.getMedicalRecords);

// POST /api/patients  (doctor or admin)
router.post('/', authorize('admin', 'doctor', 'nurse'), createRules, ctrl.create);

// PUT /api/patients/:id
router.put('/:id', authorize('admin', 'doctor', 'nurse'), ctrl.update);

// PATCH /api/patients/:id
router.patch('/:id', authorize('admin', 'doctor', 'nurse'), ctrl.patch);

// DELETE /api/patients/:id  (admin only)
router.delete('/:id', authorize('admin'), ctrl.remove);

module.exports = router;
