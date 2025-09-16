// services/audio.js
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;

ffmpeg.setFfmpegPath(ffmpegPath);

async function compressMp3(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .audioBitrate('96k')
      .audioChannels(2)
      .on('error', reject)
      .on('end', resolve)
      .save(outputPath);
  });
}

module.exports = { compressMp3 };
