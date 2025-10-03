// services/scrapeRingsignaler.js
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { sleep, downloadWithRetries } = require('./voicyDownload');
const { createCanvas } = require('canvas');
const sharp = require('sharp');

// Base URL of the site
const BASE_URL = "https://en.ringsignaler.net";

// Where to store files
const BASE_DIR = path.join(__dirname, '..', 'assets/Ringsignaler');
if (!fs.existsSync(BASE_DIR)) fs.mkdirSync(BASE_DIR, { recursive: true });

// List of all categories you want to scrape
const routeArray = [
    '/notification-ringtones',
    '/alarm-ringtones',
    '/new-ringtones',
    '/best-ringtones',
    '/marimba-ringtones',
    '/movie-ringtones',
    '/music-ringtones',
    '/animal-ringtones',
    '/funny-ringtones'
];

function safeName(name) {
    if (!name) return 'untitled';
    let clean = name.replace(/[^a-zA-Z0-9-_]/g, '_').replace(/^[_\.]+|[_\.]+$/g, '');
    return clean || 'untitled';
}

// Create random gradient thumbnail (PNG)
async function makeGradientImage(filePath) {
    const canvas = createCanvas(300, 300);
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 300, 300);
    gradient.addColorStop(0, `hsl(${Math.random() * 360}, 70%, 50%)`);
    gradient.addColorStop(1, `hsl(${Math.random() * 360}, 70%, 50%)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 300, 300);

    fs.writeFileSync(filePath, canvas.toBuffer('image/png')); // ✅ fixed (was webp)
}

async function scrapeCategory(page, category) {
    const categoryUrl = `${BASE_URL}${category}`;
    const categoryDir = path.join(BASE_DIR, safeName(category.replace('/', '')));
    fs.mkdirSync(categoryDir, { recursive: true });

    await page.goto(categoryUrl, { waitUntil: "domcontentloaded" });

    // pagination
    const totalPages = await page.$$eval(".pagination a", els =>
        els.map(e => e.textContent.trim()).filter(n => /^\d+$/.test(n)).map(Number)
    );
    const maxPage = totalPages.length ? Math.max(...totalPages) : 1;

    for (let p = 1; p <= maxPage; p++) {
        const url = p === 1 ? categoryUrl : `${categoryUrl}?page=${p}`;
        console.log(`Scraping ${category} page ${p}/${maxPage}: ${url}`);
        await page.goto(url, { waitUntil: "domcontentloaded" });

        const clips = await page.$$eval(".list-card", els =>
            els.map(el => {
                const name = el.querySelector('meta[itemprop="name"]')?.content?.trim() || "untitled";
                const mp3 = el.querySelector('meta[itemprop="url"]')?.content?.trim() || "";
                return { name, mp3 };
            })
        );

        console.log(`➡️ Found ${clips.length} clips on page ${p}`);

        for (let clip of clips) {
            if (!clip.mp3) continue;
            const safe = safeName(clip.name);
            const folder = path.join(categoryDir, safe);
            fs.mkdirSync(folder, { recursive: true });

            const mp3Url = clip.mp3.startsWith("http") ? clip.mp3 : BASE_URL + clip.mp3;
            const mp3Path = path.join(folder, "sound.mp3");
            const imgPath = path.join(folder, "thumbnail.png");

            if (!fs.existsSync(mp3Path)) {
                try {
                    console.log(`⬇️ Downloading: ${clip.name} -> ${mp3Url}`);
                    await downloadWithRetries(mp3Url, mp3Path);
                } catch (e) {
                    console.error(`❌ Failed to download ${mp3Url}`, e.message);
                }
            }

            if (!fs.existsSync(imgPath)) {
                await makeGradientImage(imgPath);
            }
        }
    }
}



async function scrapeRingsignaler() {
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();

    for (const category of routeArray) {
        try {
            await scrapeCategory(page, category);
        } catch (e) {
            console.error(`⚠️ Error scraping ${category}:`, e.message);
        }
    }

    await browser.close();
    console.log("✅ Scraping completed for all categories");
}

async function pngToWebp(deletePng = false) {
    console.log("🔄 Converting PNG thumbnails to WebP...");

    function walkDir(dir, callback) {
        fs.readdirSync(dir).forEach(f => {
            const fullPath = path.join(dir, f);
            if (fs.statSync(fullPath).isDirectory()) {
                walkDir(fullPath, callback);
            } else {
                callback(fullPath);
            }
        });
    }

    walkDir(BASE_DIR, async (file) => {
        if (file.endsWith(".png")) {
            const webpPath = file.replace(/\.png$/, ".webp");
            try {
                await sharp(file)
                    .webp({ quality: 90 })
                    .toFile(webpPath);
                console.log(`✅ Converted: ${file} -> ${webpPath}`);
                if (deletePng) {
                    fs.unlinkSync(file); // delete old png
                }
            } catch (err) {
                console.error(`❌ Failed to convert ${file}`, err);
            }
        }
    });

    console.log("🎉 Conversion finished!");
}
module.exports = { scrapeRingsignaler, pngToWebp };
