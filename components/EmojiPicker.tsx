import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './emojiPicker.css';

const EmojiCatalog = lazy(() => import('./EmojiCatalog'));

export default function EmojiPicker({ onPick, onClose }: {
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState<ShadowRoot>();
  const [pasted, setPasted] = useState<string>();
  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>('auto');

  useLayoutEffect(() => {
    const element = dialog.current!;
    const scheme = getComputedStyle(element).colorScheme;
    if (scheme === 'dark' || scheme === 'light') setTheme(scheme);
    // Keep the extension's form and button styles out of the picker's controls.
    const container = host.current!;
    setRoot(container.shadowRoot ?? container.attachShadow({ mode: 'open' }));
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog className="emojiPicker" ref={dialog} aria-label="Choose emoji"
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onKeyDown={event => event.stopPropagation()}
    onKeyDownCapture={event => {
      if (pasted && event.key === 'Enter' && event.nativeEvent.composedPath()[0] instanceof HTMLInputElement && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        onPick(pasted);
      }
    }}>
    <div className="emojiHeading">
      <strong>Choose emoji</strong>
      {pasted && <button type="button" className="primary" onClick={() => onPick(pasted)}>Use {pasted}</button>}
      <button type="button" className="emojiClose" aria-label="Close emoji picker" onClick={onClose}>×</button>
    </div>
    <div ref={host} />
    {root && createPortal(<Suspense fallback={<p role="status">Loading emoji…</p>}>
      <EmojiCatalog theme={theme} pasted={pasted} onPaste={setPasted} onPick={onPick} />
    </Suspense>, root)}
  </dialog>;
}
