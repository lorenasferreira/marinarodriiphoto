import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "./PhotoZoom.css";

export default function PhotoZoom({ image, alt, onSwipe }) {
  const { t } = useTranslation();
  const stage = useRef(null);
  const touch = useRef(null);
  const [zoom, setZoom] = useState(1);

  function changeZoom(step) {
    setZoom(value => Math.max(1, Math.min(3, value + step)));
  }

  useLayoutEffect(() => {
    const viewport = stage.current;
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
  }, [zoom]);

  function startSwipe(event) {
    touch.current = zoom === 1 && event.touches.length === 1 ? event.touches[0] : null;
  }

  function endSwipe(event) {
    const start = touch.current;
    touch.current = null;
    if (!start || zoom !== 1) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
  }

  return <div className="photo-viewer"
    style={{ "--zoom": zoom, "--photo-ratio": image.width / image.height, "--photo-width": `${image.width}px` }}>
    <div className="photo-stage" ref={stage} tabIndex={zoom > 1 ? 0 : undefined}
      onTouchStart={onSwipe && startSwipe} onTouchEnd={onSwipe && endSwipe}
      onTouchCancel={onSwipe && (() => { touch.current = null; })}>
      <img src={image.src} srcSet={image.srcSet} sizes={image.srcSet ? `${Math.ceil(100 * zoom)}vw` : undefined}
        alt={alt} width={image.width} height={image.height} decoding="async" />
    </div>
    <div className="photo-zoom">
      <button type="button" onClick={() => changeZoom(-0.5)} aria-disabled={zoom === 1} aria-label={t("gallery.zoomOut")}>−</button>
      <button type="button" onClick={() => changeZoom(0.5)} aria-disabled={zoom === 3} aria-label={t("gallery.zoomIn")}>+</button>
    </div>
  </div>;
}
