import React, { useEffect, useRef, useState } from 'react';
import { Check, Key, PanelLeftClose, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import GinolaLogo from './GinolaLogo';
import { formatWhen } from '../lib/utils';

export default function Sidebar({ open, onClose, sessions, activeId, onSelect, onNew, onRename, onDelete, hasKey, onOpenSettings }) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const [confirmId, setConfirmId] = useState(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (!confirmId) return undefined;
    const t = setTimeout(() => setConfirmId(null), 3000);
    return () => clearTimeout(t);
  }, [confirmId]);

  const startEdit = (s) => { cancelled.current = false; setEditingId(s.id); setDraft(s.title); };
  const commit = (id) => {
    if (!cancelled.current && draft.trim()) onRename(id, draft.trim());
    setEditingId(null);
  };
  const filtered = sessions.filter((s) => s.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/60 md:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        aria-label="Historial de conversaciones"
        className={`fixed inset-y-0 left-0 z-40 w-[272px] md:static md:z-auto shrink-0 overflow-hidden bg-[#111114] border-r border-white/[0.08]
          transition-[transform,width,visibility] duration-200
          ${open ? 'translate-x-0 md:w-[260px] visible' : '-translate-x-full md:translate-x-0 md:w-0 md:border-r-0 invisible'}`}
      >
        <div className="flex h-full w-[272px] md:w-[260px] flex-col justify-between">
          <div className="flex flex-col min-h-0 flex-1">
            <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2.5"><GinolaLogo size={24} /><span className="font-semibold text-sm tracking-tight text-[#FAFAFA]">Ginola AI</span></div>
              <button type="button" onClick={onClose} aria-label="Ocultar panel" className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"><PanelLeftClose className="w-4 h-4" /></button>
            </div>

            <div className="p-3">
              <button type="button" onClick={onNew} className="w-full py-2.5 px-3.5 rounded-xl bg-[#FAFAFA] text-[#09090B] hover:bg-zinc-200 transition text-xs flex items-center justify-between shadow-sm">
                <span className="flex items-center gap-2 font-semibold"><Plus className="w-4 h-4" />Nueva conversación</span>
                <kbd className="font-mono text-[10px] text-zinc-500">Ctrl K</kbd>
              </button>
            </div>

            <div className="px-3 pb-2 relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-6 top-1/2 -translate-y-[60%]" aria-hidden="true" />
              <input type="search" aria-label="Buscar en el historial" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar historial..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#18181C] border border-white/[0.06] text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-white/25" />
            </div>

            <div className="px-3 pt-2 pb-1 text-[10px] font-mono text-zinc-500">Historial ({filtered.length})</div>
            <nav className="flex-1 overflow-y-auto px-2.5 space-y-1 pb-2">
              {filtered.length === 0 && <p className="px-3 py-4 text-xs text-zinc-500">Sin resultados para «{search}».</p>}
              {filtered.map((s) => {
                const active = s.id === activeId;
                return (
                  <div key={s.id} className={`group flex items-center rounded-xl border transition-colors ${active ? 'bg-[#1C1C21] text-white border-white/10' : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03] border-transparent'}`}>
                    {editingId === s.id ? (
                      <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Nuevo título"
                        onBlur={() => commit(s.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur(); } }}
                        className="m-2 flex-1 min-w-0 px-1.5 py-1 rounded bg-[#09090B] border border-white/30 text-xs text-white focus:outline-none" />
                    ) : (
                      <button type="button" onClick={() => onSelect(s.id)} onDoubleClick={() => startEdit(s)} aria-current={active ? 'page' : undefined}
                        className="min-w-0 flex-1 text-left px-3 py-2.5 rounded-xl focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">
                        <div className="text-xs font-medium truncate">{s.title}</div>
                        <div className="text-[10px] font-mono text-zinc-500 mt-0.5">{formatWhen(s.updatedAt)} · {s.messages.length} msgs</div>
                      </button>
                    )}
                    {editingId !== s.id && (
                      <div className="flex items-center gap-0.5 pr-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition">
                        <button type="button" onClick={() => startEdit(s)} aria-label="Renombrar" className="p-1.5 rounded hover:bg-white/10 text-zinc-500 hover:text-zinc-200"><Pencil className="w-3 h-3" /></button>
                        {confirmId === s.id ? (
                          <button type="button" onClick={() => { setConfirmId(null); onDelete(s.id); }} aria-label="Confirmar eliminación" className="flex items-center gap-1 px-1.5 py-1 rounded bg-red-500/20 text-red-300 text-[10px]"><Check className="w-3 h-3" />¿Seguro?</button>
                        ) : (
                          <button type="button" onClick={() => setConfirmId(s.id)} aria-label="Eliminar conversación" className="p-1.5 rounded hover:bg-white/10 text-zinc-500 hover:text-zinc-200"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </div>

          <div className="p-3 border-t border-white/[0.08] bg-[#0E0E11]">
            <button type="button" onClick={() => onOpenSettings()} className="w-full py-2 px-3 rounded-xl bg-[#18181C] hover:bg-[#202026] border border-white/[0.08] text-xs text-zinc-300 flex items-center justify-between transition">
              <span className="flex items-center gap-2"><Key className="w-3.5 h-3.5 text-zinc-400" />{hasKey ? 'API Key conectada' : 'Conectar API Key'}</span>
              <span className={`w-2 h-2 rounded-full ${hasKey ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
