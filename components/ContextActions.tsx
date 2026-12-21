import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import './contextActions.css';

export type ContextPosition = { x: number; y: number; trigger: HTMLElement };
export type ContextAction = { label: string; run: () => void; disabled?: boolean; destructive?: boolean; checked?: boolean };

export function contextPosition(event: MouseEvent<HTMLElement>): ContextPosition {
  event.preventDefault();
  const trigger = event.target instanceof HTMLElement && event.target.closest('a, button') instanceof HTMLElement
    ? event.target.closest<HTMLElement>('a, button') ?? event.currentTarget : event.currentTarget;
  const bounds = trigger.getBoundingClientRect();
  return {
    x: event.clientX || bounds.left,
    y: event.clientY || bounds.bottom,
    trigger,
  };
}

export default function ContextActions({ position, label, actions, onDismiss }: {
  position: ContextPosition;
  label: string;
  actions: ContextAction[];
  onDismiss: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    element.showPopover();
    const { width, height } = element.getBoundingClientRect();
    element.style.left = `${Math.max(8, Math.min(position.x, innerWidth - width - 8))}px`;
    element.style.top = `${Math.max(8, Math.min(position.y, innerHeight - height - 8))}px`;
    const selected = element.querySelector<HTMLButtonElement>('button[aria-checked="true"]:not(:disabled)');
    (selected ?? element.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? element).focus();
  }, [position]);

  function close() {
    menu.current?.hidePopover();
    if (position.trigger.isConnected) position.trigger.focus({ preventScroll: true });
    onDismiss();
  }

  return <div ref={menu} className="contextActions" popover="auto" role="menu" aria-label={label} tabIndex={-1}
    onToggle={event => { if (event.newState === 'closed') onDismiss(); }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      if (!buttons.length) return;
      event.preventDefault();
      const index = buttons.findIndex(button => button === event.target);
      const last = buttons.length - 1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last :
        event.key === 'ArrowDown' ? (index + 1) % buttons.length : index <= 0 ? last : index - 1;
      buttons[next].focus();
    }}>
    {actions.map((action, index) => <button key={index} role={action.checked === undefined ? 'menuitem' : 'menuitemradio'}
      type="button" disabled={action.disabled} aria-checked={action.checked}
      data-destructive={action.destructive || undefined} onClick={() => { close(); action.run(); }}>
      <span>{action.label}</span>{action.checked && <span aria-hidden="true">✓</span>}
    </button>)}
  </div>;
}
