const puppeteer = require('puppeteer');
const baseUrl = 'https://pindown.io/';

async function scrapeLinksFromUrl(url) {
    try {
        const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
        const page = await browser.newPage();

        await page.goto(baseUrl, { waitUntil: 'networkidle2' });
        await page.type('input.input-url', url);
        await page.click('button#send');
        await page.waitForSelector('div.container.download-box');

        const tableData = await page.evaluate(() => {
            const rows = document.querySelectorAll('table.table.is-fullwidth tbody tr');
            return Array.from(rows).map(row => ({
                type: row.querySelector('td.video-quality')?.innerText.trim(),
                downloadLink: row.querySelector('a.button.is-success')?.href
            })).filter(r => r.type && r.downloadLink);
        });

        await browser.close();
        return tableData;
    } catch (err) {
        console.error(`Scraping error: ${err.message}`);
        return [];
    }
}

module.exports = { scrapeLinksFromUrl };
