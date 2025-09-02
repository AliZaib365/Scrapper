const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
const ffmpeg = require('fluent-ffmpeg');
ffmpeg.setFfmpegPath(ffmpegPath);

function ffprobeAsync(filePath) {
    return new Promise((resolve) => {
        ffmpeg.ffprobe(filePath, (err, data) => {
            if (err) return resolve({ ok: false, error: err });
            const hasVideoStream = Array.isArray(data?.streams) && data.streams.some(s => s.codec_type === 'video');
            resolve({ ok: hasVideoStream, data });
        });
    });
}

async function isValidVideo(inputPath) {
    try {
        const stat = require('fs').statSync(inputPath);
        if (!stat || stat.size < 32 * 1024) return false; // likely HTML or error page
    } catch (_) {
        return false;
    }
    const probe = await ffprobeAsync(inputPath);
    return probe.ok;
}

function encodeWithSafeFlags(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .inputOptions([
                '-err_detect', 'ignore_err',
                '-fflags', '+genpts+discardcorrupt',
                '-analyzeduration', '200M',
                '-probesize', '200M'
            ])
            .duration(29.5)
            .videoCodec('libx264')
            .noAudio()
            .outputOptions([
                '-preset veryfast',
                '-b:v 2000k',
                '-maxrate 2200k',
                '-bufsize 4000k',
                '-movflags +faststart',
                '-avoid_negative_ts make_zero'
            ])
            .on('start', (cmd) => { console.log('FFmpeg command:', cmd); })
            .on('end', () => resolve(outputPath))
            .on('error', (err) => reject(err))
            .save(outputPath);
    });
}

function remuxNoAudio(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .inputOptions([
                '-err_detect', 'ignore_err',
                '-fflags', '+genpts+discardcorrupt',
                '-analyzeduration', '200M',
                '-probesize', '200M'
            ])
            .videoCodec('copy')
            .noAudio()
            .outputOptions([
                '-movflags +faststart',
                '-avoid_negative_ts make_zero'
            ])
            .on('start', (cmd) => { console.log('FFmpeg remux command:', cmd); })
            .on('end', () => resolve(outputPath))
            .on('error', (err) => reject(err))
            .save(outputPath);
    });
}

async function processVideo(inputPath, outputPath) {
    const valid = await isValidVideo(inputPath);
    if (!valid) {
        throw new Error('Downloaded file is not a valid video (ffprobe failed or too small)');
    }
    try {
        return await encodeWithSafeFlags(inputPath, outputPath);
    } catch (e1) {
        console.warn('Encode failed, attempting remux fallback:', e1?.message || e1);
        return await remuxNoAudio(inputPath, outputPath);
    }
}

module.exports = { processVideo, isValidVideo };
