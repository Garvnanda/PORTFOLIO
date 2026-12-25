/**
 * Synthesises every non-voice sound in the project into `public/audio/`.
 *
 * Written rather than downloaded: a free sound library costs a licence check and
 * a credit line per file, and a helicopter is mostly a periodic thump plus
 * filtered noise. Loops are seamless by construction — every tone completes a
 * whole number of cycles, and the noise is filtered in a circle.
 *
 * Usage: node scripts/build-audio.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050; // Hz
const OUT = 'public/audio';
const TAU = Math.PI * 2;

/** EC135: four blades at 395rpm is 26 blade passes a second. */
const BLADE_HZ = 26;

// Seeded, so a rebuild produces the same bytes and an empty git diff.
let seed = 1;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const noise = (n) => Float32Array.from({ length: n }, () => rand() * 2 - 1);
const make = (seconds, fn) =>
  Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => fn(i / RATE, i));

/** One-pole low-pass run twice round the buffer, so the end already leads into the start. */
function lowpass(x, hz) {
  const k = 1 - Math.exp((-TAU * hz) / RATE);
  const y = new Float32Array(x.length);
  let v = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < x.length; i++) {
      v += (x[i] - v) * k;
      y[i] = v;
    }
  }
  return y;
}
const highpass = (x, hz) => {
  const low = lowpass(x, hz);
  return x.map((v, i) => v - low[i]);
};
const band = (x, lo, hi) => highpass(lowpass(lowpass(x, hi), hi), lo);
const normalise = (x, peak) => {
  const max = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return x.map((v) => (v / max) * peak);
};

function write(name, samples, peak = 0.8) {
  const data = normalise(samples, peak);
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + data.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(data.length * 2, 40);
  data.forEach((v, i) => buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
  writeFileSync(`${OUT}/${name}.wav`, buf);
  console.log(`${name}.wav  ${(buf.length / 1024).toFixed(0)}KB`);
}

mkdirSync(OUT, { recursive: true });

/** Time since the last blade went past, and which blade it was. */
const blade = (t) => {
  const p = t * BLADE_HZ;
  return { since: (p % 1) / BLADE_HZ, index: Math.floor(p) % 4 };
};
// No rotor is perfectly tracked. Four slightly different blades is most of the
// difference between a helicopter and an idling lawnmower.
const TRACK = [1, 0.86, 0.94, 0.8];

{
  const len = 2;
  const air = band(noise(len * RATE), 90, 700);
  const rumble = lowpass(noise(len * RATE), 60);
  write(
    'rotor',
    make(len, (t, i) => {
      const { since, index } = blade(t);
      const env = Math.exp(-since * 70) * TRACK[index];
      const thump = Math.sin(TAU * 58 * since) * env;
      const swish = air[i] * (0.35 + 1.6 * env);
      const turbine = 0.035 * Math.sin(TAU * 1180 * t) + 0.02 * Math.sin(TAU * 2371 * t);
      return thump * 0.9 + swish * 0.9 + rumble[i] * 1.6 + turbine;
    }),
  );
}
{
  const len = 4;
  const air = band(noise(len * RATE), 250, 1400);
  write('wind', make(len, (t, i) => air[i] * (1 + 0.25 * Math.sin((TAU * t) / len) + 0.12 * Math.sin((TAU * 3 * t) / len))));
}
{
  // Blade-vortex interaction: the same rate, but a crack instead of a thump.
  const len = 2;
  const crack = band(noise(len * RATE), 180, 2200);
  write(
    'slap',
    make(len, (t, i) => {
      const { since, index } = blade(t);
      const env = Math.exp(-since * 190) * TRACK[index];
      return env * (Math.sin(TAU * 140 * since) + crack[i] * 2.2);
    }),
  );
}
{
  const scrape = band(noise(RATE), 700, 3500);
  write(
    'skid',
    make(1, (t, i) => {
      const thud = Math.sin(TAU * (48 + 30 * Math.exp(-t * 30)) * t) * Math.exp(-t * 11);
      const ring = [317, 742, 1213].reduce((s, f, k) => s + Math.sin(TAU * f * t) * Math.exp(-t * (14 + k * 9)), 0);
      return thud + ring * 0.12 + scrape[i] * 0.7 * Math.exp(-t * 7);
    }),
  );
}
{
  const hiss = band(noise(RATE), 900, 5000);
  write('switch', make(0.12, (t, i) => hiss[i] * (Math.exp(-t * 260) + 0.6 * Math.exp(-Math.abs(t - 0.045) * 400)) + 0.4 * Math.sin(TAU * 210 * t) * Math.exp(-t * 90)), 0.6);
  // A ring on the way being flown through: a small struck bell, soft enough to hear five of.
  write('ring', make(0.9, (t) => Math.min(1, t * 260) * (Math.sin(TAU * 523.25 * t) * Math.exp(-t * 6) + 0.45 * Math.sin(TAU * 1046.5 * t) * Math.exp(-t * 9) + 0.18 * Math.sin(TAU * 2794 * t) * Math.exp(-t * 22))), 0.5);
  write('squelch', make(0.16, (t, i) => hiss[i] * Math.min(1, t * 200) * Math.exp(-Math.max(0, t - 0.07) * 45)), 0.3);
}
