import { useRef, useState } from 'react';
import type { Workspace } from '../../services/workspaces';
import NavigationIcon from '../../components/NavigationIcon';

type Props = {
  count: number;
  workspaces: Workspace[];
  disabled: boolean;
  onManage: () => void;
  onSave: (name: string, destinationId: string) => Promise<boolean>;
};

export default function WindowSave({ count, workspaces, disabled, onManage, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const missing = !!destination && !workspaces.some(item => item.id === destination);
  const canSave = !disabled && count > 0 && !missing && (!!destination || !!name.trim());

  function close() {
    setOpen(false);
    setName('');
    setDestination('');
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return <section className="window" aria-label="Current window">
    <div className="windowHeading">
      <div>
        <h2>{count} web {count === 1 ? 'tab' : 'tabs'}</h2>
        <button className="pageLink" disabled={disabled} onClick={onManage} title="Select, organize, and review open tabs in the full page">
          Manage tabs <NavigationIcon name="external" />
        </button>
      </div>
      <button ref={trigger} aria-expanded={open} className={open ? '' : 'primary'}
        onClick={() => open ? close() : setOpen(true)} disabled={disabled || (!open && !count)}>
        {open ? 'Cancel' : 'Save window'}
      </button>
    </div>
    {open && <form onKeyDown={event => {
      if (event.key === 'Escape' && !disabled) close();
    }} onSubmit={async event => {
      event.preventDefault();
      if (canSave && await onSave(name.trim(), destination)) close();
    }}>
      {(workspaces.length > 0 || missing) && <select aria-label="Save to workspace" disabled={disabled} value={destination}
        onChange={event => setDestination(event.currentTarget.value)}>
        <option value="">New workspace</option>
        {missing && <option value={destination} disabled>Workspace no longer available</option>}
        {workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>}
      {!destination && <input autoFocus aria-label="Workspace name" placeholder="Workspace name" value={name}
        disabled={disabled} onChange={event => setName(event.currentTarget.value)} />}
      <button className="primary" disabled={!canSave}>{destination ? 'Add tabs' : 'Save tabs'}</button>
    </form>}
  </section>;
}
