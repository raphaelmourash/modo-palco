import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Lock, Unlock, Maximize2, Minimize2, Play, Pause, Sun, Moon, Columns2, Home, SlidersHorizontal, Minus, Plus, Timer, Eye } from "lucide-react";

export default function StageToolbar(p) {
  const [open, setOpen] = useState(false);
  const { light, view, onView } = p;
  const btn = light ? "bg-zinc-200 hover:bg-zinc-300 text-zinc-900" : "bg-zinc-800 hover:bg-zinc-700 text-zinc-100";
  const on = "bg-amber-500 text-zinc-950 hover:bg-amber-400";
  const b = `inline-flex items-center justify-center min-h-11 min-w-11 px-3 rounded-xl text-sm font-semibold transition ${btn}`;
  const panel = light ? "bg-white border-zinc-300 text-zinc-900" : "bg-zinc-900 border-zinc-700 text-zinc-100";

  return (
    <header className={`relative flex flex-wrap items-center gap-2 px-3 py-2 border-b ${light ? "bg-zinc-100 border-zinc-300" : "bg-zinc-900 border-zinc-800"}`}>
      <Link to={`/roteiro/${p.massId}`} className={b} aria-label="Sair do palco" title="Sair do palco">
        <Home size={18} />
      </Link>

      <div className="hidden md:flex gap-1">
        <button type="button" onClick={p.onPrev} className={b} aria-label="Slide anterior"><ChevronLeft size={20} /></button>
        <button type="button" onClick={p.onNext} className={b} aria-label="Próximo slide"><ChevronRight size={20} /></button>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="Tom">
        <button type="button" onClick={() => p.onTone(-1)} className={b} aria-label="Descer meio tom"><Minus size={16} /></button>
        <div className="min-w-16 text-center leading-tight">
          <div className="text-lg font-extrabold text-amber-500">{p.soundingKey}</div>
          {p.capo > 0 && <div className="text-[10px] opacity-70">formas {p.shapeKey}</div>}
        </div>
        <button type="button" onClick={() => p.onTone(1)} className={b} aria-label="Subir meio tom"><Plus size={16} /></button>
      </div>

      <label className="flex items-center gap-1.5 text-xs font-semibold opacity-90">
        Capo
        <select value={p.capo} onChange={(e) => p.onCapo(Number(e.target.value))} className={`${b} !px-2`}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => <option key={c} value={c}>{c === 0 ? "—" : `${c}ª`}</option>)}
        </select>
      </label>

      <button type="button" onClick={() => onView({ showChords: !view.showChords })} className={`${b} ${view.showChords ? on : ""}`} aria-pressed={view.showChords}>
        Cifra
      </button>

      <button type="button" onClick={p.onToggleAuto} disabled={p.autoLocked} className={`${b} gap-1.5 disabled:opacity-40 ${p.autoRunning ? on : ""}`}>
        {p.autoRunning ? <Pause size={16} /> : <Play size={16} />} Auto
      </button>

      <button type="button" onClick={() => setOpen((v) => !v)} className={`${b} ml-auto gap-1.5 ${open ? on : ""}`} aria-expanded={open} aria-label="Ajustes">
        <SlidersHorizontal size={16} /> <span className="hidden sm:inline">Ajustes</span>
      </button>

      {open && (
        <div className={`absolute right-3 top-full mt-2 z-30 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border p-4 shadow-2xl space-y-4 ${panel}`}>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider opacity-60 mb-2">Tamanho máximo da letra: {view.fontMax}px</div>
            <input type="range" min={18} max={80} step={2} value={view.fontMax} onChange={(e) => onView({ fontMax: Number(e.target.value) })} className="w-full accent-amber-500" />
            <label className="flex items-center gap-2 mt-2 text-sm">
              <input type="checkbox" checked={view.autoFit} onChange={(e) => onView({ autoFit: e.target.checked })} className="size-4 accent-amber-500" />
              Ajustar para caber na tela (não corta o texto)
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onView({ twoCols: !view.twoCols })} className={`${b} gap-1.5 ${view.twoCols ? on : ""}`}><Columns2 size={16} /> 2 colunas</button>
            <button type="button" onClick={() => onView({ light: !view.light })} className={`${b} gap-1.5`}>{light ? <Moon size={16} /> : <Sun size={16} />} {light ? "Escuro" : "Claro"}</button>
            <button type="button" onClick={p.onFullscreen} className={`${b} gap-1.5 col-span-2`}>
              {p.isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />} {p.isFullscreen ? "Sair da tela cheia" : "Tela cheia"}
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider opacity-60">Passagem automática</div>
            <div className="flex items-center gap-2">
              <Timer size={16} className="opacity-70" />
              <input type="number" min={3} max={300} value={p.secs} onChange={(e) => p.onSecs(Math.max(3, Math.min(300, Number(e.target.value) || 20)))} className={`${b} !w-20 text-center`} aria-label="Segundos por slide" />
              <span className="text-sm opacity-70">s por slide</span>
            </div>
            <button type="button" onClick={p.onSaveDuration} className={`${b} w-full`}>Fixar {p.secs}s só neste slide</button>
            {p.savedMsg && <p className="text-xs text-amber-500">{p.savedMsg}</p>}
            <button type="button" onClick={p.onToggleLock} className={`${b} w-full gap-1.5 ${p.autoLocked ? "!bg-red-700 !text-white" : ""}`}>
              {p.autoLocked ? <Lock size={16} /> : <Unlock size={16} />} {p.autoLocked ? "Passagem travada (toque para liberar)" : "Travar passagem automática"}
            </button>
          </div>

          <p className="text-xs opacity-60 flex items-center gap-1.5"><Eye size={14} /> Tela sempre acesa: {p.wakeLockActive ? "ativa" : "indisponível neste navegador"}</p>
        </div>
      )}
    </header>
  );
}
