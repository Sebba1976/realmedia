'use strict';

// Bound thumbnail work and cache results outside the source files, using file identity and requested time.

const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFile} = require('node:child_process');
const imageExtensions = new Set(['jpg','jpeg','png','webp','gif','bmp','tif','tiff','avif','heic','heif','ico']);
const videoExtensions = new Set(['mp4','mkv','mov','avi','webm','m4v','wmv','mpeg','mpg','ts']);
const pending = new Map();
let queue = Promise.resolve();

function safeSeconds(value) {
  const seconds = Number(value ?? 10);
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 604800) throw new Error('Frame time must be between 0 and 604800 seconds.');
  return Math.round(seconds * 100) / 100;
}

async function createPreview(filename, cacheDirectory, nativeImage, requestedTime = 10) {
  const seconds = safeSeconds(requestedTime);
  const stat = await fs.stat(filename);
  const ext = path.extname(filename).slice(1).toLowerCase();
  if (!imageExtensions.has(ext) && !videoExtensions.has(ext)) throw new Error('This file type has no image/video preview.');
  const key = createHash('sha256').update(JSON.stringify([filename, stat.size, stat.mtimeMs, seconds])).digest('hex');
  const cached = path.join(cacheDirectory, key + '.jpg');
  try {
    const data = await fs.readFile(cached);
    const actual = JSON.parse(await fs.readFile(cached + '.json', 'utf8'));
    return {artwork: 'data:image/jpeg;base64,' + data.toString('base64'), seconds: safeSeconds(actual.seconds)};
  } catch {}
  if (pending.has(key)) return pending.get(key);
  const work = queue.catch(() => {}).then(async () => {
    await fs.mkdir(cacheDirectory, {recursive: true});
    let data;
    if (imageExtensions.has(ext)) {
      try {
        const image = await nativeImage.createThumbnailFromPath(filename, {width: 640, height: 480});
        if (!image.isEmpty()) data = image.toJPEG(82);
      } catch {}
    }
    if (!data) {
      // FFmpeg seeks before decoding, reads local files only, emits one scaled JPEG and has a hard deadline.

      let ffmpeg = require('ffmpeg-static');
      ffmpeg = ffmpeg.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
      const extract = time => new Promise((resolve, reject) => {
        execFile(ffmpeg, ['-hide_banner','-loglevel','error','-nostdin','-protocol_whitelist','file,pipe',
          ...(videoExtensions.has(ext) ? ['-ss', String(time)] : []), '-i', filename,
          '-frames:v','1','-vf',"scale=640:480:force_original_aspect_ratio=decrease",'-f','image2pipe','-vcodec','mjpeg','pipe:1'],
        {windowsHide: true, timeout: 20000, maxBuffer: 3 * 1024 * 1024, encoding: 'buffer'}, (error, stdout) => {
          if (error || !stdout?.length) reject(new Error('Cannot decode a frame at this time. Try an earlier timestamp or choose an image.'));
          else resolve(stdout);
        });
      });
      try { data = await extract(seconds); } catch (error) {
        if (seconds !== 10) throw error;
        data = await extract(0);
        await fs.writeFile(cached, data);
        await fs.writeFile(cached + '.json', JSON.stringify({seconds: 0}));
        return {artwork: 'data:image/jpeg;base64,' + data.toString('base64'), seconds: 0};
      }
    }
    await fs.writeFile(cached, data);
    await fs.writeFile(cached + '.json', JSON.stringify({seconds}));
    return {artwork: 'data:image/jpeg;base64,' + data.toString('base64'), seconds};
  });
  queue = work;
  pending.set(key, work);
  try { return await work; } finally { pending.delete(key); }
}

module.exports = {createPreview, safeSeconds, imageExtensions, videoExtensions};
