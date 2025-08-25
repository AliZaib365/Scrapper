const path = require('path');
const express = require('express');
const { activeSessions, generateToken, parseCookies, isAuthenticated, getEnvCredentials } = require('../services/auth');

const router = express.Router();

function requireAuth(req, res, next) {
  if (isAuthenticated(req)) return next();
  return res.redirect('/login');
}

router.get('/login', (req, res) => {
  if (isAuthenticated(req)) return res.redirect('/');
  res.sendFile(path.join(process.cwd(), 'auth/login.html'));
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const { email: ENV_EMAIL, password: ENV_PASSWORD } = getEnvCredentials();
  if (!ENV_EMAIL || !ENV_PASSWORD) return res.status(500).json({ error: 'Server login configuration missing' });
  if (email === ENV_EMAIL && password === ENV_PASSWORD) {
    const token = generateToken();
    activeSessions.add(token);
    res.setHeader('Set-Cookie', `auth=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax`);
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: 'Invalid credentials' });
});

router.post('/logout', (req, res) => {
  const cookies = parseCookies(req);
  const token = cookies['auth'];
  if (token) activeSessions.delete(token);
  res.setHeader('Set-Cookie', 'auth=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
  res.json({ ok: true });
});

module.exports = { authRouter: router, requireAuth };
