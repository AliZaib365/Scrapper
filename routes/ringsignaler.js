const express = require('express');
const { scrapeRingsignaler, pngToWebp } = require('../services/ringsignalerDownloader');

const router = express.Router();

router.get('/scrap', async (req, res) => {
    try {
        await scrapeRingsignaler();
        res.json({ ok: 'Completed' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.get('/png_to_webp', async (req, res) => {
    try {
        await pngToWebp(true); // true = delete png after converting
        res.json({ ok: "All PNG thumbnails converted to WebP" });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});


module.exports = { router };
