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

function getVideoDurationSeconds(ffprobeData) {
    const stream = ffprobeData.streams.find(s => s.codec_type === 'video');
    return stream ? parseFloat(stream.duration || ffprobeData.format.duration) : 0;
}
async function computeTrimOptions(inputPath) {
    const probe = await ffprobeAsync(inputPath);
    if (!probe.ok) throw new Error('Invalid video');
    const duration = getVideoDurationSeconds(probe.data);

    let startAt = 0;
    let takeFor = duration;

    if (duration > 15) {
        // “remaining after 15” = duration - 15
        const remaining = duration - 15;
        if (remaining > 5) {
            startAt = 5; // skip 5s from start
        }
        takeFor = 15;
    }

    return { startAt, takeFor, duration };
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

function encodeWithSafeFlags(inputPath, outputPath, startAt = 0, takeFor = 15) {
    return new Promise((resolve, reject) => {
        const cmd = ffmpeg(inputPath)
            .inputOptions([
                '-err_detect', 'ignore_err',
                '-fflags', '+genpts+discardcorrupt',
                '-analyzeduration', '200M',
                '-probesize', '200M'
            ])
            .videoCodec('libx264')
            .noAudio()
            .outputOptions([
                '-preset veryfast',
                '-b:v 2000k',
                '-maxrate 2200k',
                '-bufsize 4000k',
                '-movflags +faststart',
                '-avoid_negative_ts make_zero'
            ]);

        if (startAt > 0) cmd.seekInput(startAt);
        cmd.duration(takeFor);

        cmd.on('start', c => console.log('FFmpeg command:', c))
            .on('end', () => resolve(outputPath))
            .on('error', err => reject(err))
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
  if (!valid) throw new Error('Invalid video');

  const { startAt, takeFor } = await computeTrimOptions(inputPath);

  try {
    return await encodeWithSafeFlags(inputPath, outputPath, startAt, takeFor);
  } catch (e1) {
    console.warn('Encode failed, attempting remux fallback:', e1?.message || e1);
    return await remuxNoAudio(inputPath, outputPath);
  }
}


module.exports = { processVideo, isValidVideo };
