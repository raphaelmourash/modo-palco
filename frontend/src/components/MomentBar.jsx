import { useEffect, useRef } from "react";

export default function MomentBar({ items, activeIndex, onSelect, light }) {
  const activeRef = useRef(null);
  useEffect(() => { activeRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }, [activeIndex]);
  return (
    <nav
      aria-label="Ordem da celebração"
      className={`flex gap-1.5 px-3 py-2 overflow-x-auto border-b [scrollbar-width:none] ${light ? "bg-zinc-100 border-zinc-300" : "bg-zinc-900/80 border-zinc-800"}`}
    >
      {items.map((item, idx) => {
        const active = idx === activeIndex;
        return (
          <button
            key={item.id}
            ref={active ? activeRef : null}
            type="button"
            onClick={() => onSelect(idx)}
            title={item.song?.title}
            aria-current={active ? "step" : undefined}
            className={`shrink-0 px-3.5 min-h-9 rounded-full text-xs font-bold tracking-wide transition ${
              active ? "bg-amber-500 text-zinc-950" : light ? "bg-zinc-200 text-zinc-800 hover:bg-zinc-300" : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
            }`}
          >
            <span className="opacity-60 mr-1.5">{idx + 1}</span>
            {item.moment}
          </button>
        );
      })}
    </nav>
  );
}
