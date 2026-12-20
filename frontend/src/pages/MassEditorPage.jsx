import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUp, ArrowDown, Trash2, Plus, Play, Search, Check } from "lucide-react";
import {fetchMassById, fetchSongs, updateMass, addMassItem, updateMassItem, removeMassItem, reorderMass, errorMessage, obterSugestoesLiturgicas, revisarLiturgiaMassa, fetchLiturgyContext} from "../services/api";
import { Field, ErrorBanner } from "../components/ui";
import { MOMENTS } from "../utils/liturgy";
import { KEYS } from "../utils/chords";

export default function MassEditorPage() {
  const { id } = useParams();
  const [mass, setMass] = useState(null);
  const [songs, setSongs] = useState([]);
  const [meta, setMeta] = useState({ title: "", date: "", notes: "" });
  const [metaSaved, setMetaSaved] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [moment, setMoment] = useState(MOMENTS[0]);
  const [liturgySuggestions, setLiturgySuggestions] = useState(null);
  const [liturgyReview, setLiturgyReview] = useState(null);
  const [liturgyLoading, setLiturgyLoading] = useState(false);

  const handleSugestoesLiturgicas = async () => {
    setError("");
    setLiturgyLoading(true);
    try {
      const data = await obterSugestoesLiturgicas(id, { data: meta.date || "2026-12-17" });
      setLiturgySuggestions(data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLiturgyLoading(false);
    }
  };

  const handleRevisarLiturgia = async () => {
    setError("");
    setLiturgyLoading(true);
    try {
      const data = await revisarLiturgiaMassa(id, { data: meta.date || "2026-12-17" });
      setLiturgyReview(data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLiturgyLoading(false);
    }
  };

  const reload = async () => {
    const m = await fetchMassById(id);
    setMass(m);
    setMeta({ title: m.title, date: m.date || "", notes: m.notes || "" });
  };
  useEffect(() => {
    Promise.all([reload(), fetchSongs().then(setSongs)]).catch((e) => setError(errorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const run = (fn) => async () => { try { setError(""); await fn(); } catch (e) { setError(errorMessage(e)); } };
  const items = mass?.items || [];

  const saveMeta = run(async () => {
    await updateMass(id, { title: meta.title, date: meta.date || null, notes: meta.notes || null });
    setMetaSaved(true);
    await reload();
  });
  const move = (idx, d) => run(async () => {
    const order = items.map((i) => i.id);
    [order[idx], order[idx + d]] = [order[idx + d], order[idx]];
    setMass(await reorderMass(id, order));
  })();
  const patchItem = (item, body) => run(async () => {
    await updateMassItem(item.id, body);
    setMass((m) => ({ ...m, items: m.items.map((i) => (i.id === item.id ? { ...i, ...body } : i)) }));
  })();
  const add = (song) => run(async () => { await addMassItem(id, { songId: song.id, moment }); await reload(); })();
  const remove = (item) => run(async () => { await removeMassItem(item.id); await reload(); })();

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    return songs.filter((s) => !t || s.title.toLowerCase().includes(t) || (s.artist || "").toLowerCase().includes(t)).slice(0, 30);
  }, [songs, q]);

  if (!mass) return <div>{error ? <ErrorBanner>{error}</ErrorBanner> : <p className="text-zinc-400">CarregandoÃ¢â‚¬Â¦</p>}</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="text-sm text-zinc-400 hover:text-zinc-100">Ã¢â€ Â Roteiros</Link>
        <Link to={`/palco/${id}`} className={`btn btn-primary ${!items.length ? "pointer-events-none opacity-40" : ""}`}><Play size={16} /> Abrir no palco</Link>
      </div>
      <ErrorBanner>{error}</ErrorBanner>

      <section className="card p-4 sm:p-5 grid gap-4 sm:grid-cols-[1fr_12rem]">
        <Field label="TÃƒÂ­tulo"><input className="input" value={meta.title} onChange={(e) => { setMeta({ ...meta, title: e.target.value }); setMetaSaved(false); }} /></Field>
        <Field label="Data"><input type="date" className="input" value={meta.date} onChange={(e) => { setMeta({ ...meta, date: e.target.value }); setMetaSaved(false); }} /></Field>
        <Field label="ObservaÃƒÂ§ÃƒÂµes" className="sm:col-span-2"><textarea rows={2} className="input !min-h-0 py-2.5" value={meta.notes} onChange={(e) => { setMeta({ ...meta, notes: e.target.value }); setMetaSaved(false); }} /></Field>
        <div className="sm:col-span-2 flex justify-end">
          <button className="btn btn-ghost btn-sm" disabled={metaSaved || !meta.title.trim()} onClick={saveMeta}>{metaSaved ? <><Check size={14} /> Salvo</> : "Salvar dados"}</button>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">Ordem dos cantos</h2>
        {!items.length && <p className="text-sm text-zinc-400">Ainda nÃƒÂ£o hÃƒÂ¡ cantos. Adicione abaixo.</p>}
        <ol className="grid gap-2">
          {items.map((item, idx) => (
            <li key={item.id} className="card p-3 sm:p-4 grid gap-3 sm:grid-cols-[auto_1fr_auto] items-center">
              <span className="hidden sm:grid place-items-center size-8 rounded-full bg-zinc-800 text-xs font-bold text-amber-400">{idx + 1}</span>
              <div className="min-w-0">
                <div className="font-bold truncate">{item.song?.title}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input list="momentos" className="input !min-h-9 !w-52 !text-sm" value={item.moment} onChange={(e) => setMass((m) => ({ ...m, items: m.items.map((i) => (i.id === item.id ? { ...i, moment: e.target.value } : i)) }))} onBlur={(e) => e.target.value.trim() && patchItem(item, { moment: e.target.value.trim() })} aria-label="Momento" />
                  <select className="input !min-h-9 !w-auto !text-sm" value={item.customKey || ""} onChange={(e) => patchItem(item, { customKey: e.target.value || null })} aria-label="Tom neste roteiro">
                    <option value="">Tom original ({item.song?.defaultKey})</option>
                    {KEYS.map((k) => <option key={k} value={k}>Tom {k}</option>)}
                  </select>
                  <select className="input !min-h-9 !w-auto !text-sm" value={item.customCapo ?? ""} onChange={(e) => patchItem(item, { customCapo: e.target.value === "" ? null : Number(e.target.value) })} aria-label="Capo">
                    <option value="">Capo padrÃƒÂ£o</option>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => <option key={c} value={c}>{c === 0 ? "Sem capo" : `Capo ${c}Ã‚Âª`}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex gap-1.5 justify-end">
                <button className="btn btn-ghost btn-sm" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Subir"><ArrowUp size={15} /></button>
                <button className="btn btn-ghost btn-sm" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} aria-label="Descer"><ArrowDown size={15} /></button>
                <Link to={`/cantos/${item.songId}`} className="btn btn-ghost btn-sm">Editar</Link>
                <button className="btn btn-danger btn-sm" onClick={() => remove(item)} aria-label="Remover do roteiro"><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ol>
        <datalist id="momentos">{MOMENTS.map((m) => <option key={m} value={m} />)}</datalist>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="text-lg font-bold mb-3">Adicionar canto</h2>
        <div className="grid gap-2 sm:grid-cols-[14rem_1fr] mb-3">
          <select className="input" value={moment} onChange={(e) => setMoment(e.target.value)} aria-label="Momento da celebraÃƒÂ§ÃƒÂ£o">{MOMENTS.map((m) => <option key={m}>{m}</option>)}</select>
          <div className="relative"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" /><input className="input !pl-10" placeholder="Buscar na biblioteca" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <ul className="grid gap-1.5 max-h-80 overflow-y-auto pr-1">
          {results.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-zinc-800/60">
              <div className="min-w-0 flex-1"><div className="font-semibold truncate">{s.title}</div><div className="text-xs text-zinc-500 truncate">{s.artist || "Ã¢â‚¬â€"} Ã‚Â· {s.defaultKey}</div></div>
              <button className="btn btn-primary btn-sm" onClick={() => add(s)}><Plus size={14} /> Adicionar</button>
            </li>
          ))}
          {!results.length && <li className="text-sm text-zinc-400 px-3 py-2">Nenhum canto. <Link to="/cantos/novo" className="text-amber-400 underline">Crie um novo</Link>.</li>}
        </ul>
      </section>
      <section className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Assistente LitÃƒÂºrgico</h2>
            <p className="text-xs text-zinc-400">Data de referÃƒÂªncia: {meta.date || "2026-12-17"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSugestoesLiturgicas} disabled={liturgyLoading}>
              {liturgyLoading ? "Carregando..." : "SugestÃƒÂµes LitÃƒÂºrgicas"}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleRevisarLiturgia} disabled={liturgyLoading}>
              {liturgyLoading ? "Revisando..." : "Revisar RepertÃƒÂ³rio"}
            </button>
          </div>
        </div>

        {liturgySuggestions && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-3 text-sm">
            <div className="font-semibold text-zinc-200">
              {liturgySuggestions.celebracao || "CelebraÃƒÂ§ÃƒÂ£o"} Ã¢â‚¬â€ {liturgySuggestions.data}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-zinc-300">SugestÃƒÂµes (Santo):</div>
              {Array.isArray(liturgySuggestions.sugestoes?.santo) && liturgySuggestions.sugestoes.santo.length > 0 ? (
                <ul className="space-y-2">
                  {liturgySuggestions.sugestoes.santo.map((item, idx) => {
                    const titulo = item?.musica?.titulo || item?.musica?.arquivo || item?.titulo || `SugestÃƒÂ£o ${idx + 1}`;
                    const pontos = typeof item?.pontos === "number" ? ` Ã‚Â· ${item.pontos} pts` : "";
                    const cifra = item?.musica?.chordpro || "";
                    return (
                      <li key={item?.musica?.id ?? idx} className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-2.5 space-y-1.5">
                        <div className="text-xs font-semibold text-amber-300">{titulo}{pontos}</div>
                        {cifra && (
                          <pre className="text-xs text-zinc-300 whitespace-pre-wrap overflow-x-auto">{cifra}</pre>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="text-xs text-zinc-400">Nenhuma sugestÃƒÂ£o cadastrada ainda.</div>
              )}
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-2.5 text-xs text-zinc-300 space-y-1.5">
              <div className="font-semibold text-zinc-200">Liturgia DiÃƒÂ¡ria</div>
              {liturgySuggestions.liturgia ? (
                <div className="space-y-1">
                  <div className="text-zinc-400">
                    Data: <span className="text-zinc-200">{liturgySuggestions.liturgia.data_extenso || liturgySuggestions.data}</span>
                    {liturgySuggestions.liturgia.tempo ? ` Ã‚Â· Tempo: ${liturgySuggestions.liturgia.tempo}` : ""}
                    {liturgySuggestions.liturgia.semana ? ` Ã‚Â· ${liturgySuggestions.liturgia.semana}` : ""}
                    {liturgySuggestions.liturgia.ano ? ` Ã‚Â· Ano ${liturgySuggestions.liturgia.ano}` : ""}
                  </div>
                  {Array.isArray(liturgySuggestions.liturgia.missas) && liturgySuggestions.liturgia.missas.length > 0 ? (
                    <pre className="text-xs bg-zinc-900 border border-zinc-800 rounded-lg p-2 whitespace-pre-wrap overflow-x-auto">{JSON.stringify(liturgySuggestions.liturgia.missas, null, 2)}</pre>
                  ) : (
                    <div className="text-zinc-400">Leituras nÃƒÂ£o disponÃƒÂ­veis nesta resposta (missas vazio Ã¢â‚¬â€ fonte/parser ainda em modo base).</div>
                  )}
                </div>
              ) : (
                <div className="text-zinc-400">Nenhuma liturgia retornada para esta data.</div>
              )}
            </div>

            {(liturgySuggestions.chordpro?.salmo || liturgySuggestions.chordpro?.aclamacao) && (
              <div className="grid gap-2.5 md:grid-cols-2">
                {liturgySuggestions.chordpro?.salmo && (
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/90 p-3 space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wide text-amber-300">Salmo (ChordPro)</div>
                    {typeof liturgySuggestions.chordpro.salmo === "string" ? (
                      <div className="text-xs text-zinc-200 whitespace-pre-wrap font-mono leading-relaxed">{liturgySuggestions.chordpro.salmo}</div>
                    ) : (
                      <pre className="text-xs text-zinc-300 whitespace-pre-wrap overflow-x-auto">{JSON.stringify(liturgySuggestions.chordpro.salmo, null, 2)}</pre>
                    )}
                  </div>
                )}
                {liturgySuggestions.chordpro?.aclamacao && (
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/90 p-3 space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wide text-amber-300">AclamaÃƒÂ§ÃƒÂ£o (ChordPro)</div>
                    {typeof liturgySuggestions.chordpro.aclamacao === "string" ? (
                      <div className="text-xs text-zinc-200 whitespace-pre-wrap font-mono leading-relaxed">{liturgySuggestions.chordpro.aclamacao}</div>
                    ) : (
                      <pre className="text-xs text-zinc-300 whitespace-pre-wrap overflow-x-auto">{JSON.stringify(liturgySuggestions.chordpro.aclamacao, null, 2)}</pre>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {liturgyReview && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-2 text-sm">
            <div className="text-zinc-200">
              Itens avaliados: <strong>{liturgyReview.totalItens ?? 0}</strong> Ã‚Â· Avisos: <strong>{liturgyReview.avisos?.length ?? 0}</strong>
            </div>
            {Array.isArray(liturgyReview.avisos) && liturgyReview.avisos.length > 0 ? (
              <ul className="space-y-1.5">
                {liturgyReview.avisos.map((av, idx) => (
                  <li key={idx} className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    <span className="font-semibold uppercase mr-2">[{av.nivel || "aviso"}]</span>
                    <span>{av.texto || JSON.stringify(av)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-300">Nenhum aviso encontrado na revisÃƒÂ£o.</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
