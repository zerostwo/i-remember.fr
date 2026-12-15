// Positions are fractions of the original. The frame is measured in square
// card widths so the editor, its script-free iframe and the public card agree.
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function constrainCrop({ x, y, zoom, aspect }) {
  const z = clamp(zoom, 1, 4);
  const dx = 0.5 / (z * Math.max(1, aspect));
  const dy = 0.5 / (z * Math.max(1, 1 / aspect));
  return { x: clamp(x, dx, 1 - dx), y: clamp(y, dy, 1 - dy), zoom: z, aspect };
}

export function cropFrame(value) {
  if (
    !value ||
    ![value.x, value.y, value.zoom, value.aspect].every(Number.isFinite) ||
    value.aspect <= 0 ||
    value.aspect > 65536 ||
    value.aspect < 1 / 65536
  )
    return null;
  const { x, y, zoom, aspect } = constrainCrop(value);
  const width = zoom * Math.max(1, aspect),
    height = zoom * Math.max(1, 1 / aspect);
  return {
    width,
    height,
    left: clamp(x * width - 0.5, 0, width - 1),
    top: clamp(y * height - 0.5, 0, height - 1),
  };
}

export function cropStyle(frame) {
  return {
    width: frame.width * 100 + "%",
    height: frame.height * 100 + "%",
    left: -frame.left * 100 + "%",
    top: -frame.top * 100 + "%",
  };
}

export function originalPhotoUrl(url) {
  return url?.replace(/^(.*\/posts\/revival-[a-z0-9-]+)\/[^/?#]+(?:\?[^#]*)?$/i, "$1/full.jpg");
}
