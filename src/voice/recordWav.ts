/**
 * Record microphone audio and encode it as the format Wispr Flow requires:
 * base64, 16 kHz, single-channel, 16-bit PCM WAV.
 *
 * The docs warn about exactly this: "Web apps by default record `.webm` and not
 * `.wav`. Make sure you convert it to wav and encode it as base64 before
 * sending." So we capture with MediaRecorder, then decode and resample through
 * an OfflineAudioContext before writing a RIFF header by hand.
 *
 * Used only by the optional Wispr Flow provider. The default, keyless path
 * (browser SpeechRecognition) never touches this file.
 */

export const WISPR_SAMPLE_RATE = 16_000;

export interface Recording {
  /** Base64-encoded 16 kHz mono 16-bit PCM WAV, no data: prefix. */
  base64: string;
  durationSeconds: number;
  bytes: number;
}

export class WavRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  get recording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  async start(): Promise<void> {
    if (this.recording) return;

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.chunks = [];
    const mimeType = pickMimeType();
    this.recorder = mimeType
      ? new MediaRecorder(this.stream, { mimeType })
      : new MediaRecorder(this.stream);

    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.recorder.start(250);
  }

  /** Stop recording and return the encoded WAV, or null if nothing was captured. */
  async stop(): Promise<Recording | null> {
    const recorder = this.recorder;
    if (!recorder) return null;

    const finished = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    if (recorder.state !== 'inactive') recorder.stop();
    await finished;

    this.releaseStream();
    this.recorder = null;

    if (this.chunks.length === 0) return null;
    const blob = new Blob(this.chunks, { type: this.chunks[0]?.type ?? 'audio/webm' });
    this.chunks = [];
    if (blob.size === 0) return null;

    return encodeToWavBase64(blob);
  }

  /** Abandon the recording without encoding. */
  cancel(): void {
    try {
      if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    } catch {
      /* ignore */
    }
    this.recorder = null;
    this.chunks = [];
    this.releaseStream();
  }

  private releaseStream(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}

function pickMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const type of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return null;
}

/** Decode, downmix to mono, resample to 16 kHz, write a WAV, base64 it. */
export async function encodeToWavBase64(blob: Blob): Promise<Recording> {
  const arrayBuffer = await blob.arrayBuffer();

  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) throw new Error('AudioContext unavailable — cannot encode WAV');

  const decodeCtx = new Ctx();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    void decodeCtx.close();
  }

  const frames = Math.max(1, Math.ceil(decoded.duration * WISPR_SAMPLE_RATE));
  const offline = new OfflineAudioContext(1, frames, WISPR_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const resampled = await offline.startRendering();

  const samples = resampled.getChannelData(0);
  const wav = writeWav(samples, WISPR_SAMPLE_RATE);

  return {
    base64: toBase64(wav),
    durationSeconds: resampled.duration,
    bytes: wav.byteLength,
  };
}

/** Minimal 44-byte RIFF header + 16-bit PCM payload. */
function writeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };

  ascii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  ascii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}
