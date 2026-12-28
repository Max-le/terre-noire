import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './icons';

/** Fenêtre centrée. Le navigateur y garde le focus et rend le reste inerte. */
export function Dialog(props: {
  title: string;
  wide?: boolean;
  onClose?: () => void;
  children: ComponentChildren;
  testId?: string;
  /** Image en tête de fenêtre. */
  banner?: string;
  mood?: 'won' | 'lost';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} class={`sheet dialog ${props.wide ? 'wide' : ''} ${props.mood ?? ''}`} data-testid={props.testId} aria-label={props.title}
      onCancel={(e) => { e.preventDefault(); props.onClose?.(); }}>
      <div class="dialog-body">
        {props.banner && <img class="banner" src={props.banner} alt="" />}
        <header>
          <h2>{props.title}</h2>
          {props.onClose && <button type="button" class="icon-button" aria-label="Fermer" title="Fermer (Échap)" onClick={props.onClose}><Icon.close /></button>}
        </header>
        {props.children}
      </div>
    </dialog>
  );
}
