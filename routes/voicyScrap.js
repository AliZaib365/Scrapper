// routes/scrape.js
const express = require('express');
const archiver = require('archiver');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { scrapeVoicy } = require('../services/voincyScraper');

const router = express.Router();
const sessions = new Map();

// SSE progress endpoint
router.get('/voicyprogress/:id', (req, res) => {
  const id = req.params.id;
  const session = sessions.get(id);
  if (!session) return res.status(404).end();
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
  const send = msg => res.write(`data: ${JSON.stringify(msg)}\n\n`);
  const listener = p => send(p);
  session.on('progress', listener);
  req.on('close', () => session.off('progress', listener));
});

// start scrape
router.post('/', (req, res) => {
  const prompt = req.body.prompt;
  const limit = parseInt(req.body.limit) || 5;

  if (!prompt) return res.status(400).json({ error: 'prompt required' });
  const id = Date.now().toString();
  const emitter = new EventEmitter();
  sessions.set(id, emitter);
  scrapeVoicy(prompt, emitter, limit).catch(e => console.error(e));
  res.json({ id });
});

// download zip
router.get('/voicydownload', (req, res) => {
  const folder = req.query.folder;
  console.log(folder);
  
  if (!folder || !fs.existsSync(folder)) return res.status(404).send('Folder not found');
  res.attachment(path.basename(folder) + '.zip');
  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.pipe(res);
  archive.directory(folder, false);
  archive.finalize();
});

module.exports = { router };
