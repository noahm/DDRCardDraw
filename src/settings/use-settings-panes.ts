import { useMediaQuery } from "../hooks/useMediaQuery";

/**
 * How many levels of settings fit side by side: the section list, the config
 * list, and the config itself. The routes are the same at every size; a
 * narrower window just shows fewer of the levels leading to the current one,
 * and links back up to the ones it leaves out.
 */
export function useSettingsPanes(): 1 | 2 | 3 {
  const fitsTwo = useMediaQuery("(min-width: 700px)");
  const fitsThree = useMediaQuery("(min-width: 1000px)");
  if (fitsThree) return 3;
  return fitsTwo ? 2 : 1;
}
