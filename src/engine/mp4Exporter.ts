import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { audioBufferToWavBytes, renderFullWarAudioBuffer } from './warAudio';
import { LoadedAssets, renderWarFrame } from './warRenderer';
import { TOTAL_DURATION_SEC } from './warTimeline';

export type ExportStage = 'audio' | 'frames' | 'encoding' | 'done';

export interface ExportProgress {
  stage: ExportStage;
  progress: number; // 0..1
  currentFrame: number;
  totalFrames: number;
  engineLabel: string;
}

export interface ExportOptions {
  width: number;
  height: number;
  fps: number;
  assets: LoadedAssets;
  signal: AbortSignal;
  onProgress: (p: ExportProgress) => void;
}

async function detectWebCodecsSupport(
  width: number,
  height: number,
  fps: number
): Promise<{ supported: boolean; videoCodec: string }> {
  if (
    typeof VideoEncoder === 'undefined' ||
    typeof AudioEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined' ||
    typeof AudioData === 'undefined'
  ) {
    return { supported: false, videoCodec: '' };
  }

  const candidateCodecs = ['avc1.420028', 'avc1.42001f', 'avc1.4d0028'];
  let validVideoCodec = '';

  for (const codec of candidateCodecs) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: width >= 1280 ? 3_500_000 : 2_000_000,
        framerate: fps,
      });
      if (res.supported) {
        validVideoCodec = codec;
        break;
      }
    } catch {
      // ignore unsupported
    }
  }

  if (!validVideoCodec) {
    return { supported: false, videoCodec: '' };
  }

  try {
    const audioRes = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate: 44100,
      numberOfChannels: 2,
      bitrate: 128_000,
    });
    if (!audioRes.supported) {
      return { supported: false, videoCodec: '' };
    }
  } catch {
    return { supported: false, videoCodec: '' };
  }

  return { supported: true, videoCodec: validVideoCodec };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function exportWithWebCodecs(
  opts: ExportOptions,
  videoCodec: string
): Promise<void> {
  const { width, height, fps, assets, signal, onProgress } = opts;
  const totalFrames = Math.round(TOTAL_DURATION_SEC * fps);
  const engineLabel = 'Browser WebCodecs (H.264 / AAC)';

  onProgress({
    stage: 'audio',
    progress: 0.05,
    currentFrame: 0,
    totalFrames,
    engineLabel,
  });

  const audioBuffer = await renderFullWarAudioBuffer(TOTAL_DURATION_SEC, 44100);
  if (signal.aborted) throw new DOMException('Abgebrochen', 'AbortError');

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width, height, frameRate: fps },
    audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 44100 },
    fastStart: 'in-memory',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: videoCodec,
    width,
    height,
    bitrate: width >= 1280 ? 3_500_000 : 2_000_000,
    framerate: fps,
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  audioEncoder.configure({
    codec: 'mp4a.40.2',
    sampleRate: 44100,
    numberOfChannels: 2,
    bitrate: 128_000,
  });

  // Encode stereo AudioBuffer in 4096-sample chunks (planar f32)
  const left = audioBuffer.getChannelData(0);
  const right = audioBuffer.getChannelData(1);
  const chunkSamples = 4096;
  for (let i = 0; i < audioBuffer.length; i += chunkSamples) {
    if (signal.aborted) throw new DOMException('Abgebrochen', 'AbortError');
    if (encoderError) throw encoderError;
    const count = Math.min(chunkSamples, audioBuffer.length - i);
    const planar = new Float32Array(count * 2);
    planar.set(left.subarray(i, i + count), 0);
    planar.set(right.subarray(i, i + count), count);
    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate: 44100,
      numberOfFrames: count,
      numberOfChannels: 2,
      timestamp: Math.round((i / 44100) * 1_000_000),
      data: planar,
    });
    audioEncoder.encode(audioData);
    audioData.close();
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D Kontext konnte nicht erstellt werden.');

  const keyFrameInterval = fps * 2;
  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (signal.aborted) {
      videoEncoder.close();
      audioEncoder.close();
      throw new DOMException('Abgebrochen', 'AbortError');
    }
    if (encoderError) throw encoderError;

    while (videoEncoder.encodeQueueSize > 10) {
      await new Promise((r) => setTimeout(r, 4));
    }

    const timeSec = frameIdx / fps;
    renderWarFrame(ctx, timeSec, width, height, assets);

    const timestampUs = Math.round((frameIdx / fps) * 1_000_000);
    const durationUs = Math.round((1 / fps) * 1_000_000);
    const frame = new VideoFrame(canvas, { timestamp: timestampUs, duration: durationUs });
    videoEncoder.encode(frame, { keyFrame: frameIdx % keyFrameInterval === 0 });
    frame.close();

    if (frameIdx % 12 === 0 || frameIdx === totalFrames - 1) {
      onProgress({
        stage: 'frames',
        progress: 0.1 + (frameIdx / totalFrames) * 0.82,
        currentFrame: frameIdx + 1,
        totalFrames,
        engineLabel,
      });
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress({
    stage: 'encoding',
    progress: 0.94,
    currentFrame: totalFrames,
    totalFrames,
    engineLabel,
  });

  await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
  videoEncoder.close();
  audioEncoder.close();
  muxer.finalize();

  const buffer = muxer.target.buffer;
  const blob = new Blob([buffer], { type: 'video/mp4' });
  triggerBlobDownload(blob, 'frontlinie-krieg-5min.mp4');

  onProgress({
    stage: 'done',
    progress: 1,
    currentFrame: totalFrames,
    totalFrames,
    engineLabel,
  });
}

