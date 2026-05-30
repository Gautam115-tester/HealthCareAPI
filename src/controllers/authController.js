const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { users, refreshTokens } = require('../data/store');
const { JWT_SECRET, JWT_EXPIRES_IN, JWT_REFRESH_SECRET, JWT_REFRESH_EXPIRES_IN } = require('../utils/config');
const { success, error } = require('../utils/response');

// ── POST /api/auth/login ──────────────────────────────────────
const login = async (req, res) => {
  const { email, password } = req.body;

  const user = users.find((u) => u.email === email);
  if (!user) {
    return error(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  // Demo shortcut: accept plain-text "Admin@1234" OR bcrypt match
  const plainMatch = password === 'Admin@1234';
  const hashMatch = await bcrypt.compare(password, user.password);

  if (!plainMatch && !hashMatch) {
    return error(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const payload = { id: user.id, name: user.name, email: user.email, role: user.role };

  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  const refreshToken = jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });

  refreshTokens.add(refreshToken);

  return success(res, {
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: JWT_EXPIRES_IN,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
    },
  }, 'Login successful.');
};

// ── POST /api/auth/refresh ────────────────────────────────────
const refreshToken = (req, res) => {
  const { refreshToken: token } = req.body;

  if (!token) {
    return error(res, 400, 'MISSING_REFRESH_TOKEN', 'refreshToken field is required.');
  }
  if (!refreshTokens.has(token)) {
    return error(res, 401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or has been revoked.');
  }

  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET);
    const payload = { id: decoded.id, name: decoded.name, email: decoded.email, role: decoded.role };
    const newAccessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    return success(res, {
      accessToken: newAccessToken,
      tokenType: 'Bearer',
      expiresIn: JWT_EXPIRES_IN,
    }, 'Access token refreshed.');
  } catch {
    return error(res, 401, 'INVALID_REFRESH_TOKEN', 'Refresh token has expired. Please log in again.');
  }
};

// ── POST /api/auth/logout ─────────────────────────────────────
const logout = (req, res) => {
  const { refreshToken: token } = req.body;
  if (token) refreshTokens.delete(token);
  return success(res, null, 'Logged out successfully.');
};

// ── GET /api/auth/profile ─────────────────────────────────────
const profile = (req, res) => {
  const user = users.find((u) => u.id === req.user.id);
  if (!user) return error(res, 404, 'USER_NOT_FOUND', 'User not found.');

  const { password: _, ...safeUser } = user;
  return success(res, safeUser, 'Profile fetched successfully.');
};

// ── GET /api/auth/users  (admin only) ─────────────────────────
const listUsers = (req, res) => {
  const safeUsers = users.map(({ password: _, ...u }) => u);
  return success(res, safeUsers, 'Users fetched successfully.');
};

module.exports = { login, refreshToken, logout, profile, listUsers };
