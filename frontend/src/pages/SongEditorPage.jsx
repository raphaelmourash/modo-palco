import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Save, FileInput, Wand2, ArrowDown, ArrowUp, SplitSquareVertical } from "lucide-react";
import { fetchSong, createSong, updateSong, errorMessage } from "../services/api";
import { Field, ErrorBanner } from "../components/ui";
import ImportDialog from "../components/ImportDialog";
import ChordText from "../components/ChordText";
import { KEYS, diatonicChords, guessKey, keyPrefersFlats, semitoneDiff, transposeKey } from "../utils/chords";
import { docToSlides, slidesToDoc, transposeDoc } from "../utils/songFormat";

const EMPTY = { title: "", artist: "", defaultKey: "C", defaultCapo: 0, bpm: "", source: "manual" };

export default function SongEditorPage() {
  const { id } = useParams();
  const isNew = id === "novo";
  const nav = useNavigate();
  const taRef = useRef(null);

  const [form, setForm] = useState(EMPTY);
  const [mode, setMode] = useState("inline"); // inline: [G]palavra · above: acordes acima da letra
  const [doc, setDoc] = useState("");
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [importing, setImporting] = useState(false);
  const [custom, setCustom] = useState("");

  useEffect(() => {
    if (isNew) return;
    fetchSong(id)
      .then((s) => {
        setForm({ title: s.title, artist: s.artist || "", defaultKey: s.defaultKey, defaultCapo: s.defaultCapo, bpm: s.bpm ?? "", source: s.source || "manual" });
        setDoc(slidesToDoc(s.slides, "inline"));
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const slides = useMemo(() => docToSlides(doc, mode), [doc, mode]);
  const edit = (patch) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };
  const setText = (t) => { setDoc(t); setDirty(true); };

  const switchMode = (m) => {
    if (m === mode) return;
    setDoc(slidesToDoc(docToSlides(doc, mode), m));
    setMode(m);
  };

  const transposeTo = (newKey) => {
    const semi = semitoneDiff(form.defaultKey, newKey);
    setDoc((d) => transposeDoc(d, mode, semi, keyPrefersFlats(newKey)));
    edit({ defaultKey: newKey });
  };
  const step = (d) => transposeTo(transposeKey(form.defaultKey, d));

  const insert = (text) => {
    const ta = taRef.current;
    const a = ta ? ta.selectionStart : doc.length, b = ta ? ta.selectionEnd : doc.length;
    setText(doc.slice(0, a) + text + doc.slice(b));
    requestAnimationFrame(() => { if (ta) { ta.focus(); ta.setSelectionRange(a + text.length, a + text.length); } });
  };

  const applyImport = ({ meta, slides: imported, source }, append) => {
    const detected = guessKey(imported);
    const nextDoc = slidesToDoc(imported, mode);
    setDoc(append && doc.trim() ? `${doc}\n---\n${nextDoc}` : nextDoc);
    setForm((f) => ({
      ...f,
      title: f.title || meta.title || "",
      artist: f.artist || meta.artist || "",
      defaultKey: !append || !doc.trim() ? meta.key || detected || f.defaultKey : f.defaultKey,
      defaultCapo: meta.capo ?? f.defaultCapo,
      source
    }));
    setDirty(true);
  };

  const save = async () => {
    setError("");
    if (!form.title.trim()) return setError("Informe o título do canto.");
    if (!slides.length) return setError("O canto precisa de pelo menos um slide com texto.");
    const body = {
      title: form.title.trim(), artist: form.artist.trim() || null, defaultKey: form.defaultKey,
      defaultCapo: Number(form.defaultCapo) || 0, bpm: form.bpm === "" ? null : Number(form.bpm), source: form.source, slides
    };
    setSaving(true);
    try {
      const saved = isNew ? await createSong(body) : await updateSong(id, body);
      setDirty(false);
      if (isNew) nav(`/cantos/${saved.id}`, { replace: true });
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };

  if (loading) return <p className="text-zinc-400">Carregando…</p>;
  const palette = diatonicChords(form.defaultKey);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/cantos" className="text-sm text-zinc-400 hover:text-zinc-100">← Cantos</Link>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={() => setImporting(true)}><FileInput size={17} /> Importar</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}><Save size={17} /> {saving ? "Salvando…" : dirty ? "Salvar" : "Salvo"}</button>
        </div>
      </div>
      <ErrorBanner>{error}</ErrorBanner>

      <section className="card p-4 sm:p-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_2fr_7rem_7rem_6rem]">
        <Field label="Título"><input className="input" value={form.title} onChange={(e) => edit({ title: e.target.value })} /></Field>
        <Field label="Artista / compositor"><input className="input" value={form.artist} onChange={(e) => edit({ artist: e.target.value })} /></Field>
        <Field label="Tom">
          <select className="input" value={form.defaultKey} onChange={(e) => transposeTo(e.target.value)}>
            {[...new Set([form.defaultKey, ...KEYS, ...KEYS.map((k) => k + "m")])].map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="Capo sugerido">
          <select className="input" value={form.defaultCapo} onChange={(e) => edit({ defaultCapo: Number(e.target.value) })}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => <option key={c} value={c}>{c === 0 ? "Sem" : `${c}ª casa`}</option>)}
          </select>
        </Field>
        <Field label="BPM"><input className="input" inputMode="numeric" value={form.bpm} onChange={(e) => edit({ bpm: e.target.value.replace(/\D/g, "") })} /></Field>
      </section>

      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-zinc-900 border border-zinc-800 p-1" role="group" aria-label="Formato de edição">
              <button type="button" onClick={() => switchMode("inline")} className={`btn btn-sm ${mode === "inline" ? "btn-primary" : "!bg-transparent text-zinc-300"}`}>Acordes na letra</button>
              <button type="button" onClick={() => switchMode("above")} className={`btn btn-sm ${mode === "above" ? "btn-primary" : "!bg-transparent text-zinc-300"}`}>Acordes acima</button>
            </div>
            <div className="ml-auto flex gap-1.5">
              <button className="btn btn-ghost btn-sm" onClick={() => step(-1)} title="Descer meio tom"><ArrowDown size={14} /> ½ tom</button>
              <button className="btn btn-ghost btn-sm" onClick={() => step(1)} title="Subir meio tom"><ArrowUp size={14} /> ½ tom</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { const k = guessKey(slides); k ? edit({ defaultKey: k }) : setError("Não encontrei acordes para detectar o tom."); }} title="Detectar tom pelos acordes"><Wand2 size={14} /> Detectar tom</button>
            </div>
          </div>

          {mode === "inline" && (
            <div className="card p-3">
              <div className="label">Clique para inserir no cursor</div>
              <div className="flex flex-wrap gap-1.5">
                {palette.map((c) => <button key={c} type="button" onClick={() => insert(`[${c}]`)} className="btn btn-ghost btn-sm !min-h-9 font-mono">{c}</button>)}
                <button type="button" onClick={() => insert("\n---\n")} className="btn btn-ghost btn-sm gap-1.5"><SplitSquareVertical size={14} /> Novo slide</button>
                <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) { insert(`[${custom.trim()}]`); setCustom(""); } }}>
                  <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="outro (F#m7)" className="input !min-h-9 !w-28 !text-sm font-mono" aria-label="Outro acorde" />
                </form>
              </div>
            </div>
          )}

          <textarea
            ref={taRef}
            value={doc}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            rows={22}
            placeholder={mode === "inline" ? "[D]Santo, [Bm]Santo, [G]Santo\n---\n(uma linha com --- separa os slides)" : "D        Bm      G\nSanto, Santo, Santo\n---\n(uma linha com --- separa os slides)"}
            className="input !min-h-0 py-3 font-mono text-sm leading-relaxed resize-y"
            aria-label="Texto da cifra"
          />
          <p className="text-xs text-zinc-500">Uma linha com <code>---</code> separa os slides. Ao trocar o tom, os acordes são reescritos e o alinhamento é mantido.</p>
        </section>

        <section className="space-y-3 lg:sticky lg:top-20">
          <h2 className="label !mb-0">Prévia · {slides.length} slide(s) · tom {form.defaultKey}</h2>
          <div className="grid gap-3 max-h-[75dvh] overflow-y-auto pr-1">
            {slides.map((s, i) => (
              <div key={i} className="card p-4 text-[15px] leading-snug overflow-x-auto"><div className="text-[10px] font-bold text-zinc-500 mb-2">SLIDE {i + 1}</div><ChordText text={s} /></div>
            ))}
            {!slides.length && <p className="text-sm text-zinc-500">A prévia aparece aqui enquanto você digita.</p>}
          </div>
        </section>
      </div>

      {importing && <ImportDialog onClose={() => setImporting(false)} onApply={applyImport} hasContent={!!doc.trim()} />}
    </div>
  );
}
