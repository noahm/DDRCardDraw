import { startTransition, useEffect, useState } from "react";

const STEP = 48;

/**
 * How many items of a long list to render so far. Starts at none, so whatever
 * leads to the list can respond at once, then grows in steps that each leave
 * room for input to be handled in between.
 *
 * It only ever grows: once shown, a list that changes shouldn't collapse under
 * whoever is scrolled partway down it.
 */
export function useGradualCount(total: number) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count < total) {
      startTransition(() => setCount(count + STEP));
    }
  }, [count, total]);
  return count;
}
