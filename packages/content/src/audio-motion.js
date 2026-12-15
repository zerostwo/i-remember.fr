// Sum spectral power within physical frequency bands. Decibels make softer
// passages visible without treating the analyser's noise floor as music.
function band(spectrum, start, end, floor) {
  let power = 0;
  for (let i = start; i < end; i++) power += 10 ** (spectrum[i] / 10);
  return Math.min(1, Math.max(0, (10 * Math.log10(power) - floor) / (-12 - floor)));
}

export function createAudioMotion() {
  return { bass: 0, beat: 0, swell: 0, mid: 0, treble: 0, flow: 0, average: 0 };
}

export function updateAudioMotion(motion, spectrum, sampleRate, seconds) {
  const bin = (hz) => Math.min(spectrum.length, Math.ceil((hz * spectrum.length * 2) / sampleRate));
  const bass = band(spectrum, 1, bin(160), -54);
  const mid = band(spectrum, bin(160), bin(3000), -58);
  const treble = band(spectrum, bin(3000), bin(14000), -72);
  const follow = (from, to, attack, release) =>
    to + (from - to) * Math.exp(-seconds / (to > from ? attack : release));

  // Only a rise above the recent bass level produces a kick. A sustained
  // note keeps the disk open without triggering a continuous pulse.
  motion.average = follow(motion.average, bass, 0.22, 0.35);
  const accent = Math.min(1, Math.max(0, (bass - motion.average - 0.045) * 3.6));
  motion.beat = follow(motion.beat, accent, 0.018, 0.155);
  motion.swell = follow(motion.swell, motion.beat, 0.1, 0.21);
  motion.bass = follow(motion.bass, bass, 0.045, 0.24);
  motion.mid = follow(motion.mid, mid, 0.075, 0.28);
  motion.treble = follow(motion.treble, treble, 0.018, 0.09);
  motion.flow += seconds * (0.17 * motion.mid + 0.05 * motion.bass + 0.045 * motion.treble);
}
