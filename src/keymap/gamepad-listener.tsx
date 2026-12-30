import { useAtomValue } from "jotai";
import { useEffect, useRef } from "react";
import { activePadInputs, padInputKey, readPads } from "./gamepad";
import { PAD_INPUT_ATTR } from "../utils/card-nav";
import { perform } from "./panel-actions";
import {
  type Binding,
  ButtonId,
  capturingKeyAtom,
  type KeyMap,
  keyMapAtom,
  padBindings,
} from "./keymap.atoms";

/** how long a held direction waits before repeating, then how often */
const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 120;

const DIRECTIONS = new Set<ButtonId>(["up", "down", "left", "right"]);

/**
 * Polls connected gamepads for the inputs bound in the key map and acts on
 * each new press the way a mapped key would. Held directions repeat, like a
 * held arrow key. The loop only runs while a pad is connected; browsers don't
 * report a pad at all until a button on it has been pressed on this page.
 */
export function GamepadListener() {
  const keyMap = useAtomValue(keyMapAtom);
  const capturing = useAtomValue(capturingKeyAtom);
  const stateRef = useRef({ keyMap, capturing });
  useEffect(() => {
    stateRef.current = { keyMap, capturing };
  }, [keyMap, capturing]);

  useEffect(() => {
    if (typeof navigator.getGamepads !== "function") return;
    let frame = 0;
    /** inputs held as of the last frame: when they went down, last fired */
    const held = new Map<string, { since: number; fired: number }>();

    function press(binding: Binding, map: KeyMap) {
      document.documentElement.setAttribute(PAD_INPUT_ATTR, "");
      perform(binding, map);
    }
    function onPointerDown() {
      document.documentElement.removeAttribute(PAD_INPUT_ATTR);
    }

    function tick(now: number) {
      frame = 0;
      const pads = readPads();
      if (!pads.some((p) => p?.connected)) {
        held.clear();
        return; // resumes on the next gamepadconnected
      }
      const { keyMap, capturing } = stateRef.current;
      // Every visible window gets to read the pads, where key presses only
      // reach the focused one. Match that, so one press doesn't act in several.
      const listening = !capturing && document.hasFocus();
      const bound = new Map(
        padBindings(keyMap).map(({ input, binding }) => [
          padInputKey(input),
          binding,
        ]),
      );
      // Every held input is tracked, bound or not, so that one only fires
      // when it goes down: an input bound while it was being held (the press
      // that bound it in the settings) waits for its next press.
      const active = new Set(activePadInputs(pads).map(padInputKey));
      for (const key of held.keys()) {
        if (!active.has(key)) held.delete(key);
      }
      for (const key of active) {
        const binding = bound.get(key);
        const state = held.get(key);
        if (!state) {
          held.set(key, { since: now, fired: now });
          if (binding && listening) press(binding, keyMap);
        } else if (
          binding &&
          listening &&
          DIRECTIONS.has(binding.button) &&
          now - state.since > REPEAT_DELAY_MS &&
          now - state.fired > REPEAT_INTERVAL_MS
        ) {
          state.fired = now;
          press(binding, keyMap);
        }
      }
      frame = requestAnimationFrame(tick);
    }

    function start() {
      if (!frame) frame = requestAnimationFrame(tick);
    }
    window.addEventListener("gamepadconnected", start);
    window.addEventListener("pointerdown", onPointerDown);
    start();
    return () => {
      window.removeEventListener("gamepadconnected", start);
      window.removeEventListener("pointerdown", onPointerDown);
      onPointerDown();
      cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
