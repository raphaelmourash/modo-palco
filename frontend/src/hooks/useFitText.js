import { useLayoutEffect, useState } from "react";

// Encontra o maior tamanho de fonte (entre min e max) em que o conteúdo cabe sem cortar.
export default function useFitText(ref, { max, min = 14, enabled = true, deps = [] }) {
  const [size, setSize] = useState(max);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!enabled) { setSize(max); return undefined; }
    const fit = () => {
      let lo = min, hi = max, best = min;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        el.style.fontSize = `${mid}px`;
        const fits = el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
        if (fits) { best = mid; lo = mid + 1; } else hi = mid - 1;
      }
      el.style.fontSize = `${best}px`;
      setSize(best);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [max, min, enabled, ...deps]);
  return size;
}
