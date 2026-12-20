import { useEffect } from "react";
import { X } from "lucide-react";

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"} max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl`}>
        <div className="sticky top-0 flex items-center justify-between gap-3 px-5 py-4 bg-zinc-900/95 backdrop-blur border-b border-zinc-800">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm !min-h-9 !px-2" aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export const Field = ({ label, children, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="label">{label}</span>
    {children}
  </label>
);

export const ErrorBanner = ({ children }) =>
  children ? <div role="alert" className="rounded-xl border border-red-900 bg-red-950/60 text-red-200 text-sm px-4 py-3">{children}</div> : null;

export const EmptyState = ({ icon: Icon, title, text, children }) => (
  <div className="card p-10 text-center">
    {Icon && <Icon size={36} className="mx-auto text-amber-500 mb-3" />}
    <h3 className="text-lg font-bold">{title}</h3>
    <p className="text-sm text-zinc-400 mt-1 mb-5 max-w-md mx-auto">{text}</p>
    {children}
  </div>
);
