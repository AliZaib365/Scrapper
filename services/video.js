const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
const ffmpeg = require('fluent-ffmpeg');
ffmpeg.setFfmpegPath(ffmpegPath);

function processVideo(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            // Trim to 30 seconds max
            .duration(29.5)

            // Encode video with H.264
            .videoCodec('libx264')

            // Remove audio
            .noAudio()

            // Target ~8MB per 30s clip
            .outputOptions([
                '-preset veryfast',
                '-b:v 2000k',
                '-maxrate 2200k',
                '-bufsize 4000k',
                '-movflags +faststart'
            ])

            .on('start', (cmd) => {
                console.log('FFmpeg command:', cmd);
            })
            .on('end', () => {
                console.log('Processing finished successfully');
                resolve(outputPath);
            })
            .on('error', (err) => {
                console.error('Error processing video:', err);
                reject(err);
            })
            .save(outputPath);
    });
}

module.exports = { processVideo };
