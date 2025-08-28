const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');

// Ensure .env is loaded if not already
try { require('dotenv').config(); } catch (_) {}

// MongoDB connection (singleton)
let mongoClient = null;
let dbInstance = null;

async function getDb() {
  if (dbInstance) return dbInstance;
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
  const dbName = process.env.DB_NAME || 'pinterest_scraper';
  if (!mongoClient) {
    mongoClient = new MongoClient(uri, { ignoreUndefined: true });
  }
  if (!mongoClient.topology || !mongoClient.topology.isConnected()) {
    await mongoClient.connect();
  }
  dbInstance = mongoClient.db(dbName);
  return dbInstance;
}

async function usersCollection() {
  const db = await getDb();
  const col = db.collection('users');
  await col.createIndex({ email: 1 }, { unique: true });
  return col;
}

// In-memory session store
const activeSessions = new Set();
const sessionTokenToEmail = new Map();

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

function getCurrentUserEmail(req) {
  const cookies = parseCookies(req);
  const token = cookies['auth'];
  if (!token) return null;
  return sessionTokenToEmail.get(token) || null;
}

function createSession(email) {
  const token = generateToken();
  activeSessions.add(token);
  sessionTokenToEmail.set(token, email);
  return token;
}

function destroySession(token) {
  if (!token) return;
  activeSessions.delete(token);
  sessionTokenToEmail.delete(token);
}

// User helpers
async function findUserByEmail(email) {
  const col = await usersCollection();
  return col.findOne({ email: String(email).toLowerCase() });
}

async function createUser(email, password) {
  const col = await usersCollection();
  const emailNorm = String(email).toLowerCase();
  const passwordHash = await bcrypt.hash(String(password), 10);
  const result = await col.insertOne({ email: emailNorm, passwordHash, createdAt: new Date(), updatedAt: new Date() });
  return { _id: result.insertedId, email: emailNorm };
}

async function verifyUserPassword(email, password) {
  const user = await findUserByEmail(email);
  if (!user) return null;
  const ok = await bcrypt.compare(String(password), user.passwordHash || '');
  return ok ? user : null;
}

async function updateUserCredentialsByEmail(currentEmail, newEmail, newPassword) {
  const col = await usersCollection();
  const filter = { email: String(currentEmail).toLowerCase() };
  const update = { $set: { updatedAt: new Date() } };
  if (newEmail) update.$set.email = String(newEmail).toLowerCase();
  if (newPassword) update.$set.passwordHash = await bcrypt.hash(String(newPassword), 10);
  const result = await col.updateOne(filter, update);
  if (!result.matchedCount) return null;
  const finalEmail = newEmail ? String(newEmail).toLowerCase() : String(currentEmail).toLowerCase();
  return col.findOne({ email: finalEmail });
}

// Optional: seed first user from .env if DB is empty
async function ensureSeedUserFromEnv() {
  const col = await usersCollection();
  const count = await col.estimatedDocumentCount();
  if (count > 0) return false;
  const email = process.env.LOGIN_EMAIL || process.env.EMAIL;
  const password = process.env.LOGIN_PASSWORD || process.env.PASSWORD;
  if (email && password) {
    try {
      await createUser(email, password);
      return true;
    } catch (_) {
      return false;
    }
  }
  return false;
}

module.exports = {
  // sessions
  activeSessions,
  generateToken,
  parseCookies,
  isAuthenticated,
  getCurrentUserEmail,
  createSession,
  destroySession,
  // db
  getDb,
  usersCollection,
  findUserByEmail,
  createUser,
  verifyUserPassword,
  updateUserCredentialsByEmail,
  ensureSeedUserFromEnv
};

