const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../utils/config');
const { users, apiKeys, oauthAccessTokens } = require('../data/store');

// ─────────────────────────────────────────────────────────────
//  UNIFIED AUTHENTICATE MIDDLEWARE
//  Supports three strategies, tried in this priority order:
//    1. Basic Auth   → Authorization: Basic base64(email:password)
//                      OR Authorization: Basic base64(email:apiKey)
//    2. Bearer JWT   → Authorization: Bearer <jwt>          (from /api/auth/login)
//    3. OAuth2 Token → Authorization: Bearer <oauth_token>  (from /api/oauth/token)
// ─────────────────────────────────────────────────────────────
const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization'] || '';

  // ── 1. Basic Auth ──────────────────────────────────────────
  if (authHeader.startsWith('Basic ')) {
    return handleBasicAuth(req, res, next, authHeader);
  }

  // ── 2 & 3. Bearer token (JWT or OAuth2) ───────────────────
  if (authHeader.startsWith('Bearer ')) {
    return handleBearerAuth(req, res, next, authHeader);
  }

  return res.status(401).json({
    success: false,
    error: {
      code: 'MISSING_AUTH',
      message: 'Authorization header is required.',
      supportedSchemes: ['Basic', 'Bearer (JWT)', 'Bearer (OAuth2 token)'],
    },
  });
};

// ─────────────────────────────────────────────────────────────
//  BASIC AUTH  — two modes:
//   a) email : password    (classic credential check)
//   b) email : apiKey      (API key check)
// ─────────────────────────────────────────────────────────────
const handleBasicAuth = (req, res, next, authHeader) => {
  try {
    const base64 = authHeader.split(' ')[1];
    const decoded = Buffer.from(base64, 'base64').toString('utf-8');
    const colonIdx = decoded.indexOf(':');

    if (colonIdx === -1) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'BASIC_AUTH_MALFORMED',
          message: 'Basic auth credentials must be base64(username:password).',
        },
      });
    }

    const username = decoded.slice(0, colonIdx);
    const credential = decoded.slice(colonIdx + 1);

    // Mode b: API Key
    const apiKeyRecord = apiKeys.find((k) => k.key === credential);
    if (apiKeyRecord) {
      const user = users.find((u) => u.id === apiKeyRecord.userId);
      if (!user) {
        return res.status(401).json({
          success: false,
          error: { code: 'BASIC_AUTH_INVALID', message: 'API key is orphaned — no user found.' },
        });
      }
      req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      req.authMethod = 'basic-apikey';
      return next();
    }

    // Mode a: Password
    const user = users.find((u) => u.email === username);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'BASIC_AUTH_INVALID', message: 'Invalid username or password.' },
      });
    }

    // Accept plain-text "Admin@1234" for demo ease
    const valid = credential === 'Admin@1234';
    if (!valid) {
      return res.status(401).json({
        success: false,
        error: { code: 'BASIC_AUTH_INVALID', message: 'Invalid username or password.' },
      });
    }

    req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    req.authMethod = 'basic-password';
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      error: { code: 'BASIC_AUTH_ERROR', message: 'Could not decode Basic auth header.' },
    });
  }
};

// ─────────────────────────────────────────────────────────────
//  BEARER AUTH  — tries JWT first, then OAuth2 opaque token
// ─────────────────────────────────────────────────────────────
const handleBearerAuth = (req, res, next, authHeader) => {
  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      error: { code: 'MISSING_TOKEN', message: 'Bearer token is empty.' },
    });
  }

  // ── Try JWT first ─────────────────────────────────────────
  // JWTs have 3 dot-separated segments
  if (token.split('.').length === 3) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = { id: decoded.id, name: decoded.name, email: decoded.email, role: decoded.role };
      req.authMethod = 'bearer-jwt';
      return next();
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          error: { code: 'TOKEN_EXPIRED', message: 'JWT has expired. Please refresh your token or log in again.' },
        });
      }
      // Fall through to try OAuth2 (in case the format happened to have 3 dots)
    }
  }

  // ── Try OAuth2 opaque token ───────────────────────────────
  const oauthRecord = oauthAccessTokens.get(token);
  if (oauthRecord) {
    if (Date.now() > oauthRecord.expiresAt) {
      oauthAccessTokens.delete(token);
      return res.status(401).json({
        success: false,
        error: { code: 'OAUTH_TOKEN_EXPIRED', message: 'OAuth2 access token has expired. Use refresh_token to get a new one.' },
      });
    }
    const user = users.find((u) => u.id === oauthRecord.userId);
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    req.oauthScope = oauthRecord.scope;
    req.authMethod = 'bearer-oauth2';
    return next();
  }

  return res.status(401).json({
    success: false,
    error: {
      code: 'INVALID_TOKEN',
      message: 'Token is invalid, expired, or unrecognized. Supported: JWT (from /api/auth/login) or OAuth2 (from /api/oauth/token).',
    },
  });
};

// ─────────────────────────────────────────────────────────────
//  ROLE-BASED ACCESS CONTROL
// ─────────────────────────────────────────────────────────────
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHENTICATED', message: 'Please authenticate first.' },
      });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Required role(s): [${roles.join(', ')}]. Your role: ${req.user.role}`,
        },
      });
    }
    next();
  };
};

module.exports = { authenticate, authorize };

