const express = require('express');
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');
const axios = require('axios');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use('/assets', express.static(path.join(__dirname, 'assets')));

const baseUrl = 'https://pindown.io/';

app.get('/', (req, res) => {

    res.sendFile(path.join(__dirname, 'index.html'));

})




// Function to scrape links from a single URL
const scrapeLinksFromUrl = async (url) => {
    try {
        const browser = await puppeteer.launch({
            headless: 'new',
            args: ["--no-sandbox"],
        });
        const page = await browser.newPage();

        await page.goto(baseUrl, { waitUntil: 'networkidle2' });

        await page.waitForSelector('input.input-url');
        await page.type('input.input-url', url);

        await page.click('button#send');

        await page.waitForSelector('div.container.download-box');

        const tableData = await page.evaluate(() => {
            const rows = document.querySelectorAll('table.table.is-fullwidth tbody tr');
            const results = [];
            rows.forEach(row => {
                const type = row.querySelector('td.video-quality')?.innerText.trim();
                const downloadLink = row.querySelector('a.button.is-success')?.href;
                if (type && downloadLink) {
                    results.push({ type, downloadLink });
                }
            });
            return results;
        });

        await browser.close();
        return tableData;
    } catch (error) {
        console.error(`Error scraping ${url}:`, error.message);
        return [];
    }
};


app.post('/scrape', async (req, res) => {

    const { name, urls } = req.body;

    const jsonData = urls.map(link => ({
        link,
        title: name
    }));

    try {
        const startTime = Date.now();

        if (!Array.isArray(jsonData) || jsonData.length === 0) {
            return res.status(400).json({ error: 'No URLs found in the input.' });
        }

        console.log(`Starting to scrape ${jsonData.length} Pinterest URLs...`);

        const allScrapedLinks = [];
        for (const item of jsonData) {
            const { link, title } = item;
            if (link.includes('pinterest.com/pin')) {
                console.log(`Scraping: ${link}`);
                const scrapedLinks = await scrapeLinksFromUrl(link);
                allScrapedLinks.push({ scraped_links: scrapedLinks });


            } else {
                console.log(`Skipping non-Pinterest URL: ${link}`);
            }
        }

        const endTime = Date.now();
        const executionTime = ((endTime - startTime) / 1000).toFixed(2);
        console.log(allScrapedLinks);

        res.json({ allScrapedLinks });
    } catch (error) {
        console.error('Error during processing:', error.message);
        res.status(500).json({ error: 'Error during scraping.' });
    }



})









app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});