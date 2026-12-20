import { isChordLine } from "../utils/chords";

// Renderiza um trecho de cifra (acordes acima da letra) em monoespaçada, para manter o alinhamento.
export default function ChordText({ text, showChords = true, light = false }) {
  return (
    <>
      {(text || "").split("\n").map((line, i) => {
        if (isChordLine(line)) {
          if (!showChords) return null;
          return (
            <pre key={i} className={`m-0 font-mono font-bold whitespace-pre-wrap break-inside-avoid ${light ? "text-red-800" : "text-amber-300"}`}>
              {line}
            </pre>
          );
        }
        if (!line.trim()) return <div key={i} style={{ height: "0.6em" }} aria-hidden />;
        return (
          <pre key={i} className="m-0 font-mono font-medium whitespace-pre-wrap break-inside-avoid">
            {line}
          </pre>
        );
      })}
    </>
  );
}
