import { useCallback, useState } from "react";

/** One level of undo for a removal: "Removed Math. Undo". */
export function useUndo() {
  const [last, setLast] = useState<{ label: string; restore: () => void } | null>(null);
  const push = useCallback((label: string, restore: () => void) => setLast({ label, restore }), []);
  const undo = useCallback(() => {
    last?.restore();
    setLast(null);
  }, [last]);
  const dismiss = useCallback(() => setLast(null), []);
  return { last, push, undo, dismiss };
}
export type Undo = ReturnType<typeof useUndo>;
