import { describe, it, expect } from "vitest";
import * as c from "../utils/chords";
import * as f from "../utils/songFormat";

describe("acordes", () => {
  it("reconhece acordes e rejeita palavras", () => {
    for (const ok of ["Em7", "A7sus4", "Bb", "D/F#", "Cadd9", "G#dim", "Dm7(b5)", "F#m"]) expect(c.isChord(ok)).toBe(true);
    for (const no of ["Bem", "Dó", "Senhor", "Amor", "em", "1"]) expect(c.isChord(no)).toBe(false);
    expect(c.isChordLine("Em      A7        D")).toBe(true);
    expect(c.isChordLine("Em nome do Pai")).toBe(false);
  });
  it("usa bemol ou sustenido conforme o tom", () => {
    expect(c.transposeKey("D", -4)).toBe("Bb");
    expect(c.transposeKey("G", -2)).toBe("F");
    expect(c.transposeKey("E", 1)).toBe("F");
    expect(c.transposeChord("C", 1, true)).toBe("Db");
    expect(c.transposeChord("Bm/A", 3)).toBe("Dm/C");
  });
  it("mantém o alinhamento ao transpor", () => {
    expect(c.transposeChordLine("C    G    Am", 1)).toBe("C#   G#   A#m");
    expect(c.transposeChordLine("C#   D", -1)).toBe("C    C#");
  });
  it("detecta o tom", () => {
    expect(c.guessKey(["D\nlá\nEm A7 D\nG D A7 D"])).toBe("D");
    expect(c.guessKey(["Am G F E\nAm"])).toBe("Am");
  });
});

describe("formatos", () => {
  const over = "D        Bm\nSanto, Santo\nEm       A\nSenhor Deus";
  it("ida e volta sem perder nada", () => {
    expect(f.chordProToOverLyrics(f.overLyricsToChordPro(over))).toBe(over);
  });
  it("transpor o documento várias vezes não acumula linhas em branco", () => {
    let doc = f.slidesToDoc(["D  Bm\nSanto Santo", "G\nx"], "inline");
    for (let i = 0; i < 3; i++) doc = f.transposeDoc(doc, "inline", 1, false);
    expect(f.docToSlides(doc, "inline")).toEqual(["F  Dm\nSanto Santo", "A#\nx"]);
  });
  it("lê ChordPro, cifra e letra pura", () => {
    expect(f.parseImported("{title: T}\n{key: G}\n[G]Amazing [C]grace").meta).toEqual({ title: "T", key: "G" });
    expect(f.parseImported("C   G\nOlá mundo").format).toBe("cifra");
    expect(f.parseImported("Primeira\nlinha\n\nSegunda\n\nTerceira").slides).toHaveLength(2);
  });
});
