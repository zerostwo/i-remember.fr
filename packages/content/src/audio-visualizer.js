import { createAudioMotion, updateAudioMotion } from "./audio-motion.js";
import { createAudioParticles, diskTilt, projectParticle } from "./audio-particles.js";

// One persistent analyser per player, created only by an explicit playback gesture.
// Frequency data follows the media element through seeking, volume and gallery changes.
export function createAudioVisualizer(audio, root) {
  const canvas = document.createElement("canvas");
  canvas.className = "memory-audio-waveform";
  canvas.setAttribute("aria-hidden", "true");
  root.prepend(canvas);
  const paint = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let context,
    analyser,
    spectrum,
    motion = createAudioMotion(),
    frame = 0,
    last = 0;
  let particles;
  const point = {};
  const still = createAudioMotion();

  // Cache the soft star halo instead of rebuilding gradients for every point.
  const halo = document.createElement("canvas");
  halo.width = halo.height = 128;
  const brush = halo.getContext("2d");
  if (brush) {
    const light = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, "#fff9ec");
    light.addColorStop(0.16, "#f5ddbd80");
    light.addColorStop(0.45, "#e5b68826");
    light.addColorStop(1, "#cca07200");
    brush.fillStyle = light;
    brush.fillRect(0, 0, 128, 128);
  }

  function draw() {
    if (!paint || root.hidden) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    particles ??= createAudioParticles();
    const scene = reduced.matches ? still : motion;
    const scale = Math.min(width, height * 1.58);
    const unit = Math.max(0.76, scale / 460);
    paint.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint.clearRect(0, 0, width, height);
    paint.translate(width / 2, height / 2);
    paint.rotate(diskTilt);
    paint.globalCompositeOperation = "lighter";
    const core = scale * (0.18 + scene.beat * 0.075 + scene.bass * 0.025);
    paint.globalAlpha = 0.55 + scene.mid * 0.16;
    paint.drawImage(halo, -core, -core * 0.62, core * 2, core * 1.24);
    paint.fillStyle = "#fff7ea";
    for (const p of particles) {
      projectParticle(p, scene, point);
      const x = point.x * scale,
        y = point.y * scale;
      const size = point.size * unit;
      if (p.star) {
        const glow = size * 7;
        paint.globalAlpha = point.opacity * 0.49;
        paint.drawImage(halo, x - glow, y - glow, glow * 2, glow * 2);
        paint.globalAlpha = point.opacity;
        paint.beginPath();
        paint.arc(x, y, size, 0, 2 * Math.PI);
        paint.fill();
        continue;
      }
      paint.globalAlpha = point.opacity;
      paint.fillRect(x - size, y - size, size * 2, size * 2);
    }
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    draw();
  }
  function animate(time) {
    frame = 0;
    if (
      !analyser ||
      audio.paused ||
      audio.ended ||
      document.hidden ||
      reduced.matches ||
      root.hidden
    ) {
      draw();
      return;
    }
    if (time - last >= 32) {
      const seconds = last ? Math.min(0.1, (time - last) / 1000) : 1 / 30;
      last = time;
      analyser.getFloatFrequencyData(spectrum);
      updateAudioMotion(motion, spectrum, context.sampleRate, seconds);
      draw();
    }
    frame = requestAnimationFrame(animate);
  }
  function start() {
    if (!frame) frame = requestAnimationFrame(animate);
  }
  audio.preparePlayback = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!context && AudioContext) {
        context = new AudioContext();
        analyser = context.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0;
        spectrum = new Float32Array(analyser.frequencyBinCount);
        const source = context.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(context.destination);
      }
      if (context?.state === "suspended") context.resume().catch(() => {});
    } catch {
      /* Plain audio playback remains available without visualization support. */
    }
  };
  audio.addEventListener("playing", start);
  for (const event of ["pause", "ended", "emptied", "error"]) audio.addEventListener(event, stop);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  reduced.addEventListener("change", () => {
    stop();
    if (!reduced.matches) start();
  });
  new ResizeObserver(draw).observe(canvas);
  return {
    reset() {
      motion = createAudioMotion();
      stop();
    },
  };
}
