// services/scrapeVoicy.js
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { sleep, downloadWithRetries } = require('./voicyDownload');
const { compressMp3 } = require('./audio');

const BASE_DIR = path.join(__dirname, '..', 'assets/VoicySound');
if (!fs.existsSync(BASE_DIR)) fs.mkdirSync(BASE_DIR, { recursive: true });

function safeName(name) {
    if (!name) return 'untitled';
    let clean = name.replace(/[^a-zA-Z0-9-_]/g, '_').replace(/^[_\.]+|[_\.]+$/g, '');
    return clean || 'untitled';
}

async function scrapeVoicy(prompt, session, limit = 5) {
    const emit = msg => session.emit('progress', msg);

    const slug = prompt.trim().toLowerCase().replace(/\s+/g, '-');
    const targetUrl = `https://www.voicy.network/search/${slug}-sound-effects`;
    const downloadDir = path.join(BASE_DIR, safeName(prompt));
    fs.mkdirSync(downloadDir, { recursive: true });
    emit({ type: 'status', message: 'Launching browser…' });

    const browser = await puppeteer.launch({
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--autoplay-policy=no-user-gesture-required'
        ],
        defaultViewport: { width: 1280, height: 2000 }
    });
    const page = await browser.newPage();

    // rotate UA
    const userAgents = [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 13_4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Linux; Android 13; Pixel 7 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36'
    ];
    const ua = userAgents[Math.floor(Math.random() * userAgents.length)];
    await page.setUserAgent(ua);
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });

    let lastMp3 = '';
    page.on('response', res => { if (res.url().endsWith('.mp3')) lastMp3 = res.url(); });
    await page.goto(targetUrl, { waitUntil: 'networkidle2' });

    async function autoScroll() {
        await page.evaluate(async () => {
            await new Promise(resolve => {
                let total = 0;
                const distance = 800;
                const timer = setInterval(() => {
                    window.scrollBy(0, distance);
                    total += distance;
                    if (total > document.body.scrollHeight) {
                        clearInterval(timer); resolve();
                    }
                }, 300);
            });
        });
    }

    // scroll until stable
    let prev = 0, stable = 0;
    while (true) {
        await autoScroll(); await sleep(800);
        const cnt = await page.$$eval('app-sound-clip', els => els.length);
        emit({ type: 'status', message: `Found ${cnt} clips…` });
        if (cnt === prev) { stable++; if (stable >= 3) break; } else stable = 0;
        prev = cnt;
        if (cnt >= 100) break;
    }

    if (limit > 0 && prev > limit) prev = limit;
    emit({ type: 'status', message: `Processing ${prev} clips…` });

    // process clips
    const clips = await page.$$('app-sound-clip');
    const toProcess = Math.min(clips.length, limit);

    emit({ type: 'status', message: `Processing ${toProcess} clips…` });
    for (let i = 0; i < toProcess; i++) {
        const clip = clips[i];
        const { title, image } = await clip.evaluate(el => {
            const titleEl = el.querySelector('a.font-medium.text-md') || el.querySelector('a.max-h-10');
            const imgEl = el.querySelector('img.rounded-2xl') || el.querySelector('img');
            return { title: titleEl ? titleEl.textContent.trim() : '', image: imgEl ? imgEl.src : '' };
        });
        const safe = safeName(title);
        const folder = path.join(downloadDir, safe);
        fs.mkdirSync(folder, { recursive: true });
        if (image) {
            const imgPath = path.join(folder, 'thumbnail.webp');
            if (!fs.existsSync(imgPath)) {
                try { await downloadWithRetries(image, imgPath); } catch (e) { }
            }
        }
        lastMp3 = '';
        const btn = await clip.$('app-clip-audio-player button');
        if (btn) { try { await btn.click({ delay: 50 }); } catch (e) { } }
        let waited = 0; while (!lastMp3 && waited < 8000) { await sleep(500); waited += 500; }
        const mp3Url = lastMp3;
        if (mp3Url) {
            const tmp = path.join(folder, '_tmp.mp3');
            const final = path.join(folder, 'sound.mp3');
            if (!fs.existsSync(final)) {
                await downloadWithRetries(mp3Url, tmp);
                const compressed = path.join(folder, '_compressed.mp3');
                await compressMp3(tmp, compressed);
                fs.renameSync(compressed, final); fs.unlinkSync(tmp);
            }
        }
        emit({ type: 'download', current: i + 1, total: toProcess, title });
    }
    await browser.close();
    emit({ type: 'done', zip: `voicyscrape/voicydownload?folder=${encodeURIComponent(downloadDir)}` });
}

module.exports = { scrapeVoicy };
