import { useRef } from 'react';

export default function ResizeHandle({ label, controls, width, min, max, edge, onResize }: {
  label: string;
  controls: string;
  width: number;
  min: number;
  max: number;
  edge: 'left' | 'right';
  onResize: (width: number) => void;
}) {
  const drag = useRef<{ pointer: number; x: number; width: number } | null>(null);
  const direction = edge === 'right' ? 1 : -1;
  const resize = (next: number) => onResize(Math.round(Math.min(max, Math.max(min, next))));

  return <div className={`desktopResizeHandle resize-${controls}`} role="separator" tabIndex={0}
    aria-label={label} aria-controls={controls} aria-orientation="vertical"
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={width}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointer: event.pointerId, x: event.clientX, width };
      event.preventDefault();
    }}
    onPointerMove={event => {
      const start = drag.current;
      if (start?.pointer === event.pointerId) resize(start.width + direction * (event.clientX - start.x));
    }}
    onLostPointerCapture={() => { drag.current = null; }}
    onKeyDown={event => {
      const step = event.shiftKey ? 32 : 8;
      const next = { ArrowLeft: width - step * direction, ArrowRight: width + step * direction, Home: min, End: max }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      resize(next);
    }}
  />;
}
