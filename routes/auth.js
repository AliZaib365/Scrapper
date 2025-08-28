const path = require('path');
const fs = require('fs');
const express = require('express');
const { activeSessions, generateToken, parseCookies, isAuthenticated, getCurrentUserEmail, createSession, destroySession } = require('../services/auth');
const { verifyUserPassword, updateUserCredentialsByEmail, ensureSeedUserFromEnv } = require('../services/auth');

const router = express.Router();

function requireAuth(req, res, next) {
  if (isAuthenticated(req)) return next();
  return res.redirect('/login');
}

router.get('/login', async (req, res) => {
  if (isAuthenticated(req)) return res.redirect('/');
  try { await ensureSeedUserFromEnv(); } catch (_) {}
  res.sendFile(path.join(process.cwd(), 'auth/login.html'));
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
  const user = await verifyUserPassword(email, password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const token = createSession(user.email);
  res.setHeader('Set-Cookie', `auth=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax`);
  return res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  const cookies = parseCookies(req);
  const token = cookies['auth'];
  if (token) destroySession(token);
  res.setHeader('Set-Cookie', 'auth=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
  res.json({ ok: true });
});

// Get current profile (email only)
router.get('/profile', requireAuth, (req, res) => {
  const email = getCurrentUserEmail(req) || '';
  res.json({ email });
});

// Update email/password in memory and persist to .env
// Verify current password before allowing updates
router.post('/profile/verify', requireAuth, async (req, res) => {
  const { currentPassword } = req.body || {};
  const email = getCurrentUserEmail(req);
  if (!email) return res.status(401).json({ error: 'Not authenticated' });
  if (!currentPassword) return res.status(400).json({ error: 'Current password is required' });
  const user = await verifyUserPassword(email, currentPassword);
  if (!user) return res.status(401).json({ error: 'Current password is incorrect' });
  return res.json({ ok: true });
});

router.post('/profile', requireAuth, async (req, res) => {
  const { email, password, currentPassword } = req.body || {};
  if (!email || !password || !currentPassword) {
    return res.status(400).json({ error: 'Email, new password, and current password are required' });
  }

  const currentEmail = getCurrentUserEmail(req);
  if (!currentEmail) return res.status(401).json({ error: 'Not authenticated' });

  // Validate current password
  const verified = await verifyUserPassword(currentEmail, currentPassword);
  if (!verified) return res.status(401).json({ error: 'Current password is incorrect' });

  // Basic email sanity check
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(email))) {
    return res.status(400).json({ error: 'Invalid email format' });
  }

  const updated = await updateUserCredentialsByEmail(currentEmail, email, password);
  if (!updated) return res.status(500).json({ error: 'Failed updating credentials' });

  // refresh session with new email
  const cookies = parseCookies(req);
  const oldToken = cookies['auth'];
  if (oldToken) {
    destroySession(oldToken);
  }
  const newToken = createSession(updated.email);
  res.setHeader('Set-Cookie', `auth=${encodeURIComponent(newToken)}; HttpOnly; Path=/; SameSite=Lax`);

  return res.json({ ok: true });
});

module.exports = { authRouter: router, requireAuth };
