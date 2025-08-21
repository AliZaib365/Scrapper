const express = require('express');
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');
const axios = require('axios');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use('/assets', express.static(path.join(__dirname, 'assets')));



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

    const formattedUrls = urls.map(link => ({
        link,
        title: name
    }));

    res.json({ Urls: formattedUrls });



})









app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});