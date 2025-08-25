const crypto = require('crypto');

// Ensure .env is loaded if not already
try { require('dotenv').config(); } catch (_) {}

// In-memory session store
const activeSessions = new Set();

function generateToken() {
  return crypto.randomBytes(24).toString('hex');
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  return header.split(';').reduce((acc, pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      acc[k] = decodeURIComponent(v);
    }
    return acc;
  }, {});
}

function isAuthenticated(req) {
  const cookies = parseCookies(req);
  const token = cookies['auth'];
  return token && activeSessions.has(token);
}

function getEnvCredentials() {
  return {
    email: process.env.LOGIN_EMAIL || process.env.EMAIL || '',
    password: process.env.LOGIN_PASSWORD || process.env.PASSWORD || ''
  };
}

module.exports = {
  activeSessions,
  generateToken,
  parseCookies,
  isAuthenticated,
  getEnvCredentials
};
