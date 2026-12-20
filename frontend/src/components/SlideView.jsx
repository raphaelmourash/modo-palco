import { useRef } from "react";
import useFitText from "../hooks/useFitText";
import ChordText from "./ChordText";

// Mostra o slide ocupando toda a área disponível; com autoFit a fonte encolhe até caber (nada é cortado).
export default function SlideView({ text, showChords, fontMax, autoFit, twoCols, light }) {
  const ref = useRef(null);
  const size = useFitText(ref, { max: fontMax, min: 14, enabled: autoFit, deps: [text, showChords, twoCols] });
  return (
    <div
      ref={ref}
      style={{ fontSize: `${size}px`, lineHeight: 1.3 }}
      className={`flex-1 min-h-0 overflow-hidden ${twoCols ? "lg:columns-2 lg:gap-16 [column-fill:auto]" : ""}`}
    >
      <ChordText text={text} showChords={showChords} light={light} />
    </div>
  );
}