async function exportWithServerFFmpeg(opts: ExportOptions): Promise<void> {
  const { width, height, fps, assets, signal, onProgress } = opts;
  const totalFrames = Math.round(TOTAL_DURATION_SEC * fps);
  const engineLabel = 'Server FFmpeg (H.264 / AAC)';

  onProgress({
    stage: 'audio',
    progress: 0.04,
    currentFrame: 0,
    totalFrames,
    engineLabel,
  });

  // Start server export job
  const startRes = await fetch('/api/mp4/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ width, height, fps }),
    signal,
  });
  if (!startRes.ok) {
    throw new Error('MP4-Export-Session konnte nicht gestartet werden.');
  }
  const { jobId } = (await startRes.json()) as { jobId: string };

  try {
    // 1. Render & upload WAV audio in chunks
    const audioBuffer = await renderFullWarAudioBuffer(TOTAL_DURATION_SEC, 22050);
    if (signal.aborted) throw new DOMException('Abgebrochen', 'AbortError');
    const wavBytes = audioBufferToWavBytes(audioBuffer);
    const chunkSize = 8 * 1024 * 1024;
    for (let offset = 0; offset < wavBytes.length; offset += chunkSize) {
      const slice = wavBytes.subarray(offset, Math.min(wavBytes.length, offset + chunkSize));
      const appendFlag = offset > 0 ? '1' : '0';
      const audioRes = await fetch(`/api/mp4/audio/${jobId}?append=${appendFlag}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: new Blob([new Uint8Array(slice)]),
        signal,
      });
      if (!audioRes.ok) throw new Error('Fehler beim Übertragen der Audiospur.');
    }

    // 2. Render frames on Canvas & upload in packed binary batches
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D Kontext konnte nicht erstellt werden.');

    const batchSize = 48;
    const jpegChunks: Uint8Array[] = [];
    let batchStart = 0;

    const flushBatch = async (startIdx: number, frames: Uint8Array[]) => {
      if (frames.length === 0) return;
      let totalBytes = 0;
      for (const f of frames) totalBytes += 4 + f.byteLength;
      const packed = new Uint8Array(totalBytes);
      const view = new DataView(packed.buffer);
      let pos = 0;
      for (const f of frames) {
        view.setUint32(pos, f.byteLength, true);
        pos += 4;
        packed.set(f, pos);
        pos += f.byteLength;
      }

      const res = await fetch(`/api/mp4/frames/${jobId}?startIndex=${startIdx}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: packed,
        signal,
      });
      if (!res.ok) throw new Error('Fehler beim Übertragen der Video-Frames.');
    };

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal.aborted) throw new DOMException('Abgebrochen', 'AbortError');
      renderWarFrame(ctx, frameIdx / fps, width, height, assets);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('JPEG-Frame-Kodierung fehlgeschlagen.'))),
          'image/jpeg',
          0.86
        );
      });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      jpegChunks.push(bytes);

      if (jpegChunks.length >= batchSize || frameIdx === totalFrames - 1) {
        await flushBatch(batchStart, jpegChunks);
        jpegChunks.length = 0;
        batchStart = frameIdx + 1;
        onProgress({
          stage: 'frames',
          progress: 0.1 + (frameIdx / totalFrames) * 0.78,
          currentFrame: frameIdx + 1,
          totalFrames,
          engineLabel,
        });
      }
    }

    onProgress({
      stage: 'encoding',
      progress: 0.91,
      currentFrame: totalFrames,
      totalFrames,
      engineLabel,
    });

    const finRes = await fetch(`/api/mp4/finalize/${jobId}`, {
      method: 'POST',
      signal,
    });
    if (!finRes.ok) {
      const errJson = (await finRes.json().catch(() => ({}))) as { error?: string };
      throw new Error(errJson.error || 'FFmpeg MP4-Kodierung fehlgeschlagen.');
    }

    // Download the finalized MP4
    const dlRes = await fetch(`/api/mp4/download/${jobId}`, { signal });
    if (!dlRes.ok) throw new Error('MP4-Download konnte nicht gestartet werden.');
    const mp4Blob = await dlRes.blob();
    triggerBlobDownload(mp4Blob, 'frontlinie-krieg-5min.mp4');

    onProgress({
      stage: 'done',
      progress: 1,
      currentFrame: totalFrames,
      totalFrames,
      engineLabel,
    });
  } catch (err) {
    void fetch(`/api/mp4/${jobId}`, { method: 'DELETE' }).catch(() => {});
    throw err;
  }
}

export async function exportWarVideoMp4(opts: ExportOptions): Promise<void> {
  const wc = await detectWebCodecsSupport(opts.width, opts.height, opts.fps);
  if (wc.supported) {
    try {
      await exportWithWebCodecs(opts, wc.videoCodec);
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Fall back transparently to server FFmpeg if WebCodecs fails at runtime
      console.warn('WebCodecs MP4 failed, switching to Server FFmpeg:', err);
    }
  }
  await exportWithServerFFmpeg(opts);
}
