import { useState } from "react";
import { Search, ClipboardPaste, Loader2 } from "lucide-react";
import { Modal, ErrorBanner } from "./ui";
import { parseImported, lyricsToSlides } from "../utils/songFormat";
import { searchLyrics, errorMessage } from "../services/api";

const FORMAT_LABEL = { chordpro: "ChordPro (acordes entre colchetes)", cifra: "cifra com acordes acima da letra", letra: "letra pura (sem acordes)" };

export default function ImportDialog({ onClose, onApply, hasContent }) {
  const [tab, setTab] = useState("paste");
  const [raw, setRaw] = useState("");
  const [append, setAppend] = useState(false);
  const parsed = raw.trim() ? parseImported(raw) : null;

  const [q, setQ] = useState("");
  const [artist, setArtist] = useState("");
  const [provider, setProvider] = useState("lrclib");
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (e) => {
    e.preventDefault();
    setBusy(true); setError(""); setResults(null);
    try { setResults(await searchLyrics({ q: q.trim(), provider, artist: artist.trim() || undefined })); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };

  const tabBtn = (id, Icon, text) => (
    <button type="button" onClick={() => setTab(id)} className={`btn btn-sm gap-2 ${tab === id ? "btn-primary" : "btn-ghost"}`}><Icon size={15} /> {text}</button>
  );

  return (
    <Modal title="Importar cifra ou letra" onClose={onClose} wide>
      <div className="flex gap-2 mb-4">{tabBtn("paste", ClipboardPaste, "Colar cifra / letra")}{tabBtn("search", Search, "Buscar letra online")}</div>

      {tab === "paste" && (
        <div className="space-y-3">
          <p className="text-sm text-zinc-400">Cole uma cifra copiada de qualquer site (acordes acima da letra), um arquivo ChordPro ou só a letra. Depois é só ajustar no editor.</p>
          <textarea value={raw} onChange={(e) => setRaw(e.target.value)} rows={12} spellCheck={false} placeholder={"      D            Bm\nSanto, Santo, Santo\n..."} className="input !min-h-0 py-3 font-mono text-sm leading-snug" />
          {parsed && <p className="text-sm text-amber-400">Detectado: {FORMAT_LABEL[parsed.format]} · {parsed.slides.length} slide(s){parsed.meta.title ? ` · “${parsed.meta.title}”` : ""}</p>}
          {hasContent && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={append} onChange={(e) => setAppend(e.target.checked)} className="size-4 accent-amber-500" /> Adicionar ao final em vez de substituir o texto atual</label>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
            <button type="button" className="btn btn-primary" disabled={!parsed?.slides.length} onClick={() => { onApply({ meta: parsed.meta, slides: parsed.slides, source: parsed.format === "chordpro" ? "chordpro" : "paste" }, append); onClose(); }}>Usar no editor</button>
          </div>
        </div>
      )}

      {tab === "search" && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">Busca a <strong>letra</strong> em serviços abertos. Eles não trazem acordes: depois de importar, coloque os acordes no editor ou cole a cifra na outra aba. Letras costumam ter direitos autorais, então use conforme a permissão do seu grupo.</p>
          <form onSubmit={run} className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={provider === "lrclib" ? "Título ou artista" : "Título exato"} required minLength={2} />
            <button className="btn btn-primary" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Buscar</button>
            <div className="sm:col-span-2 flex flex-wrap gap-2">
              <select value={provider} onChange={(e) => setProvider(e.target.value)} className="input !w-auto">
                <option value="lrclib">LRCLIB (busca livre)</option>
                <option value="lyricsovh">lyrics.ovh (artista + título)</option>
              </select>
              {provider === "lyricsovh" && <input className="input !w-auto flex-1" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Artista" required />}
            </div>
          </form>
          <ErrorBanner>{error}</ErrorBanner>
          {results && !results.length && <p className="text-sm text-zinc-400">Nada encontrado. Tente outro termo ou cole a cifra manualmente.</p>}
          <ul className="space-y-2">
            {(results || []).map((r) => (
              <li key={`${r.provider}-${r.id}`} className="card p-3 flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate">{r.title}</div>
                  <div className="text-xs text-zinc-400 truncate">{r.artist}{r.album ? ` · ${r.album}` : ""}</div>
                  <div className="text-xs text-zinc-500 mt-1 line-clamp-2 whitespace-pre-line">{r.lyrics.split("\n").filter(Boolean).slice(0, 2).join("\n")}</div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { onApply({ meta: { title: r.title, artist: r.artist }, slides: lyricsToSlides(r.lyrics, 2), source: r.provider }, false); onClose(); }}>Usar letra</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
