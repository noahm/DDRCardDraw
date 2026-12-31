import { useCallback, useEffect, useRef, useState } from "react";

/** long enough to swallow typing and a held arrow key, short enough to feel live */
const COMMIT_DELAY = 400;

/**
 * Holds an edit locally until it settles, then commits it once.
 *
 * Anything in shared state goes out to the whole room as an action per
 * dispatch, so an input that dispatches on every change sends a message per
 * keystroke. Edits made through here are committed once they pause, or right
 * away on `flush` (call it on blur) or unmount, so nothing typed is lost.
 *
 * @returns the uncommitted edit, if there is one, along with functions to
 * change it and to commit it immediately
 */
export function useBufferedEdit<T>(commit: (edit: T) => void) {
  const [edit, setEditState] = useState<T>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The commit is kept with the edit it was made alongside, so an edit always
  // lands on whatever was being edited at the time.
  const pending = useRef<{ edit: T; commit: (edit: T) => void }>(undefined);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const settled = pending.current;
    if (!settled) return;
    pending.current = undefined;
    // commit first, so the old shared value never shows between the two
    settled.commit(settled.edit);
    setEditState(undefined);
  }, []);

  const setEdit = useCallback(
    (update: (prev: T | undefined) => T) => {
      const next = update(pending.current?.edit);
      pending.current = { edit: next, commit };
      setEditState(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, COMMIT_DELAY);
    },
    [commit, flush],
  );

  useEffect(() => flush, [flush]);

  return { edit, setEdit, flush };
}
