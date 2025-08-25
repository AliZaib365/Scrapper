const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { muteMp4 } = require('./video');

const outputDirLive = './assets/wallpaper/LiveWallpapers';
const outputDirStatic = './assets/wallpaper/StaticWallpapers';

async function downloadFile(url, outputPath) {
    const response = await axios({ url, method: 'GET', responseType: 'stream' });
    return new Promise((resolve, reject) => {
        const writer = fs.createWriteStream(outputPath);
        response.data.pipe(writer);
        writer.on('finish', resolve);
        writer.on('error', reject);
    });
}

async function downloadWallpaper(allScrapedLinks, title, progressCallback) {
    let count = 0;
    const safeTitle = title.replace(/\s+/g, '_');
    let totalFiles = 0;
    let downloadedFiles = 0;

    // Calculate total files to download
    for (const item of allScrapedLinks) {
        if (!item.scraped_links) continue;
        const hdLink = item.scraped_links.find(l => l.type.includes('1080p'));
        const coverLink = item.scraped_links.find(l => l.type.includes('Cover'));
        if (hdLink) totalFiles++;
        if (coverLink) totalFiles++;
    }

    for (const item of allScrapedLinks) {
        if (!item.scraped_links) continue;

        const hdLink = item.scraped_links.find(l => l.type.includes('1080p'));
        const coverLink = item.scraped_links.find(l => l.type.includes('Cover'));

        if (hdLink) {
            const finalFile = path.join(outputDirLive, `${++count}_${safeTitle}_${Date.now()}.mp4`);
            const tempFile = finalFile.replace('.mp4', '_temp.mp4');

            console.log(`Downloading HD video: ${hdLink.downloadLink}`);
            await downloadFile(hdLink.downloadLink, tempFile);

            console.log(`Muting: ${tempFile} -> ${finalFile}`);
            await muteMp4(tempFile, finalFile);

            if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
            
            downloadedFiles++;
            if (progressCallback) progressCallback(downloadedFiles);
        }

        if (coverLink) {
            const fileName = `${++count}_${safeTitle}_${Date.now()}.jpg`;
            console.log(`Downloading Cover image: ${coverLink.downloadLink}`);
            await downloadFile(coverLink.downloadLink, path.join(outputDirStatic, fileName));
            
            downloadedFiles++;
            if (progressCallback) progressCallback(downloadedFiles);
        }
    }
}


module.exports = { downloadWallpaper };
