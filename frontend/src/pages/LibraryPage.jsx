import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Pencil, Trash2, Music2, Download } from "lucide-react";
import { fetchSongs, deleteSong, errorMessage } from "../services/api";
import { ErrorBanner, EmptyState } from "../components/ui";
import { toChordProFile } from "../utils/songFormat";

export default function LibraryPage() {
  const [songs, setSongs] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      fetchSongs(q).then((d) => { setSongs(d); setError(""); }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const remove = async (s) => {
    if (!window.confirm(`Apagar “${s.title}”?`)) return;
    try { await deleteSong(s.id); setSongs((l) => l.filter((x) => x.id !== s.id)); }
    catch (e) {
      if (e?.response?.status === 409 && window.confirm(`${e.response.data.error}\nApagar mesmo assim e remover dos roteiros?`)) {
        try { await deleteSong(s.id, true); setSongs((l) => l.filter((x) => x.id !== s.id)); } catch (e2) { setError(errorMessage(e2)); }
      } else setError(errorMessage(e));
    }
  };
  const exportCho = (s) => {
    const blob = new Blob([toChordProFile(s, s.slides)], { type: "text/plain;charset=utf-8" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${s.title.replace(/[^\w\-]+/g, "_")}.cho` });
    a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Cantos</h1>
          <p className="text-sm text-zinc-400">Sua biblioteca de cifras. Importe, ajuste os acordes e use em qualquer roteiro.</p>
        </div>
        <Link to="/cantos/novo" className="btn btn-primary"><Plus size={18} /> Novo canto</Link>
      </div>

      <div className="relative mb-4">
        <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por título ou artista" aria-label="Buscar cantos" />
      </div>

      <ErrorBanner>{error}</ErrorBanner>
      {loading && <p className="text-zinc-400">Carregando…</p>}
      {!loading && !songs.length && !error && (
        <EmptyState icon={Music2} title={q ? "Nenhum canto encontrado" : "Biblioteca vazia"} text={q ? "Tente outro termo." : "Crie um canto colando uma cifra ou buscando a letra online."}>
          {!q && <Link to="/cantos/novo" className="btn btn-primary"><Plus size={18} /> Novo canto</Link>}
        </EmptyState>
      )}

      <ul className="grid gap-2">
        {songs.map((s) => (
          <li key={s.id} className="card p-3 sm:p-4 flex items-center gap-3">
            <Link to={`/cantos/${s.id}`} className="min-w-0 flex-1">
              <div className="font-bold truncate">{s.title}</div>
              <div className="text-xs text-zinc-400 truncate">{s.artist || "Sem artista"}</div>
            </Link>
            <span className="chip !text-amber-300 !bg-amber-500/10">{s.defaultKey}</span>
            <span className="chip hidden sm:inline-flex">{s.slides?.length ?? 0} slide(s)</span>
            <button className="btn btn-ghost btn-sm" onClick={() => exportCho(s)} aria-label="Exportar ChordPro" title="Exportar ChordPro (.cho)"><Download size={15} /></button>
            <Link to={`/cantos/${s.id}`} className="btn btn-ghost btn-sm" aria-label="Editar"><Pencil size={15} /></Link>
            <button className="btn btn-danger btn-sm" onClick={() => remove(s)} aria-label="Apagar"><Trash2 size={15} /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}
