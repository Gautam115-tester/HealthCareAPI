const router  = require('express').Router();
const { body } = require('express-validator');
const { validate }    = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/oauthController');

// ── Server metadata (no auth) ─────────────────────────────────
router.get('/.well-known/oauth-authorization-server', ctrl.serverMetadata);

// ── Registered clients (no auth — teaching reference) ─────────
router.get('/clients', ctrl.listClients);

// ── Step 1: Authorization Code request ───────────────────────
router.get('/authorize', ctrl.authorize);

// ── Step 2: Exchange code / get token ────────────────────────
router.post(
  '/token',
  [
    body('grant_type').notEmpty().withMessage('grant_type is required.'),
    validate,
  ],
  ctrl.token
);

// ── Revoke a token ────────────────────────────────────────────
router.post(
  '/revoke',
  [
    body('token').notEmpty().withMessage('token is required.'),
    validate,
  ],
  ctrl.revoke
);

// ── Introspect a token ────────────────────────────────────────
router.post(
  '/introspect',
  [
    body('token').notEmpty().withMessage('token is required.'),
    validate,
  ],
  ctrl.introspect
);

// ── Simulated OAuth callback (for browser redirect demo) ──────
router.get('/callback', (req, res) => {
  const { code, state, error: oauthError, error_description } = req.query;

  if (oauthError) {
    return res.status(400).json({
      success: false,
      error: { code: oauthError, message: error_description || 'Authorization failed.' },
    });
  }

  return res.status(200).json({
    success: true,
    message: 'OAuth callback received. Exchange this code at POST /api/oauth/token.',
    data: {
      code:  code  || null,
      state: state || null,
      nextStep: {
        method: 'POST',
        url: '/api/oauth/token',
        body: {
          grant_type:    'authorization_code',
          code,
          redirect_uri:  'http://localhost:3000/api/oauth/callback',
          client_id:     'healthapi_client_001',
          client_secret: 'healthapi_oauth_secret_XyZ_2025',
        },
      },
    },
  });
});

module.exports = router;
