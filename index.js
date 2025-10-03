const express = require('express');
const path = require('path');
const fs = require('fs');

require('dotenv').config();

const { router: VoicyScrapeRouter } = require('./routes/voicyScrap');
const { router: Ringsignaler } = require('./routes/ringsignaler');


const { router: scrapeRouter } = require('./routes/scrape');
const { authRouter, requireAuth } = require('./routes/auth');
const { ensureSeedUserFromEnv, getDb } = require('./services/auth');

const app = express();
const PORT = 3000;

// Ensure output dirs exist
const outputDirs = [
    './assets/wallpaper/LiveWallpapers',
    './assets/wallpaper/StaticWallpapers'
];
outputDirs.forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Middlewares
app.use(express.json());
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// Auth routes
app.use('/', authRouter);

// Protected routes
app.use('/scrape', requireAuth, scrapeRouter);
app.use('/voicyscrape', requireAuth, VoicyScrapeRouter);
app.use('/ringsignaler', Ringsignaler);

app.get('/pisterest-scraper', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'Pinterest/index.html'));
});

app.get('/voicy-sounds-page', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'voicySound/index.html'));
});

app.get('/', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});


app.listen(PORT,  async () => {
    try {
        await getDb();
        await ensureSeedUserFromEnv();
    } catch (_) {}
    console.log(`Server running at http://localhost:${PORT}`);
});
