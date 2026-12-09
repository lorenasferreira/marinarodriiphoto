import { useLayoutEffect, useRef, useState } from "react";

export default function PhotoPreview({ photo, onClose }) {
  const [zoom, setZoom] = useState(1);
  const dialog = useRef(null);
  const viewport = useRef(null);
  const center = useRef({ x: 0.5, y: 0.5 });
  const drag = useRef(null);

  useLayoutEffect(() => {
    const modal = dialog.current;
    const trigger = document.activeElement;
    modal.showModal();
    return () => {
      modal.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const view = viewport.current;
    view.scrollLeft = center.current.x * view.scrollWidth - view.clientWidth / 2;
    view.scrollTop = center.current.y * view.scrollHeight - view.clientHeight / 2;
  }, [zoom]);

  function changeZoom(value) {
    const view = viewport.current;
    center.current = {
      x: (view.scrollLeft + view.clientWidth / 2) / view.scrollWidth,
      y: (view.scrollTop + view.clientHeight / 2) / view.scrollHeight,
    };
    setZoom(Math.min(4, Math.max(1, value)));
  }

  return <dialog ref={dialog} className="admin-image-dialog" aria-label="Visualização da foto"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="admin-preview-toolbar">
      <button type="button" autoFocus onClick={onClose}>Fechar<span className="admin-preview-close-label"> visualização</span></button>
      <div role="group" aria-label="Zoom da foto">
        <button type="button" aria-label="Reduzir zoom" aria-disabled={zoom === 1} onClick={() => changeZoom(zoom - 0.5)}>−</button>
        <button type="button" aria-label="Restaurar zoom" onClick={() => changeZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button type="button" aria-label="Aumentar zoom" aria-disabled={zoom === 4} onClick={() => changeZoom(zoom + 0.5)}>+</button>
      </div>
    </div>
    <div ref={viewport} className={`admin-preview-viewport${zoom > 1 ? " is-zoomed" : ""}`}
      tabIndex={0} role="region" aria-label="Fotografia. Quando ampliada, use as setas ou arraste para mover."
      onPointerDown={event => {
        if (zoom === 1 || event.pointerType !== "mouse" || event.button !== 0) return;
        drag.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        if (!drag.current) return;
        event.currentTarget.scrollBy(drag.current.x - event.clientX, drag.current.y - event.clientY);
        drag.current = { x: event.clientX, y: event.clientY };
      }}
      onLostPointerCapture={() => { drag.current = null; }}>
      <img src={zoom > 1 ? photo.originalUrl || photo.imageUrl : photo.imageUrl} draggable={false}
        srcSet={zoom === 1 && photo.responsiveUrls?.length ? photo.responsiveUrls.map(source => `${source.url} ${source.width}w`).join(", ") : undefined}
        sizes="90vw" alt={photo.altText || photo.originalFilename} style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }} />
    </div>
    {photo.cloudinaryPublicId && <a href={photo.originalUrl} target="_blank" rel="noreferrer">Abrir arquivo armazenado</a>}
  </dialog>;
}
