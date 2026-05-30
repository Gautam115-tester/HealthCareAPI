const crypto  = require('crypto');
const bcrypt  = require('bcryptjs');
const {
  users, oauthClients, authCodes,
  oauthAccessTokens, oauthRefreshTokens,
} = require('../data/store');
const {
  OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET,
  OAUTH_ACCESS_TOKEN_TTL, OAUTH_REFRESH_TOKEN_TTL, OAUTH_AUTH_CODE_TTL,
  BASE_URL,
} = require('../utils/config');
const { success, error } = require('../utils/response');

// ─────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────
const generateToken  = (prefix = 'hapi') =>
  `${prefix}_${crypto.randomBytes(24).toString('hex')}`;

const buildTokenResponse = (userId, clientId, scope) => {
  const accessToken  = generateToken('hapi_at');
  const refreshToken = generateToken('hapi_rt');
  const now = Date.now();

  oauthAccessTokens.set(accessToken, {
    userId, clientId, scope,
    expiresAt: now + OAUTH_ACCESS_TOKEN_TTL * 1000,
    tokenType: 'Bearer',
  });

  oauthRefreshTokens.set(refreshToken, {
    userId, clientId, scope,
    issuedAt: now,
  });

  const user = users.find((u) => u.id === userId);

  return {
    access_token:  accessToken,
    token_type:    'Bearer',
    expires_in:    OAUTH_ACCESS_TOKEN_TTL,
    refresh_token: refreshToken,
    scope,
    user: user ? { id: user.id, name: user.name, role: user.role } : undefined,
  };
};

const validateClient = (clientId, clientSecret) => {
  return oauthClients.find(
    (c) => c.clientId === clientId && c.clientSecret === clientSecret
  );
};

// ─────────────────────────────────────────────────────────────
//  GET /api/oauth/clients
//  List registered OAuth clients (for student reference)
// ─────────────────────────────────────────────────────────────
const listClients = (req, res) => {
  const safe = oauthClients.map(({ clientSecret: _, ...c }) => c);
  return success(res, safe, 'Registered OAuth2 clients.');
};

// ─────────────────────────────────────────────────────────────
//  GET /api/oauth/authorize
//  Step 1 of Authorization Code flow.
//  Validates client + redirect URI, issues an auth code.
//
//  Query params:
//    response_type  = "code"  (required)
//    client_id      (required)
//    redirect_uri   (required)
//    scope          (optional, space-separated)
//    state          (recommended)
//    code_challenge (optional, for PKCE)
//    code_challenge_method (optional, "S256")
// ─────────────────────────────────────────────────────────────
const authorize = (req, res) => {
  const { response_type, client_id, redirect_uri, scope, state, code_challenge, code_challenge_method } = req.query;

  // ── Validate response_type ────────────────────────────────
  if (response_type !== 'code') {
    return error(res, 400, 'UNSUPPORTED_RESPONSE_TYPE',
      'response_type must be "code". This server supports Authorization Code flow only.'
    );
  }

  // ── Validate client ───────────────────────────────────────
  const client = oauthClients.find((c) => c.clientId === client_id);
  if (!client) {
    return error(res, 401, 'INVALID_CLIENT', `No registered client with client_id: ${client_id}`);
  }

  // ── Validate redirect URI ─────────────────────────────────
  if (!redirect_uri || !client.redirectUris.includes(redirect_uri)) {
    return error(res, 400, 'INVALID_REDIRECT_URI',
      `redirect_uri '${redirect_uri}' is not registered for this client. ` +
      `Registered URIs: ${client.redirectUris.join(', ')}`
    );
  }

  // ── Validate scope ────────────────────────────────────────
  const requestedScopes = (scope || 'read:patients').split(' ');
  const invalidScopes   = requestedScopes.filter((s) => !client.scopes.includes(s));
  if (invalidScopes.length > 0) {
    return error(res, 400, 'INVALID_SCOPE',
      `Scope(s) not allowed for this client: ${invalidScopes.join(', ')}. ` +
      `Allowed: ${client.scopes.join(', ')}`
    );
  }

  // ── Issue authorization code ──────────────────────────────
  // In a real app the user would see a login/consent screen here.
  // For teaching purposes we auto-approve and return the code in the response.
  const code    = generateToken('hapi_code');
  const expiresAt = Date.now() + OAUTH_AUTH_CODE_TTL * 1000;

  authCodes.set(code, {
    userId:      'usr_001',          // auto-approve as admin for demo
    clientId:    client_id,
    scope:       requestedScopes.join(' '),
    redirectUri: redirect_uri,
    expiresAt,
    codeChallenge:       code_challenge       || null,
    codeChallengeMethod: code_challenge_method || null,
    used: false,
  });

  return res.status(200).json({
    success: true,
    message: 'Authorization code issued. In a real app the user would be redirected.',
    data: {
      code,
      state: state || null,
      redirect_uri,
      expiresIn: `${OAUTH_AUTH_CODE_TTL} seconds`,
      note: `Use this code in POST /api/oauth/token with grant_type=authorization_code`,
      simulatedRedirect: `${redirect_uri}?code=${code}${state ? `&state=${state}` : ''}`,
    },
  });
};

