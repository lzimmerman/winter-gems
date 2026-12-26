// Prepare the recordings for the music: trim, level, fade, mono MP3, and write samples.js.
//
// Usage (needs ffmpeg): node tools/prep-samples.js <psaltery folder> <cello folder> <new scratch folder> samples.js
// Sources, both CC0 1.0; download each file once:
//   psaltery  https://github.com/sgossner/VCSL, Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck, saved as <note>_pluck.wav
//   cello     https://github.com/sgossner/VSCO-2-CE, Strings/Cello Section/susvib, the soft (v1) files, saved as <note>_susvib.wav
// The names are one octave below standard pitch names, so the tables hold measured pitches (as MIDI numbers).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [psaltery, cello, out, js] = process.argv.slice(2), RATE = 44100;
const SETS = {
  psaltery: { dir: psaltery, end: '_pluck.wav', len: 2.6, fade: 0.8, keys: { 'A#3': 70.04, C4: 72.01, D4: 74, E4: 76.01, 'F#4': 78.02, 'G#4': 80, 'A#4': 82.02, C5: 84, D5: 86.01, E5: 88, 'F#5': 90.01 } },
  cello: { dir: cello, end: '_susvib.wav', len: 3.2, fade: 0.3, keys: { C1: 36, E1: 39.97, G1: 42.99, B1: 47, D2: 50.01, F2: 52.99, A2: 56.99, C3: 60, E3: 63.99 } },
};
const parts = []; let bytes = 0;
for (const [set, { dir, end, len, fade, keys }] of Object.entries(SETS)) {
  const rows = [];
  for (const [name, key] of Object.entries(keys)) {
    const file = path.join(dir, name + end), raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    const a = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), rms = (from, to) => { let s = 0; for (let i = from; i < to; i++) s += a[i] * a[i]; return Math.sqrt(s / (to - from)); };
    const peakOf = (from, to) => { let p = 0; for (let i = from; i < Math.min(to, a.length); i++) p = Math.max(p, Math.abs(a[i])); return p; };
    let on = 0;
    if (set === 'psaltery') { const p = peakOf(0, a.length); while (Math.abs(a[on]) < p * 0.05) on++; on = Math.max(0, on - 100); }
    else { const full = rms(RATE * 0.5, RATE * 3); while (rms(on, on + 2205) < full * 0.7) on += 441; }   // a bow swells slowly: begin where the tone has formed
    const n = Math.min(Math.round(len * RATE), a.length - on), peak = peakOf(on, on + n);
    const gain = set === 'psaltery' ? 0.9 / peak : Math.min(0.95 / peak, 0.16 / rms(on, on + n));
    const mp3 = path.join(out, `${set}-${name.replace('#', 's')}.mp3`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(on / RATE), '-t', String(n / RATE), '-i', file, '-ac', '1', '-ar', String(RATE), '-map_metadata', '-1',
      '-af', `volume=${gain.toFixed(3)},afade=t=out:st=${(n / RATE - fade).toFixed(2)}:d=${fade}`, '-b:a', '64k', mp3]);
    bytes += fs.statSync(mp3).size; rows.push(`    [${key}, "${fs.readFileSync(mp3).toString('base64')}"],`);
    console.log(set, name, 'starts at', (on / RATE).toFixed(2), 's, gain', gain.toFixed(1));
  }
  parts.push(`  ${set}: [\n${rows.join('\n')}\n  ],`);
}
fs.writeFileSync(js, `// Recordings for the music of Winter gems, made by tools/prep-samples.js: a plucked psaltery from the Versilian Community Sample
// Library (https://github.com/sgossner/VCSL) and a cello section from VSCO 2 Community Edition (https://github.com/sgossner/VSCO-2-CE).
// Both are released under CC0 1.0 (public domain). Each row is [measured pitch as a MIDI number, MP3 as base64].
window.WINTER_SAMPLES = {
${parts.join('\n')}
};
`);
console.log('MP3s', bytes, 'bytes; samples.js', fs.statSync(js).size);
