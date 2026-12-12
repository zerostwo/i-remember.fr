import { useEffect, useRef, useState } from "react";
import { publicCardDocument } from "./public-card-document.js";
import "./memory-card.css";

// Keep the actual public breakpoints even in a narrow editor. Drafts cannot run scripts.
export function MemoryCard({ memory, settings }) {
  const [phone, setPhone] = useState(() => window.matchMedia("(max-width:760px)").matches);
  const [width, setWidth] = useState(0);
  const host = useRef(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  const frameWidth = phone ? 390 : 948;
  const frameHeight = phone ? 740 : 600;
  const scale = Math.min(1, width / frameWidth);
  return (
    <div className="card-viewport">
      <div className="preview-modes">
        <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>
          Desktop
        </button>
        <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>
          Phone
        </button>
      </div>
      <div ref={host} style={{ height: frameHeight * scale, overflow: "hidden" }}>
        <iframe
          className="songqi-public-card-preview"
          title="Public memory card preview"
          sandbox="allow-same-origin"
          style={{ width: frameWidth, height: frameHeight, transform: "scale(" + scale + ")" }}
          srcDoc={publicCardDocument(memory, settings)}
        />
      </div>
    </div>
  );
}
