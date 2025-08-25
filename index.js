const express = require('express');
const path = require('path');
const fs = require('fs');

const { router: scrapeRouter } = require('./routes/scrape');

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

// Routes
app.use('/scrape', scrapeRouter);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
