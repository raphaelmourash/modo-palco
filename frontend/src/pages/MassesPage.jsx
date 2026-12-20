import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Play, Calendar, Plus, Copy, Pencil, Trash2, CloudDownload, WifiOff, ListMusic } from "lucide-react";
import { fetchMasses, createMass, deleteMass, duplicateMass, fetchMassById, errorMessage } from "../services/api";
import { Modal, Field, ErrorBanner, EmptyState } from "../components/ui";
import { fmtDate } from "../utils/liturgy";

export default function MassesPage() {
  const nav = useNavigate();
  const [masses, setMasses] = useState([]);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: "", date: "", notes: "" });
  const [saved, setSaved] = useState({});

  const load = () =>
    fetchMasses()
      .then(({ data, offline }) => { setMasses(data); setOffline(offline); setError(""); })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      const m = await createMass({ title: form.title, date: form.date || null, notes: form.notes || null });
      nav(`/roteiro/${m.id}`);
    } catch (err) { setError(errorMessage(err)); setCreating(false); }
  };
  const act = (fn) => async () => { try { await fn(); await load(); } catch (e) { setError(errorMessage(e)); } };
  const keepOffline = async (id) => {
    try { await fetchMassById(id); setSaved((s) => ({ ...s, [id]: true })); } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Roteiros</h1>
          <p className="text-sm text-zinc-400">Monte a ordem dos cantos de cada celebração e abra no modo palco.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={18} /> Novo roteiro</button>
      </div>

      {offline && <div className="mb-4 inline-flex items-center gap-2 chip !bg-amber-500/15 !text-amber-300"><WifiOff size={14} /> Sem conexão — mostrando a cópia salva</div>}
      <ErrorBanner>{error}</ErrorBanner>
      {loading && <p className="text-zinc-400">Carregando…</p>}

      {!loading && !masses.length && !error && (
        <EmptyState icon={ListMusic} title="Nenhum roteiro ainda" text="Crie o primeiro roteiro e adicione os cantos de cada momento da celebração.">
          <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={18} /> Criar roteiro</button>
        </EmptyState>
      )}

      <div className="grid gap-3">
        {masses.map((m) => (
          <article key={m.id} className="card p-4 sm:p-5 flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold truncate">{m.title}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {m.date && <span className="chip gap-1.5"><Calendar size={12} /> {fmtDate(m.date)}</span>}
                <span className="chip">{m.itemsCount ?? 0} canto(s)</span>
                {saved[m.id] && <span className="chip !bg-emerald-500/15 !text-emerald-300">salvo offline</span>}
              </div>
              {m.notes && <p className="text-xs text-zinc-500 mt-2 line-clamp-1">{m.notes}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/palco/${m.id}`} className="btn btn-primary"><Play size={16} /> Palco</Link>
              <Link to={`/roteiro/${m.id}`} className="btn btn-ghost btn-sm" aria-label="Editar roteiro" title="Editar roteiro"><Pencil size={15} /></Link>
              <button className="btn btn-ghost btn-sm" onClick={() => keepOffline(m.id)} aria-label="Salvar para uso offline" title="Salvar para uso offline"><CloudDownload size={15} /></button>
              <button className="btn btn-ghost btn-sm" onClick={act(() => duplicateMass(m.id))} aria-label="Duplicar" title="Duplicar"><Copy size={15} /></button>
              <button className="btn btn-danger btn-sm" onClick={() => window.confirm(`Apagar “${m.title}”? Os cantos continuam na biblioteca.`) && act(() => deleteMass(m.id))()} aria-label="Apagar" title="Apagar"><Trash2 size={15} /></button>
            </div>
          </article>
        ))}
      </div>

      {creating && (
        <Modal title="Novo roteiro" onClose={() => setCreating(false)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Título"><input className="input" required autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: 32º Domingo do Tempo Comum" /></Field>
            <Field label="Data"><input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Observações"><textarea className="input !min-h-0 py-2.5" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>Cancelar</button><button className="btn btn-primary">Criar e montar</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
