// Acordes: leitura, transposição com grafia correta (b/#), alinhamento preservado e detecção de tom.

const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const IDX = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, Fb: 4, "E#": 5, F: 5, "F#": 6, Gb: 6,
  G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11, Cb: 11, "B#": 0
};

const CHORD_RE =
  /^([A-G][#b]?)((?:maj|min|dim|aug|sus|add|alt|m|M|\+|°|ø|-|[#b]?\d+|\([^)\s]+\))*)(?:\/([A-G][#b]?))?$/;
const FILL = /^(\||\|\||\/|-|–|%|\(?x\d+\)?|N\.?C\.?)$/i;

const mod12 = (n) => ((n % 12) + 12) % 12;
const noteName = (i, flats) => (flats ? FLATS : SHARPS)[mod12(i)];

export const parseChord = (tok) => {
  const m = CHORD_RE.exec(tok || "");
  return m ? { root: m[1], suffix: m[2] || "", bass: m[3] || null } : null;
};
export const isChord = (tok) => CHORD_RE.test(tok || "");

export function isChordLine(line) {
  const t = (line || "").trim();
  if (!t) return false;
  let chords = 0;
  for (const tok of t.split(/\s+/)) {
    if (isChord(tok)) chords++;
    else if (!FILL.test(tok)) return false;
  }
  return chords > 0;
}

export function transposeChord(tok, semi, flats = false) {
  const p = parseChord(tok);
  if (!p) return tok;
  const bass = p.bass ? "/" + noteName(IDX[p.bass] + semi, flats) : "";
  return noteName(IDX[p.root] + semi, flats) + p.suffix + bass;
}

// Reescreve a linha de acordes mantendo cada acorde na sua coluna (empurra só quando falta espaço).
export function transposeChordLine(line, semi, flats = false) {
  let out = "";
  for (const m of line.matchAll(/\S+/g)) {
    const txt = isChord(m[0]) ? transposeChord(m[0], semi, flats) : m[0];
    const target = Math.max(m.index, out.length ? out.length + 1 : 0);
    out += " ".repeat(target - out.length) + txt;
  }
  return out;
}

export const transposeSlide = (text, semi, flats = false) =>
  (text || "").split("\n").map((l) => (isChordLine(l) ? transposeChordLine(l, semi, flats) : l)).join("\n");

export const transposeInline = (text, semi, flats = false) =>
  (text || "").replace(/\[([^\]\s]+)\]/g, (m, c) => (isChord(c) ? `[${transposeChord(c, semi, flats)}]` : m));

// ---- Tons ----
const FLAT_MAJ = new Set([5, 10, 3, 8, 1, 6]); // F Bb Eb Ab Db Gb
const FLAT_MIN = new Set([2, 7, 0, 5, 10, 3]); // Dm Gm Cm Fm Bbm Ebm
const isMinorSuffix = (s) => /^(m(?!aj)|min|-)/.test(s || "");

export function keyPrefersFlats(key) {
  const p = parseChord(key);
  if (!p) return false;
  if (p.root.endsWith("b")) return true;
  if (p.root.endsWith("#")) return false;
  return (isMinorSuffix(p.suffix) ? FLAT_MIN : FLAT_MAJ).has(IDX[p.root]);
}

export function transposeKey(key, semi) {
  const p = parseChord(key);
  if (!p) return key;
  const idx = mod12(IDX[p.root] + semi);
  const flats = (isMinorSuffix(p.suffix) ? FLAT_MIN : FLAT_MAJ).has(idx);
  return noteName(idx, flats) + p.suffix;
}

// Diferença em semitons (de -5 a +6) entre dois tons
export function semitoneDiff(from, to) {
  const a = parseChord(from), b = parseChord(to);
  if (!a || !b) return 0;
  const d = mod12(IDX[b.root] - IDX[a.root]);
  return d > 6 ? d - 12 : d;
}

export const KEYS = ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

// Acordes diatônicos do tom, para a paleta do editor
export function diatonicChords(key) {
  const p = parseChord(key);
  if (!p) return [];
  const minor = isMinorSuffix(p.suffix);
  const flats = keyPrefersFlats(key);
  const degrees = minor
    ? [[0, "m"], [3, ""], [5, "m"], [7, "m"], [7, ""], [8, ""], [10, ""]]
    : [[0, ""], [2, "m"], [4, "m"], [5, ""], [7, ""], [7, "7"], [9, "m"]];
  const base = IDX[p.root];
  return [...new Set(degrees.map(([i, q]) => noteName(base + i, flats) + q))];
}

// Chuta o tom a partir dos acordes de uma lista de slides (cifra acima da letra)
export function guessKey(slides) {
  const chords = [];
  for (const s of slides || [])
    for (const line of s.split("\n"))
      if (isChordLine(line)) line.trim().split(/\s+/).forEach((t) => isChord(t) && chords.push(parseChord(t)));
  if (!chords.length) return null;
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  let best = null;
  for (let t = 0; t < 12; t++)
    for (const minor of [false, true]) {
      const scale = minor ? MIN : MAJ;
      let score = 0;
      for (const c of chords) {
        const r = mod12(IDX[c.root] - t);
        if (scale.includes(r)) score += 1;
        if (r === 0 && isMinorSuffix(c.suffix) === minor) score += 1;
      }
      const first = chords[0], last = chords[chords.length - 1];
      if (IDX[last.root] === t && isMinorSuffix(last.suffix) === minor) score += 3;
      if (IDX[first.root] === t && isMinorSuffix(first.suffix) === minor) score += 2;
      if (!best || score > best.score) best = { t, minor, score };
    }
  const flats = best.minor ? FLAT_MIN.has(best.t) : FLAT_MAJ.has(best.t);
  return noteName(best.t, flats) + (best.minor ? "m" : "");
}
