import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const JOBS_ROOT = path.join(os.tmpdir(), 'frontlinie_mp4_jobs');

fs.mkdirSync(JOBS_ROOT, { recursive: true });

interface JobMeta {
  id: string;
  dir: string;
  fps: number;
  width: number;
  height: number;
  createdAt: number;
  frameCount: number;
  outputPath?: string;
}

const jobs = new Map<string, JobMeta>();

function cleanupJob(jobId: string): void {
  const job = jobs.get(jobId);
  if (job) {
    jobs.delete(jobId);
    fs.rm(job.dir, { recursive: true, force: true }, () => {});
  } else {
    const safeId = jobId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (safeId) {
      fs.rm(path.join(JOBS_ROOT, safeId), { recursive: true, force: true }, () => {});
    }
  }
}

// Periodically purge abandoned jobs older than 30 minutes
setInterval(() => {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [id, job] of jobs.entries()) {
    if (job.createdAt < cutoff) {
      cleanupJob(id);
    }
  }
}, 5 * 60 * 1000);

async function startServer(): Promise<void> {
  const app = express();

  app.use('/api/mp4/start', express.json({ limit: '1mb' }));

  app.post('/api/mp4/start', (req, res) => {
    const fps = Math.min(30, Math.max(15, Number(req.body?.fps) || 24));
    const width = Math.min(1920, Math.max(480, Number(req.body?.width) || 1280));
    const height = Math.min(1080, Math.max(270, Number(req.body?.height) || 720));

    const id = crypto.randomUUID();
    const dir = path.join(JOBS_ROOT, id);
    fs.mkdirSync(dir, { recursive: true });

    jobs.set(id, {
      id,
      dir,
      fps,
      width,
      height,
      createdAt: Date.now(),
      frameCount: 0,
    });

    res.json({ jobId: id });
  });

  // Expects packed binary frames: [uint32LE byteLength][jpegBytes]...
  app.post(
    '/api/mp4/frames/:jobId',
    express.raw({ type: 'application/octet-stream', limit: '30mb' }),
    async (req, res) => {
      const job = jobs.get(req.params.jobId);
      if (!job) {
        res.status(404).json({ error: 'Export-Job nicht gefunden.' });
        return;
      }

      const startIndex = Math.max(0, Number(req.query.startIndex) || 0);
      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf) || buf.length < 4) {
        res.status(400).json({ error: 'Ungültige Frame-Daten.' });
        return;
      }

      try {
        let offset = 0;
        let idx = startIndex;
        const writes: Promise<void>[] = [];

        while (offset + 4 <= buf.length) {
          const frameLen = buf.readUInt32LE(offset);
          offset += 4;
          if (frameLen === 0 || offset + frameLen > buf.length) {
            break;
          }
          const frameSlice = buf.subarray(offset, offset + frameLen);
          offset += frameLen;
          const fileName = `frame_${String(idx).padStart(5, '0')}.jpg`;
          writes.push(fs.promises.writeFile(path.join(job.dir, fileName), frameSlice));
          idx += 1;
        }

        await Promise.all(writes);
        job.frameCount = Math.max(job.frameCount, idx);
        res.json({ written: idx - startIndex, totalFrames: job.frameCount });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Fehler beim Schreiben der Frames.',
        });
      }
    }
  );

  app.post(
    '/api/mp4/audio/:jobId',
    express.raw({ type: 'application/octet-stream', limit: '25mb' }),
    async (req, res) => {
      const job = jobs.get(req.params.jobId);
      if (!job) {
        res.status(404).json({ error: 'Export-Job nicht gefunden.' });
        return;
      }

      const buf = req.body as Buffer;
      if (!Buffer.isBuffer(buf)) {
        res.status(400).json({ error: 'Ungültige Audiodaten.' });
        return;
      }

      const audioPath = path.join(job.dir, 'audio.wav');
      const append = req.query.append === '1';

      try {
        if (append) {
          await fs.promises.appendFile(audioPath, buf);
        } else {
          await fs.promises.writeFile(audioPath, buf);
        }
        res.json({ ok: true, bytes: buf.length });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Fehler beim Schreiben der Audiospur.',
        });
      }
    }
  );

  app.post('/api/mp4/finalize/:jobId', async (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Export-Job nicht gefunden.' });
      return;
    }

    const inputPattern = path.join(job.dir, 'frame_%05d.jpg');
    const audioPath = path.join(job.dir, 'audio.wav');
    const outputPath = path.join(job.dir, 'output.mp4');
    const hasAudio = fs.existsSync(audioPath);

    const args = [
      '-y',
      '-framerate',
      String(job.fps),
      '-i',
      inputPattern,
      ...(hasAudio ? ['-i', audioPath] : []),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : []),
      '-movflags',
      '+faststart',
      outputPath,
    ];

    try {
      await new Promise<void>((resolve, reject) => {
        const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
        let stderr = '';
        proc.stderr.on('data', (chunk: Buffer) => {
          stderr = (stderr + chunk.toString()).slice(-2000);
        });
        proc.on('error', (err) => reject(err));
        proc.on('close', (code) => {
          if (code === 0) {
            resolve();
          } else {
            reject(new Error(`FFmpeg Fehler (Code ${code}): ${stderr}`));
          }
        });
      });

      const stat = await fs.promises.stat(outputPath);
      job.outputPath = outputPath;
      res.json({ ok: true, sizeBytes: stat.size });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'MP4-Kodierung fehlgeschlagen.',
      });
    }
  });

  app.get('/api/mp4/download/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job || !job.outputPath || !fs.existsSync(job.outputPath)) {
      res.status(404).json({ error: 'MP4-Datei nicht bereit.' });
      return;
    }

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', 'attachment; filename="frontlinie-krieg-5min.mp4"');
    const stream = fs.createReadStream(job.outputPath);
    stream.on('close', () => {
      setTimeout(() => cleanupJob(job.id), 15_000);
    });
    stream.pipe(res);
  });

  app.delete('/api/mp4/:jobId', (req, res) => {
    cleanupJob(req.params.jobId);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Frontlinie Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
