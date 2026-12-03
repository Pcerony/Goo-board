import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { melody, songDuration } from '../public/insect-beats/melody.js';

// Run with Node.js and FFmpeg on PATH to regenerate the game's bundled MP3s.
const directory = new URL('../public/insect-beats/audio/', import.meta.url);
const sampleRate = 44100;
const attack = 0.007;
const fullTurn = 2 * Math.PI;
const tones = [
  // コオロギ
  { midi: 72, partial: 3, overtone: 0.24, shimmer: 28,
    duration: 0.26, pulses: [0, 0.088, 0.176], pulseLength: 0.075 },
  // バッタ
  { midi: 74, partial: 5, overtone: 0.19, shimmer: 61, triangle: true,
    duration: 0.21, pulses: [0, 0.023, 0.075], pulseLength: 0.073 },
  // ミツバチ
  { midi: 76, partial: 2, overtone: 0.22, shimmer: 34, triangle: true,
    duration: 0.32, pulses: [0], pulseLength: 0.32 },
  // キリギリス
  { midi: 77, partial: 6, overtone: 0.18, shimmer: 76,
    duration: 0.24, pulses: [0, 0.045, 0.09, 0.175], pulseLength: 0.052 },
  // セミ
  { midi: 79, partial: 4, overtone: 0.20, shimmer: 48, triangle: true,
    duration: 0.31, pulses: [0, 0.04, 0.08], pulseLength: 0.23 },
  // カミキリムシ
  { midi: 81, partial: 2, overtone: 0.31, shimmer: 53,
    duration: 0.25, pulses: [0, 0.115], pulseLength: 0.10 },
];

function renderTone(tone, stretch = 1) {
  const pitch = 440 * 2 ** ((tone.midi - 69) / 12);
  const duration = tone.duration * stretch;
  const samples = new Float32Array(Math.ceil(sampleRate * duration));
  tone.pulses.forEach((offset, index) => {
    const start = offset * stretch;
    const end = Math.min(offset + tone.pulseLength, tone.pulses[index + 1] ?? tone.duration, tone.duration) * stretch;
    for (let frame = Math.ceil(start * sampleRate); frame < end * sampleRate; frame++) {
      const time = frame / sampleRate;
      const elapsed = time - start;
      const envelope = elapsed < attack
        ? elapsed / attack
        : 0.0003 ** ((elapsed - attack) / (end - start - attack));
      const glide = Math.log(1.018) / duration;
      const overtonePhase = fullTurn * pitch * tone.partial * 1.018 * -Math.expm1(-glide * time) / glide;
      const sine = Math.sin(fullTurn * pitch * time);
      const fundamental = tone.triangle ? Math.asin(sine) * (2 / Math.PI) : sine;
      const harmonic = Math.sin(overtonePhase) * tone.overtone;
      const flutter = 0.78 + 0.22 * Math.sin(fullTurn * tone.shimmer * time);
      samples[frame] = (fundamental + harmonic) * flutter * envelope * 0.48;
    }
  });
  return samples;
}

function writeMp3(file, samples) {
  const destination = fileURLToPath(new URL(file, directory));
  const result = spawnSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'f32le', '-ar', String(sampleRate), '-ac', '1', '-i', 'pipe:0',
    '-codec:a', 'libmp3lame', '-q:a', '5', destination,
  ], { input: Buffer.from(samples.buffer), stdio: ['pipe', 'ignore', 'inherit'] });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`FFmpeg failed to render ${file}`);
}

mkdirSync(directory, { recursive: true });
const regular = tones.map(tone => renderTone(tone));
const held = tones.map(tone => renderTone(tone, 1.65));
regular.forEach((samples, index) => writeMp3(`${index + 1}.mp3`, samples));

const song = new Float32Array(Math.round(songDuration * sampleRate));
for (const note of melody) {
  const samples = note.beats === 2 ? held[note.pad] : regular[note.pad];
  song.set(samples, Math.round(note.time * sampleRate));
}
writeMp3('kirakiraboshi.mp3', song);