// ─────────────────────────────────────────────────────────────
//  POST /api/oauth/token
//  Handles four grant types:
//    1. authorization_code
//    2. client_credentials
//    3. password  (Resource Owner Password)
//    4. refresh_token
// ─────────────────────────────────────────────────────────────
const token = async (req, res) => {
  const { grant_type } = req.body;

  switch (grant_type) {

    // ── Grant 1: Authorization Code ────────────────────────
    case 'authorization_code': {
      const { code, redirect_uri, client_id, client_secret, code_verifier } = req.body;

      if (!code || !redirect_uri || !client_id || !client_secret) {
        return error(res, 400, 'MISSING_PARAMS',
          'Required: code, redirect_uri, client_id, client_secret'
        );
      }

      const client = validateClient(client_id, client_secret);
      if (!client) {
        return error(res, 401, 'INVALID_CLIENT', 'client_id or client_secret is incorrect.');
      }

      const codeRecord = authCodes.get(code);
      if (!codeRecord) {
        return error(res, 400, 'INVALID_GRANT', 'Authorization code not found or already used.');
      }
      if (codeRecord.used) {
        authCodes.delete(code);
        return error(res, 400, 'CODE_REUSE', 'Authorization code has already been used. Request a new one.');
      }
      if (Date.now() > codeRecord.expiresAt) {
        authCodes.delete(code);
        return error(res, 400, 'CODE_EXPIRED', `Authorization code expired after ${OAUTH_AUTH_CODE_TTL} seconds.`);
      }
      if (codeRecord.redirectUri !== redirect_uri) {
        return error(res, 400, 'REDIRECT_MISMATCH', 'redirect_uri does not match the one used during /authorize.');
      }
      if (codeRecord.clientId !== client_id) {
        return error(res, 400, 'CLIENT_MISMATCH', 'This code was issued to a different client_id.');
      }

      // PKCE verification
      if (codeRecord.codeChallenge) {
        if (!code_verifier) {
          return error(res, 400, 'PKCE_REQUIRED', 'This code requires a code_verifier (PKCE was used during /authorize).');
        }
        const expected = crypto
          .createHash('sha256')
          .update(code_verifier)
          .digest('base64url');
        if (expected !== codeRecord.codeChallenge) {
          return error(res, 400, 'PKCE_MISMATCH', 'code_verifier does not match code_challenge.');
        }
      }

      // Mark code used (one-time use)
      codeRecord.used = true;
      authCodes.set(code, codeRecord);

      return success(
        res,
        buildTokenResponse(codeRecord.userId, client_id, codeRecord.scope),
        'Access token issued via authorization_code grant.',
        200
      );
    }

    // ── Grant 2: Client Credentials ────────────────────────
    case 'client_credentials': {
      const { client_id, client_secret, scope } = req.body;

      if (!client_id || !client_secret) {
        return error(res, 400, 'MISSING_PARAMS', 'Required: client_id, client_secret');
      }

      const client = validateClient(client_id, client_secret);
      if (!client) {
        return error(res, 401, 'INVALID_CLIENT', 'client_id or client_secret is incorrect.');
      }
      if (!client.grantTypes.includes('client_credentials')) {
        return error(res, 400, 'UNAUTHORIZED_GRANT', 'This client is not allowed to use client_credentials grant.');
      }

      const requestedScope = scope || 'read:patients';
      const requestedScopes = requestedScope.split(' ');
      const invalid = requestedScopes.filter((s) => !client.scopes.includes(s));
      if (invalid.length > 0) {
        return error(res, 400, 'INVALID_SCOPE', `Scope(s) not permitted: ${invalid.join(', ')}`);
      }

      // Client credentials → token is not tied to a user
      const accessToken = generateToken('hapi_cc');
      oauthAccessTokens.set(accessToken, {
        userId:    null,
        clientId:  client_id,
        scope:     requestedScope,
        expiresAt: Date.now() + OAUTH_ACCESS_TOKEN_TTL * 1000,
        tokenType: 'Bearer',
      });

      return res.status(200).json({
        success: true,
        message: 'Access token issued via client_credentials grant.',
        data: {
          access_token: accessToken,
          token_type:   'Bearer',
          expires_in:   OAUTH_ACCESS_TOKEN_TTL,
          scope:        requestedScope,
          note: 'client_credentials tokens are not tied to a user. Use for machine-to-machine calls.',
        },
      });
    }

    // ── Grant 3: Resource Owner Password ───────────────────
    case 'password': {
      const { username, password, client_id, client_secret, scope } = req.body;

      if (!username || !password || !client_id || !client_secret) {
        return error(res, 400, 'MISSING_PARAMS', 'Required: username, password, client_id, client_secret');
      }

      const client = validateClient(client_id, client_secret);
      if (!client) {
        return error(res, 401, 'INVALID_CLIENT', 'client_id or client_secret is incorrect.');
      }
      if (!client.grantTypes.includes('password')) {
        return error(res, 400, 'UNAUTHORIZED_GRANT', 'This client is not allowed to use password grant.');
      }

      const user = users.find((u) => u.email === username);
      if (!user || password !== 'Admin@1234') {
        return error(res, 401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
      }

      const grantedScope = scope || `read:patients read:appointments`;
      return success(
        res,
        buildTokenResponse(user.id, client_id, grantedScope),
        'Access token issued via password grant.',
        200
      );
    }

    // ── Grant 4: Refresh Token ──────────────────────────────
    case 'refresh_token': {
      const { refresh_token, client_id, client_secret } = req.body;

      if (!refresh_token || !client_id || !client_secret) {
        return error(res, 400, 'MISSING_PARAMS', 'Required: refresh_token, client_id, client_secret');
      }

      const client = validateClient(client_id, client_secret);
      if (!client) {
        return error(res, 401, 'INVALID_CLIENT', 'client_id or client_secret is incorrect.');
      }

      const rtRecord = oauthRefreshTokens.get(refresh_token);
      if (!rtRecord) {
        return error(res, 400, 'INVALID_GRANT', 'Refresh token not found or has been revoked.');
      }
      if (rtRecord.clientId !== client_id) {
        return error(res, 400, 'CLIENT_MISMATCH', 'Refresh token was issued to a different client.');
      }

      // Rotate: revoke old, issue new pair
      oauthRefreshTokens.delete(refresh_token);

      return success(
        res,
        buildTokenResponse(rtRecord.userId, client_id, rtRecord.scope),
        'New access token issued via refresh_token grant. Old refresh token revoked.',
        200
      );
    }

    // ── Unknown grant type ─────────────────────────────────
    default:
      return error(res, 400, 'UNSUPPORTED_GRANT_TYPE',
        `grant_type '${grant_type}' is not supported. ` +
        `Supported: authorization_code, client_credentials, password, refresh_token`
      );
  }
};

// ─────────────────────────────────────────────────────────────
//  POST /api/oauth/revoke
//  Revoke an access or refresh token
// ─────────────────────────────────────────────────────────────
const revoke = (req, res) => {
  const { token: tok, token_type_hint, client_id, client_secret } = req.body;

  if (!tok) {
    return error(res, 400, 'MISSING_PARAMS', 'token is required.');
  }

  const client = validateClient(client_id, client_secret);
  if (!client) {
    return error(res, 401, 'INVALID_CLIENT', 'client_id or client_secret is incorrect.');
  }

  let revoked = false;
  if (oauthAccessTokens.has(tok)) {
    oauthAccessTokens.delete(tok);
    revoked = true;
  }
  if (oauthRefreshTokens.has(tok)) {
    oauthRefreshTokens.delete(tok);
    revoked = true;
  }

  // Per RFC 7009: always return 200 even if token wasn't found
  return res.status(200).json({
    success: true,
    message: revoked ? 'Token revoked successfully.' : 'Token not found (may already be expired or revoked).',
    revoked,
  });
};

// ─────────────────────────────────────────────────────────────
//  GET /api/oauth/introspect
//  Check if a token is active + see its metadata (RFC 7662)
// ─────────────────────────────────────────────────────────────
const introspect = (req, res) => {
  const { token: tok, client_id, client_secret } = req.body;

  if (!tok) return error(res, 400, 'MISSING_PARAMS', 'token is required.');

  const client = validateClient(client_id, client_secret);
  if (!client) return error(res, 401, 'INVALID_CLIENT', 'client_id or client_secret is incorrect.');

  const record = oauthAccessTokens.get(tok);
  if (!record || Date.now() > record.expiresAt) {
    return res.status(200).json({ active: false });
  }

  const user = record.userId ? users.find((u) => u.id === record.userId) : null;

  return res.status(200).json({
    active:     true,
    scope:      record.scope,
    client_id:  record.clientId,
    token_type: 'Bearer',
    exp:        Math.floor(record.expiresAt / 1000),
    iat:        Math.floor((record.expiresAt - OAUTH_ACCESS_TOKEN_TTL * 1000) / 1000),
    sub:        record.userId || 'service-account',
    username:   user ? user.email : null,
    role:       user ? user.role  : null,
  });
};

// ─────────────────────────────────────────────────────────────
//  GET /api/oauth/.well-known/oauth-authorization-server
//  OAuth 2.0 server metadata (RFC 8414) — useful in Postman
// ─────────────────────────────────────────────────────────────
const serverMetadata = (req, res) => {
  return res.status(200).json({
    issuer:                 BASE_URL,
    authorization_endpoint: `${BASE_URL}/api/oauth/authorize`,
    token_endpoint:         `${BASE_URL}/api/oauth/token`,
    revocation_endpoint:    `${BASE_URL}/api/oauth/revoke`,
    introspection_endpoint: `${BASE_URL}/api/oauth/introspect`,
    grant_types_supported:  ['authorization_code', 'client_credentials', 'password', 'refresh_token'],
    response_types_supported:   ['code'],
    token_endpoint_auth_methods_supported: ['client_secret_post'],
    scopes_supported: ['read:patients', 'write:patients', 'read:appointments', 'write:appointments', 'read:records', 'admin'],
    code_challenge_methods_supported: ['S256'],
  });
};

// ─────────────────────────────────────────────────────────────
//  GET /api/auth/apikeys
//  Show available API keys (teaching reference, admin only)
// ─────────────────────────────────────────────────────────────
const listApiKeys = (req, res) => {
  const { apiKeys } = require('../data/store');
  return success(res, apiKeys, 'Available API keys for Basic Auth testing.');
};

module.exports = {
  listClients, authorize, token, revoke, introspect, serverMetadata, listApiKeys,
};
