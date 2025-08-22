const express = require('express');
const { scrapeLinksFromUrl } = require('../services/scraper');
const { downloadWallpaper } = require('../services/downloader');

const router = express.Router();

router.post('/', async (req, res) => {
    const { name, urls } = req.body;

    if (!Array.isArray(urls) || urls.length === 0) {
        return res.status(400).json({ error: 'No URLs provided.' });
    }

    try {
        const startTime = Date.now();
        const allScrapedLinks = [];

        for (const url of urls) {
            if (url.includes('pinterest.com')) {
                console.log(`Scraping: ${url}`);
                const scrapedLinks = await scrapeLinksFromUrl(url);
                allScrapedLinks.push({ scraped_links: scrapedLinks });
            } else {
                return res.status(400).json({ error: `URL is not a Pinterest link: ${url}. Only Pinterest URLs are allowed.` });
            }
        }

        await downloadWallpaper(allScrapedLinks, name);

        const executionTime = ((Date.now() - startTime) / 1000).toFixed(2);
        res.json({
            message: 'Scraping & download completed.',
            executionTime: `${executionTime} seconds`,
            allScrapedLinks
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Processing failed.' });
    }
});

module.exports = router;
