import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function previewPosition(index, from, to) {
  if (index === from) return to;
  if (from < index && index <= to) return index - 1;
  if (to <= index && index < from) return index + 1;
  return index;
}

export default function OrderGrid({ items, label, disabled, onMove, canMove, gallery }) {
  const drag = useRef(null);
  const [preview, setPreview] = useState(null);
  useEffect(() => () => window.cancelAnimationFrame(drag.current?.frame), []);

  function resetDrag() {
    window.cancelAnimationFrame(drag.current?.frame);
    drag.current = null;
    setPreview(null);
  }

  function destination(active, x, y) {
    const bounds = active.grid.getBoundingClientRect();
    const position = active.slots.findIndex(slot => x >= bounds.left + slot.x && x <= bounds.left + slot.x + slot.width
      && y >= bounds.top + slot.y && y <= bounds.top + slot.y + slot.height);
    return position >= 0 && canMove(active.index, position) ? position : active.index;
  }

  function paint(active) {
    const { x, y } = active.point;
    setPreview({
      from: active.index, to: destination(active, x, y), slots: active.slots, ghost: active.ghost,
      x: x - active.offsetX, y: y - active.offsetY,
    });
  }

  function scrollWhileDragging() {
    const active = drag.current;
    if (!active) return;
    const edge = 55;
    const direction = active.point.y < edge ? -1 : active.point.y > window.innerHeight - edge ? 1 : 0;
    if (direction) {
      window.scrollBy(0, direction * 12);
      paint(active);
    }
    active.frame = window.requestAnimationFrame(scrollWhileDragging);
  }

  function begin(event, index) {
    if (event.button !== 0 || drag.current) return;
    const handle = event.currentTarget;
    const grid = handle.closest("ol");
    const bounds = grid.getBoundingClientRect();
    const tile = handle.parentElement.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    const thumbnail = handle.parentElement.querySelector("img");
    const active = {
      index, grid, pointerId: event.pointerId, point: { x, y },
      offsetX: x - tile.left, offsetY: y - tile.top,
      ghost: { width: tile.width, height: tile.height, image: thumbnail?.currentSrc || items[index].image, title: items[index].title },
      slots: [...grid.children].map(element => {
        const box = element.getBoundingClientRect();
        return { x: box.left - bounds.left, y: box.top - bounds.top, width: box.width, height: box.height };
      }),
    };
    drag.current = active;
    handle.setPointerCapture(event.pointerId);
    active.frame = window.requestAnimationFrame(scrollWhileDragging);
    paint(active);
  }

  function finish(event) {
    const active = drag.current;
    if (active?.pointerId !== event.pointerId) return;
    const to = destination(active, event.clientX, event.clientY);
    resetDrag();
    onMove(active.index, to);
  }

  return <><ol className={gallery ? "admin-order-grid admin-live-gallery" : "admin-order-grid"} aria-label={label} data-dragging={preview ? "" : undefined}>
    {items.map(({ id, title, image, altText }, index) => {
      const position = preview ? previewPosition(index, preview.from, preview.to) : index;
      const slot = preview?.slots[index];
      const next = preview?.slots[position];
      const source = preview?.from === index;
      return <li key={id} data-order-position={index}
        className={source ? "is-drag-source" : undefined}
        style={slot && next ? { transform: `translate(${next.x - slot.x}px, ${next.y - slot.y}px)` } : undefined}>
        <div className="admin-order-image">
          {image && <img src={image} alt={altText || ""} loading="lazy" draggable={false} />}
          <button type="button" className="admin-drag-handle" tabIndex={-1} disabled={disabled}
            aria-label={`Arrastar ${title}`} onPointerDown={event => begin(event, index)}
            onPointerMove={event => {
              const active = drag.current;
              if (active?.pointerId !== event.pointerId) return;
              active.point = { x: event.clientX, y: event.clientY };
              paint(active);
            }} onPointerUp={finish} onPointerCancel={resetDrag} onLostPointerCapture={resetDrag}>
            <span aria-hidden="true">⠿</span>
          </button>
          <span className="admin-order-number" aria-hidden="true">{position + 1}</span>
        </div>
        <div className="admin-order-caption">
          <span className="admin-order-label">{title}</span>
          <div className="admin-order-controls">
            <button type="button" aria-label={`Mover ${title} para antes`} disabled={disabled || index === 0}
              onClick={() => onMove(index, index - 1)}>←</button>
            <button type="button" aria-label={`Mover ${title} para depois`} disabled={disabled || index === items.length - 1}
              onClick={() => onMove(index, index + 1)}>→</button>
            <input key={index} type="number" min="1" max={items.length} defaultValue={index + 1}
              aria-label={`Posição de ${title}`} disabled={disabled}
              onKeyDown={event => {
                if (event.key === "Enter") event.currentTarget.blur();
                if (event.key === "Escape") event.currentTarget.value = index + 1;
              }}
              onBlur={event => {
                const position = event.currentTarget.valueAsNumber;
                if (Number.isInteger(position) && position >= 1 && position <= items.length) onMove(index, position - 1);
                else event.currentTarget.value = index + 1;
              }} />
          </div>
        </div>
      </li>;
    })}
  </ol>
    {preview && createPortal(
      <div className="admin-drag-ghost" aria-hidden="true"
        style={{ left: preview.x, top: preview.y, width: preview.ghost.width, height: preview.ghost.height }}>
        {preview.ghost.image ? <img src={preview.ghost.image} alt="" draggable={false} /> : preview.ghost.title}
        <span className="admin-order-number">{preview.to + 1}</span>
      </div>, document.body)}
  </>;
}
