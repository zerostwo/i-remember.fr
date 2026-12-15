// The cover and the player share the same tilted disk and resting star positions.
// Positions are relative to the centre, in units of one canvas width.
export const diskTilt = -0.38;

export function createAudioParticles() {
  let seed = 1741;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const scatter = () => random() + random() + random() - 1.5;

  return Array.from({ length: 5200 }, (_, i) => {
    const field = i % 11 === 0;
    const radius = field ? Math.sqrt(random()) : random() ** 1.04;
    // Loose branches wind into a brighter, less ordered central bulge.
    const angle =
      field || i % 5 === 0 || radius < 0.13
        ? random() * Math.PI * 2
        : (i % 2) * Math.PI +
          5.7 * (1 - radius) +
          scatter() * (0.34 + 0.22 * radius) +
          (i % 7 === 0 ? 0.8 : 0);
    const lift = scatter() * (field ? 0.2 : 0.018 + 0.065 * (1 - radius) ** 4);
    const depth = random();
    const star = depth > 0.978;
    return {
      radius,
      angle,
      lift,
      field,
      star,
      size: star ? 0.62 + random() * 0.64 : 0.25 + depth ** 3 * 0.4,
      opacity: (field ? 0.5 : 1) * (0.2 + 0.7 * depth ** 2) * (1 - radius ** 5),
      phase: random() * Math.PI * 2,
    };
  });
}

export function projectParticle(p, motion, point) {
  const { bass, beat, flow, mid, treble } = motion;
  // Bound differential rotation so the arms stay distinct through long tracks.
  const turn = p.angle + (p.field ? flow * 0.12 : flow * 0.72 + Math.sin(flow) * (0.5 - p.radius));
  const pulse = p.field ? 0 : beat * (1 - p.radius) + motion.swell * p.radius;
  const spread = 1 + bass * 0.065 + pulse * (0.32 - 0.22 * p.radius);
  const radius = 0.435 * p.radius * spread;
  const drift = Math.sin(p.phase + flow * 6);
  point.x = radius * Math.cos(turn);
  point.y =
    radius * Math.sin(turn) * (0.46 + mid * 0.065) +
    p.lift * (1 + pulse * 1.6) +
    (p.field ? 0 : drift * mid * 0.008);
  const glint = treble * (0.5 + drift * 0.5);
  point.size = p.size * (1 + pulse * 0.3 + (p.star ? glint * 0.7 : glint * 0.22));
  point.opacity = Math.min(1, p.opacity * (1 + mid * 0.36 + pulse * 0.6 + glint));
}
