import type { Undo } from "./useUndo";

export function UndoNote({ undo }: { undo: Undo }) {
  if (!undo.last) return <div role="status" aria-live="polite" className="sr-only" />;
  return (
    <div role="status" aria-live="polite" className="undo">
      <span>Removed {undo.last.label}.</span>
      <button type="button" className="link" onClick={undo.undo}>
        Undo
      </button>
      <button type="button" className="link muted" onClick={undo.dismiss} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
