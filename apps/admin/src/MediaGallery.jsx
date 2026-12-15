import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Crop, Ellipsis, GripVertical, X } from "lucide-react";
import { PhotoCrop } from "./PhotoCrop.jsx";
import { DropdownMenu } from "radix-ui";
import { MediaThumbnail, MediaPreview } from "./MediaPreview.jsx";
import { assetName, orderGallery } from "./media-model.js";

function GalleryActions({ asset, index, locked, move, last, remove }) {
  const [trigger, setTrigger] = useState(null);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={"Actions for attachment " + (index + 1)}
          disabled={locked}
          ref={setTrigger}
        >
          <Ellipsis size={19} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={trigger?.closest(".i-remember-admin")}>
        <DropdownMenu.Content
          className="admin-memory-actions gallery-actions"
          align="end"
          sideOffset={4}
          collisionPadding={12}
        >
          <DropdownMenu.Item onSelect={() => move(index, index - 1)} disabled={index === 0}>
            <ArrowUp size={16} />
            Move earlier
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => move(index, index + 1)} disabled={last}>
            <ArrowDown size={16} />
            Move later
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={remove}>
            <X size={16} />
            Remove from memory
          </DropdownMenu.Item>
          <DropdownMenu.Label>{assetName(asset)} stays in the library.</DropdownMenu.Label>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function MediaGallery({ attachments, onChange, locked }) {
  const [preview, setPreview] = useState(null);
  const [cropping, setCropping] = useState(null);
  const [drop, setDrop] = useState(null);
  const grid = useRef(null);
  function move(index, destination) {
    if (locked || destination == null || destination === index) return;
    const next = [...attachments];
    const [asset] = next.splice(index, 1);
    next.splice(destination, 0, asset);
    onChange(orderGallery(next));
  }
  function target(event) {
    const node = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest("[data-gallery-index]");
    return node && grid.current.contains(node) ? Number(node.dataset.galleryIndex) : null;
  }
  return (
    <>
      <ol className="media-gallery" ref={grid}>
        {attachments.map((asset, index) => (
          <li key={asset.id || asset.url} data-gallery-index={index} data-drop={index === drop}>
            <button
              type="button"
              aria-label={"Preview " + assetName(asset)}
              onClick={() => setPreview(asset)}
            >
              <MediaThumbnail asset={asset} card cover={index === 0} />
            </button>
            <div className="media-gallery-actions">
              {attachments.length > 1 && (
                <button
                  type="button"
                  className="media-drag"
                  aria-label={"Reorder attachment " + (index + 1)}
                  title="Drag to reorder or use the arrow keys"
                  disabled={locked}
                  onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDrop(index);
                  }}
                  onPointerMove={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId))
                      setDrop(target(event));
                  }}
                  onPointerUp={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId))
                      move(index, target(event));
                    setDrop(null);
                  }}
                  onLostPointerCapture={() => setDrop(null)}
                  onKeyDown={(event) => {
                    const delta = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[
                      event.key
                    ];
                    if (!delta) return;
                    event.preventDefault();
                    const end = index + delta;
                    if (end >= 0 && end < attachments.length) move(index, end);
                  }}
                >
                  <GripVertical size={16} />
                </button>
              )}
              <span>{assetName(asset)}</span>
              {asset.type?.startsWith("image/") && (
                <button
                  type="button"
                  className="gallery-crop"
                  disabled={locked}
                  aria-label={"Crop photo " + (index + 1)}
                  title="Crop photo"
                  onClick={() => setCropping(index)}
                >
                  <Crop size={16} />
                </button>
              )}
              <GalleryActions
                {...{ asset, index, locked, move }}
                last={index === attachments.length - 1}
                remove={() => onChange(orderGallery(attachments.filter((_, i) => i !== index)))}
              />
            </div>
          </li>
        ))}
      </ol>
      {preview && <MediaPreview asset={preview} onClose={() => setPreview(null)} />}
      {cropping !== null && attachments[cropping] && (
        <PhotoCrop
          asset={attachments[cropping]}
          locked={locked}
          onClose={() => setCropping(null)}
          onApply={(cardCrop) => {
            onChange(
              attachments.map((item, i) =>
                i === cropping ? { ...item, metadata: { ...item.metadata, cardCrop } } : item,
              ),
            );
            setCropping(null);
          }}
        />
      )}
    </>
  );
}
