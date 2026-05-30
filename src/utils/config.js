module.exports = {
  // ── Bearer / JWT ─────────────────────────────────────────────
  JWT_SECRET: process.env.JWT_SECRET || 'healthapi_jwt_super_secret_key_2025',
  JWT_EXPIRES_IN: '1h',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'healthapi_refresh_super_secret_key_2025',
  JWT_REFRESH_EXPIRES_IN: '7d',

  // ── OAuth 2.0 ────────────────────────────────────────────────
  OAUTH_CLIENT_ID:     'healthapi_client_001',
  OAUTH_CLIENT_SECRET: 'healthapi_oauth_secret_XyZ_2025',
  OAUTH_ACCESS_TOKEN_TTL:  3600,       // seconds → 1 hour
  OAUTH_REFRESH_TOKEN_TTL: 604800,     // seconds → 7 days
  OAUTH_AUTH_CODE_TTL:     300,        // seconds → 5 minutes

  // ── Server ───────────────────────────────────────────────────
  PORT: process.env.PORT || 3000,
  BASE_URL: process.env.BASE_URL || 'http://localhost:3000',
};
