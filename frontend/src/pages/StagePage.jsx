import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, WifiOff } from "lucide-react";
import { fetchMassById, getCachedMass, loadPrefs, savePrefs, loadView, saveView, saveSlideDurations } from "../services/api";
import { isChordLine, keyPrefersFlats, semitoneDiff, transposeKey, transposeSlide } from "../utils/chords";
import StageToolbar from "../components/StageToolbar";
import MomentBar from "../components/MomentBar";
import SlideView from "../components/SlideView";

const DEFAULT_VIEW = { showChords: true, fontMax: 40, autoFit: true, twoCols: true, light: false, secs: 20 };

export default function StagePage() {
  const { massId } = useParams();
  const [mass, setMass] = useState(() => getCachedMass(massId));
  const [offline, setOffline] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [itemIdx, setItemIdx] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [prefs, setPrefs] = useState(() => loadPrefs(massId)); // { [itemId]: { tone, capo } }
  const [view, setView] = useState(() => ({ ...DEFAULT_VIEW, ...loadView() }));
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoLocked, setAutoLocked] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const elapsed = useRef(0);
  const touch = useRef(null);
  const wakeRef = useRef(null);
  const light = view.light;

  // Mostra a cópia salva na hora e atualiza em segundo plano (útil quando a API demora ou está fora do ar).
  useEffect(() => {
    let alive = true;
    fetchMassById(massId)
      .then((m) => { if (alive) { setMass(m); setOffline(false); } })
      .catch(() => { if (alive) { setOffline(true); setLoadError(!getCachedMass(massId)); } });
    return () => { alive = false; };
  }, [massId]);

  const items = useMemo(() => mass?.items || [], [mass]);
  const item = items[itemIdx];
  const song = item?.song;
  const slides = useMemo(() => song?.slides || [], [song]);
  const defaultKey = song?.defaultKey || "C";

  const pref = (item && prefs[item.id]) || {};
  const tone = pref.tone ?? 0;
  const capo = pref.capo ?? item?.customCapo ?? song?.defaultCapo ?? 0;
  const baseShift = item?.customKey ? semitoneDiff(defaultKey, item.customKey) : 0; // tom do roteiro × tom original
  const semi = baseShift + tone - capo;
  const soundingKey = transposeKey(defaultKey, baseShift + tone);
  const shapeKey = transposeKey(defaultKey, semi);
  const flats = keyPrefersFlats(shapeKey);
  const slideText = useMemo(() => transposeSlide(slides[slideIdx] || "", semi, flats), [slides, slideIdx, semi, flats]);

  const setItemPref = (patch) => {
    if (!item) return;
    setPrefs((p) => {
      const next = { ...p, [item.id]: { tone, capo, ...p[item.id], ...patch } };
      savePrefs(massId, next);
      return next;
    });
  };
  const updateView = (patch) => setView((v) => { const next = { ...v, ...patch }; saveView(next); return next; });

  const goTo = useCallback((i, s) => { setItemIdx(i); setSlideIdx(s); elapsed.current = 0; setProgress(0); }, []);
  const step = useCallback((delta) => {
    if (!items.length) return;
    const n = slideIdx + delta;
    if (n >= slides.length) {
      if (itemIdx < items.length - 1) goTo(itemIdx + 1, 0);
      else setAutoRunning(false);
    } else if (n < 0) {
      if (itemIdx > 0) goTo(itemIdx - 1, Math.max(0, (items[itemIdx - 1]?.song?.slides?.length || 1) - 1));
    } else goTo(itemIdx, n);
  }, [items, itemIdx, slideIdx, slides.length, goTo]);

  const stepRef = useRef(step);
  stepRef.current = step;
  const duration = item?.slideDurations?.[slideIdx] || view.secs;
  const durRef = useRef(duration);
  durRef.current = duration;

  // Passagem automática: o avanço acontece fora de qualquer setState (não pula slide no StrictMode)
  useEffect(() => {
    if (!autoRunning || autoLocked) return undefined;
    const id = setInterval(() => {
      elapsed.current += 0.2;
      setProgress(Math.min(1, elapsed.current / durRef.current));
      if (elapsed.current >= durRef.current) { elapsed.current = 0; stepRef.current(1); }
    }, 200);
    return () => clearInterval(id);
  }, [autoRunning, autoLocked]);

  useEffect(() => {
    const onKey = (e) => {
      if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      if (["ArrowRight", "ArrowDown", " ", "PageDown"].includes(e.key)) { e.preventDefault(); step(1); }
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); step(-1); }
      else if (e.key.toLowerCase() === "a" && !autoLocked) setAutoRunning((v) => !v);
      else if (e.key.toLowerCase() === "c") updateView({ showChords: !view.showChords });
      else if (e.key === "+") setItemPref({ tone: tone + 1 });
      else if (e.key === "-") setItemPref({ tone: tone - 1 });
      else if (e.key === "Escape") setAutoRunning(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Tela sempre acesa: pede ao abrir e de novo quando a aba volta a ficar visível (o navegador libera sozinho)
  useEffect(() => {
    let alive = true;
    const acquire = async () => {
      if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (!alive) return lock.release();
        wakeRef.current = lock;
        setWakeLockActive(true);
        lock.addEventListener("release", () => setWakeLockActive(false));
      } catch { setWakeLockActive(false); }
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => { alive = false; document.removeEventListener("visibilitychange", acquire); wakeRef.current?.release(); };
  }, []);

  useEffect(() => {
    const sync = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggleFullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  const saveDuration = async () => {
    if (!item) return;
    const arr = slides.map((_, i) => item.slideDurations?.[i] || null);
    arr[slideIdx] = view.secs;
    const filled = arr.map((v) => v || view.secs);
    try {
      await saveSlideDurations(item.id, filled);
      setMass((m) => ({ ...m, items: m.items.map((i) => (i.id === item.id ? { ...i, slideDurations: filled } : i)) }));
      setSavedMsg(`Slide ${slideIdx + 1} fixado em ${view.secs}s.`);
    } catch { setSavedMsg("Não foi possível salvar (sem conexão ou sem chave de edição)."); }
    setTimeout(() => setSavedMsg(""), 4000);
  };

  if (!mass) {
    return (
      <div className="h-dvh grid place-items-center bg-zinc-950 text-zinc-300 p-6 text-center">
        {loadError ? (
          <div><p className="mb-4">Não foi possível carregar o roteiro e não há cópia salva neste aparelho.</p><Link to="/" className="btn btn-primary">Voltar</Link></div>
        ) : "Carregando roteiro…"}
      </div>
    );
  }
  if (!items.length) {
    return (
      <div className="h-dvh grid place-items-center bg-zinc-950 text-zinc-300 p-6 text-center">
        <div><p className="mb-4">Este roteiro ainda não tem cantos.</p><Link to={`/roteiro/${massId}`} className="btn btn-primary">Montar roteiro</Link></div>
      </div>
    );
  }

  let preview = "";
  if (autoRunning && progress >= Math.max(0.5, 1 - 4 / duration)) {
    if (slideIdx + 1 < slides.length) {
      const l = slides[slideIdx + 1].split("\n").find((x) => x.trim() && !isChordLine(x));
      preview = `Próximo slide: ${l ? l.trim() : "(continuação)"}`;
    } else if (itemIdx + 1 < items.length) preview = `Próximo canto (${items[itemIdx + 1].moment}): ${items[itemIdx + 1].song?.title}`;
  }

  const navBtn = `flex-1 min-h-14 rounded-2xl text-base font-bold inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${light ? "bg-zinc-200 text-zinc-900" : "bg-zinc-800 text-zinc-100"}`;

  return (
    <div className={`h-dvh flex flex-col overflow-hidden pt-[env(safe-area-inset-top)] ${light ? "bg-white text-zinc-900" : "bg-zinc-950 text-zinc-100"}`}>
      <StageToolbar
        massId={massId} light={light} view={view} onView={updateView}
        soundingKey={soundingKey} shapeKey={shapeKey} capo={capo}
        onCapo={(c) => setItemPref({ capo: c })} onTone={(d) => setItemPref({ tone: tone + d })}
        autoRunning={autoRunning} autoLocked={autoLocked} secs={view.secs}
        onSecs={(v) => { updateView({ secs: v }); elapsed.current = 0; setProgress(0); }}
        onToggleAuto={() => setAutoRunning((v) => !v)}
        onToggleLock={() => setAutoLocked((l) => { if (!l) setAutoRunning(false); return !l; })}
        onSaveDuration={saveDuration} savedMsg={savedMsg}
        isFullscreen={isFullscreen} onFullscreen={toggleFullscreen} wakeLockActive={wakeLockActive}
        onPrev={() => step(-1)} onNext={() => step(1)}
      />

      <div className="h-1.5 w-full bg-zinc-800/30" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Tempo do slide">
        <div className="h-full bg-amber-500 transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
      </div>

      <MomentBar items={items} activeIndex={itemIdx} light={light} onSelect={(i) => goTo(i, 0)} />

      <main
        className="flex-1 flex flex-col px-5 sm:px-8 py-4 overflow-hidden min-h-0"
        onTouchStart={(e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; }}
        onTouchEnd={(e) => {
          const s = touch.current, t = e.changedTouches[0];
          touch.current = null;
          if (!s) return;
          const dx = t.clientX - s.x, dy = t.clientY - s.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1);
        }}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-extrabold tracking-[0.2em] uppercase text-amber-500">{item.moment}</span>
          {offline && <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-500"><WifiOff size={11} /> offline (cópia salva)</span>}
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold mb-2 tracking-tight">
          {song?.title}
          {song?.artist && <span className="ml-2 text-sm font-medium opacity-50">{song.artist}</span>}
        </h1>

        <SlideView text={slideText} showChords={view.showChords} fontMax={view.fontMax} autoFit={view.autoFit} twoCols={view.twoCols} light={light} />

        {preview && (
          <aside className={`mt-2 px-3 py-2 border-l-4 border-amber-500 text-sm truncate ${light ? "bg-zinc-100 text-zinc-600" : "bg-zinc-900 text-zinc-400"}`}>{preview}</aside>
        )}
      </main>

      <div className="flex gap-3 px-4 pb-2 lg:hidden">
        <button type="button" className={navBtn} onClick={() => step(-1)}><ChevronLeft size={22} /> Anterior</button>
        <button type="button" className={`${navBtn} !bg-amber-500 !text-zinc-950`} onClick={() => step(1)}>Próximo <ChevronRight size={22} /></button>
      </div>

      <footer className={`px-5 py-1.5 text-xs flex justify-between border-t pb-[max(0.375rem,env(safe-area-inset-bottom))] ${light ? "bg-zinc-100 border-zinc-300 text-zinc-600" : "bg-zinc-900 border-zinc-800 text-zinc-400"}`}>
        <span>Slide {slideIdx + 1}/{slides.length} · Canto {itemIdx + 1}/{items.length}</span>
        <span className="hidden lg:inline">←/→/Espaço/PgDn avançam · A auto · C cifra · +/− tom (funciona com pedal Bluetooth)</span>
      </footer>
    </div>
  );
}
