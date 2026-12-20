import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Music, ListMusic, Library, Settings, KeyRound } from "lucide-react";
import { Modal, Field } from "./ui";
import { getWriteKey, setWriteKey } from "../services/api";

function SettingsDialog({ onClose }) {
  const [key, setKey] = useState(getWriteKey());
  return (
    <Modal title="Ajustes" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); setWriteKey(key.trim()); onClose(); }} className="space-y-4">
        <Field label="Chave de edição">
          <div className="relative">
            <KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input !pl-9" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Deixe vazio se o servidor não exige" />
          </div>
        </Field>
        <p className="text-sm text-zinc-400">Quem tem a chave pode criar, editar e apagar cantos e roteiros. Ela fica salva só neste aparelho.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary">Salvar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function AppShell() {
  const [settings, setSettings] = useState(false);
  const link = ({ isActive }) =>
    `inline-flex items-center gap-2 px-3.5 min-h-10 rounded-xl text-sm font-semibold transition ${isActive ? "bg-zinc-800 text-amber-400" : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"}`;
  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/85 backdrop-blur pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto flex items-center gap-3 px-4 py-2.5">
          <NavLink to="/" className="flex items-center gap-2.5 mr-2">
            <span className="grid place-items-center size-9 rounded-xl bg-amber-500 text-zinc-950"><Music size={20} /></span>
            <span className="font-extrabold tracking-tight text-lg hidden sm:block">Modo Palco</span>
          </NavLink>
          <nav className="flex gap-1">
            <NavLink to="/" end className={link}><ListMusic size={17} /> Roteiros</NavLink>
            <NavLink to="/cantos" className={link}><Library size={17} /> Cantos</NavLink>
          </nav>
          <button type="button" onClick={() => setSettings(true)} className="btn btn-ghost btn-sm ml-auto !min-h-10" aria-label="Ajustes"><Settings size={17} /></button>
        </div>
      </header>
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 pb-24">
        <Outlet />
      </main>
      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
    </div>
  );
}
