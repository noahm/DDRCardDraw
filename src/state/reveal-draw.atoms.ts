import { atom } from "jotai";

/**
 * A draw to bring into view. Whatever asks for this may do so before the draw
 * is on screen, or from another page entirely, so the request waits here until
 * the draw renders, picks it up, and clears it.
 */
export const revealDrawAtom = atom<{
  matchId: string;
  /** one set within the match, rather than the whole thing */
  setId?: string;
  /** also move keyboard focus to its first card */
  focus?: boolean;
} | null>(null);
