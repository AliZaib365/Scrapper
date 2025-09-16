// services/downloads.js
const fs = require('fs');
const http = require('http');
const https = require('https');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function getClient(url) { return url.startsWith('http:') ? http : https; }

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const client = getClient(url);
    const req = client.get(url, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        return download(res.headers.location, dest).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) { file.close(); return reject(new Error(`HTTP ${res.statusCode}`)); }
      res.pipe(file);
      file.on('finish', () => { file.close(resolve); });
    }).on('error', err => {
      try { file.close(); fs.unlinkSync(dest); } catch (e) { }
      reject(err);
    });
    req.setTimeout(30000, () => {
      req.abort();
      try { file.close(); fs.unlinkSync(dest); } catch (e) { }
      reject(new Error('Timeout'));
    });
  });
}

async function downloadWithRetries(url, dest, max = 3) {
  for (let i = 1; i <= max; i++) {
    try { return await download(url, dest); } catch (e) {
      if (i === max) throw e;
      await sleep(1000 * i);
    }
  }
}

module.exports = { sleep, downloadWithRetries };
