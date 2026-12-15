import { useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@i-remember/ui";
import { constrainCrop, cropFrame, cropStyle } from "../../../packages/content/src/card-crop.js";
import { v1AssetPreviewUrls } from "./v1-assets.js";
import { Modal } from "./WorkspaceDialog.jsx";

const center = { x: 0.5, y: 0.5, zoom: 1 };

export function PhotoCrop({ asset, onApply, onClose, locked }) {
  const [crop, setCrop] = useState(null);
  const [failed, setFailed] = useState(false);
  const drag = useRef(null);
  const frame = cropFrame(crop);
  const update = (change) => setCrop((current) => constrainCrop({ ...current, ...change }));
  function move(dx, dy) {
    update({ x: crop.x - dx / frame.width, y: crop.y - dy / frame.height });
  }
  const zoom = (value) => update({ zoom: Math.round(value * 100) / 100 });
  function load(event) {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    const initial = asset.metadata?.cardCrop || asset.metadata?.crop;
    const aspect = naturalWidth / naturalHeight;
    const restored = { ...initial, aspect };
    setCrop(constrainCrop(cropFrame(restored) ? restored : { ...center, aspect }));
  }
  return (
    <Modal
      open
      title="Crop photo"
      description="Drag to frame the square card. The full photo stays unchanged."
      onClose={onClose}
      className="photo-crop-dialog"
    >
      <div className="crop-body">
        <div
          className="crop-square"
          role="group"
          tabIndex={0}
          aria-label="Photo position. Use the arrow keys to move the photo."
          onPointerDown={(e) => {
            if (!frame || !e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, crop };
          }}
          onPointerMove={(e) => {
            const start = drag.current;
            if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const side = e.currentTarget.clientWidth;
            update({
              x: start.crop.x - (e.clientX - start.x) / (side * frame.width),
              y: start.crop.y - (e.clientY - start.y) / (side * frame.height),
            });
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onKeyDown={(e) => {
            if (!frame) return;
            const direction = {
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
            }[e.key];
            if (!direction) return;
            e.preventDefault();
            const step = e.shiftKey ? 0.1 : 0.01;
            move(direction[0] * step, direction[1] * step);
          }}
        >
          {failed ? (
            <span role="alert">The original photo could not be loaded.</span>
          ) : (
            <img
              src={v1AssetPreviewUrls(asset).preview}
              alt=""
              draggable={false}
              onLoad={load}
              onError={() => setFailed(true)}
              style={
                frame
                  ? { position: "absolute", maxWidth: "none", ...cropStyle(frame) }
                  : { visibility: "hidden" }
              }
            />
          )}
        </div>
        <div className="crop-scale">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={!frame || crop.zoom <= 1}
            onClick={() => zoom(crop.zoom - 0.1)}
          >
            <Minus size={16} />
          </button>
          <input
            aria-label="Photo zoom"
            type="range"
            min="1"
            max="4"
            step=".01"
            disabled={!frame}
            value={crop?.zoom || 1}
            onChange={(e) => zoom(e.target.valueAsNumber)}
          />
          <button
            type="button"
            aria-label="Zoom in"
            disabled={!frame || crop.zoom >= 4}
            onClick={() => zoom(crop.zoom + 0.1)}
          >
            <Plus size={16} />
          </button>
          <output>{Math.round((crop?.zoom || 1) * 100)}%</output>
        </div>
        <footer>
          <Button type="button" variant="ghost" disabled={!frame} onClick={() => update(center)}>
            <RotateCcw size={15} />
            Reset
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={!frame || locked || failed} onClick={() => onApply(crop)}>
            Apply crop
          </Button>
        </footer>
      </div>
    </Modal>
  );
}
