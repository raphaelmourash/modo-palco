// Conversões entre: cifra acima da letra (formato salvo), ChordPro inline ([G]palavra) e letra pura.
import { isChordLine, transposeInline, transposeSlide } from "./chords.js";

const SEP = /^[ \t]*---[ \t]*$/m;
const INLINE = /\[([^\]\s]+)\]/g;

export function overLyricsToChordPro(text) {
  const lines = (text || "").split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!isChordLine(line)) { out.push(line); continue; }
    const chords = [...line.matchAll(/\S+/g)].filter((m) => !/^[|/%–-]$/.test(m[0]));
    const next = lines[i + 1];
    if (next !== undefined && next.trim() && !isChordLine(next)) {
      let lyric = next;
      for (const m of [...chords].reverse()) {
        if (lyric.length < m.index) lyric = lyric.padEnd(m.index, " ");
        lyric = lyric.slice(0, m.index) + `[${m[0]}]` + lyric.slice(m.index);
      }
      out.push(lyric);
      i++;
    } else {
      out.push(chords.map((m) => `[${m[0]}]`).join(" "));
    }
  }
  return out.join("\n");
}

export function chordProToOverLyrics(text) {
  const out = [];
  for (const line of (text || "").split("\n")) {
    if (!INLINE.test(line)) { INLINE.lastIndex = 0; out.push(line); continue; }
    INLINE.lastIndex = 0;
    let lyric = "", chordLine = "", last = 0;
    for (const m of line.matchAll(INLINE)) {
      lyric += line.slice(last, m.index);
      last = m.index + m[0].length;
      const col = Math.max(lyric.length, chordLine.length ? chordLine.length + 1 : 0);
      chordLine += " ".repeat(col - chordLine.length) + m[1];
    }
    lyric += line.slice(last);
    out.push(chordLine);
    if (lyric.trim()) out.push(lyric.replace(/\s+$/, ""));
  }
  return out.join("\n");
}

// Documento do editor: slides separados por uma linha "---"
export function slidesToDoc(slides, mode) {
  const conv = mode === "inline" ? overLyricsToChordPro : (s) => s;
  return (slides || []).map((s) => conv(s)).join("\n---\n");
}
const splitDoc = (doc) => (doc || "").split(SEP).map((s) => s.replace(/^\n+/, "").replace(/\s+$/, ""));
export function docToSlides(doc, mode) {
  const conv = mode === "inline" ? chordProToOverLyrics : (s) => s;
  return splitDoc(doc).map(conv).filter((s) => s.trim());
}
export function transposeDoc(doc, mode, semi, flats) {
  return splitDoc(doc)
    .map((s) => (mode === "inline" ? transposeInline(s, semi, flats) : transposeSlide(s, semi, flats)))
    .join("\n---\n");
}

// Agrupa estrofes (separadas por linha em branco) em slides
export function lyricsToSlides(text, stanzasPerSlide = 2) {
  const stanzas = (text || "")
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((s) => s.replace(/\s+$/, "").replace(/^\n+/, ""))
    .filter((s) => s.trim());
  const slides = [];
  for (let i = 0; i < stanzas.length; i += stanzasPerSlide) slides.push(stanzas.slice(i, i + stanzasPerSlide).join("\n\n"));
  return slides;
}

// Lê texto colado: ChordPro (com {title:} e [C]), cifra acima da letra, ou letra pura.
export function parseImported(raw) {
  const text = (raw || "").replace(/\r/g, "");
  const meta = {};
  const body = [];
  for (const line of text.split("\n")) {
    const d = /^\{\s*(title|t|artist|subtitle|st|key|capo|comment|c)\s*:?\s*(.*?)\s*\}$/i.exec(line.trim());
    if (d) {
      const k = d[1].toLowerCase();
      if (k === "title" || k === "t") meta.title = d[2];
      else if (k === "artist" || k === "subtitle" || k === "st") meta.artist = d[2];
      else if (k === "key") meta.key = d[2];
      else if (k === "capo") meta.capo = Number(d[2]) || 0;
      else body.push(d[2]);
    } else if (/^\{.*\}$/.test(line.trim())) continue;
    else body.push(line);
  }
  const joined = body.join("\n");
  const isInline = INLINE.test(joined);
  INLINE.lastIndex = 0;
  const slides = lyricsToSlides(isInline ? chordProToOverLyrics(joined) : joined, 2);
  return { meta, slides, format: isInline ? "chordpro" : body.some(isChordLine) ? "cifra" : "letra" };
}

export function toChordProFile(song, slides) {
  const head = [`{title: ${song.title}}`];
  if (song.artist) head.push(`{artist: ${song.artist}}`);
  head.push(`{key: ${song.defaultKey}}`);
  return head.join("\n") + "\n\n" + slides.map(overLyricsToChordPro).join("\n\n") + "\n";
}
