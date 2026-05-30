const router = require('express').Router();
const { body } = require('express-validator');
const { validate }   = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl      = require('../controllers/authController');
const oauthCtrl = require('../controllers/oauthController');

// ── Bearer Token (JWT) ────────────────────────────────────────
// POST /api/auth/login  → get JWT access + refresh token
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
    validate,
  ],
  ctrl.login
);

// POST /api/auth/refresh  → exchange refresh token for new access token
router.post('/refresh', ctrl.refreshToken);

// POST /api/auth/logout   → invalidate refresh token
router.post('/logout', ctrl.logout);

// ── Protected routes – support ALL three auth schemes ─────────
// GET /api/auth/profile   → works with Basic, Bearer JWT, Bearer OAuth2
router.get('/profile', authenticate, ctrl.profile);

// GET /api/auth/users     → admin only
router.get('/users', authenticate, authorize('admin'), ctrl.listUsers);

// ── Basic Auth reference ──────────────────────────────────────
// GET /api/auth/apikeys   → list API keys for Basic Auth (admin only)
router.get('/apikeys', authenticate, authorize('admin'), oauthCtrl.listApiKeys);

// GET /api/auth/basic-test → test Basic Auth with username:password
// Use Postman → Authorization → Basic Auth → enter email + Admin@1234
router.get('/basic-test', authenticate, (req, res) => {
  res.json({
    success: true,
    message: 'Basic Auth successful!',
    data: {
      authMethod: req.authMethod,
      user: req.user,
    },
  });
});

module.exports = router;
