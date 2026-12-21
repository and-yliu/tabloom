import { useState, type ReactNode } from 'react';
import ContextActions, { type ContextAction, type ContextPosition } from './ContextActions';

export default function ActionMenu({ label, children, actions, disabled, className }: {
  label: string;
  children: ReactNode;
  actions: ContextAction[];
  disabled?: boolean;
  className?: string;
}) {
  const [position, setPosition] = useState<ContextPosition | null>(null);
  function open(trigger: HTMLButtonElement) {
    const bounds = trigger.getBoundingClientRect();
    setPosition({ trigger, x: bounds.left, y: bounds.bottom + 4 });
  }
  return <>
    <button type="button" className={className} aria-label={label} title={label} aria-haspopup="menu" aria-expanded={!!position}
      disabled={disabled} onClick={event => {
        if (position) setPosition(null);
        else open(event.currentTarget);
      }} onKeyDown={event => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        open(event.currentTarget);
      }}>{children}</button>
    {position && <ContextActions position={position} label={label} actions={actions} onDismiss={() => setPosition(null)} />}
  </>;
}
