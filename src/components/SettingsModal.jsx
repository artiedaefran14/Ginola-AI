import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Sliders, X } from 'lucide-react';
import { DEFAULT_SYSTEM_PROMPT } from '../config';
import { isPlausibleKey, listModels, orderModels, sanitizeKey } from '../lib/gemini';

export default function SettingsModal({ notice, apiKey, systemPrompt, fallbackKey, onSave, onClose }) {
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [promptDraft, setPromptDraft] = useState(systemPrompt);
  const [showKey, setShowKey] = useState(false);
  const [formError, setFormError] = useState('');
  const [test, setTest] = useState(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const runTest = async () => {
    const key = sanitizeKey(keyDraft) || fallbackKey;
    if (!key) return setTest({ ok: false, text: 'Introduce una API Key para probar la conexión.' });
    setTest({ loading: true });
    try {
      const available = await listModels(key);
      const chosen = orderModels(available);
      setTest({ ok: chosen.length > 0, text: chosen.length ? `Conexión correcta. ${available.length} modelos disponibles; se usará primero ${chosen[0]}.` : 'La clave funciona, pero no hay modelos Gemini compatibles.' });
    } catch (e) {
      setTest({ ok: false, text: e.message });
    }
  };

  const save = () => {
    const clean = sanitizeKey(keyDraft);
    if (keyDraft.trim() && !isPlausibleKey(clean)) return setFormError('La clave no parece válida (debe tener 20+ caracteres, sin espacios).');
    onSave({ apiKey: clean, systemPrompt: promptDraft.trim() || DEFAULT_SYSTEM_PROMPT });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="settings-title" className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#121215] border border-white/15 shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5"><Sliders className="w-4 h-4 text-zinc-400" /><h2 id="settings-title" className="text-sm font-semibold text-white">Configuración de Ginola AI</h2></div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-6 space-y-5">
          {notice && <p role="status" className="text-xs rounded-lg bg-amber-400/10 border border-amber-400/25 text-amber-200 px-3 py-2">{notice}</p>}

          <div>
            <label htmlFor="api-key" className="block text-xs font-medium text-zinc-300 mb-1.5">Google Gemini API Key</label>
            <div className="relative">
              <input id="api-key" autoFocus type={showKey ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={keyDraft}
                onChange={(e) => { setKeyDraft(e.target.value); setFormError(''); setTest(null); }} placeholder={fallbackKey ? 'Usando la clave de .env.local' : 'AIza…'}
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#09090B] border border-white/15 text-xs font-mono text-white placeholder-zinc-600 focus:outline-none focus:border-white/40" />
              <button type="button" onClick={() => setShowKey((v) => !v)} aria-label={showKey ? 'Ocultar clave' : 'Mostrar clave'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-500 hover:text-white">
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">Se guarda solo en este navegador. Cualquiera con acceso a este dispositivo podría leerla; no la uses en equipos compartidos. Si la dejas vacía se usa VITE_GEMINI_API_KEY.</p>
            {formError && <p role="alert" className="text-[11px] text-red-300 mt-1.5">{formError}</p>}
            <div className="flex items-center gap-3 mt-2.5">
              <button type="button" onClick={runTest} disabled={test?.loading} className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-zinc-200 transition flex items-center gap-1.5">
                {test?.loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Probar conexión
              </button>
              {keyDraft && <button type="button" onClick={() => { setKeyDraft(''); setTest(null); }} className="text-[11px] text-zinc-400 hover:text-white underline">Borrar clave</button>}
            </div>
            {test && !test.loading && <p role="status" className={`text-[11px] mt-2 whitespace-pre-wrap ${test.ok ? 'text-emerald-300' : 'text-red-300'}`}>{test.text}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="sys-prompt" className="text-xs font-medium text-zinc-300">Instrucciones del sistema</label>
              <button type="button" onClick={() => setPromptDraft(DEFAULT_SYSTEM_PROMPT)} className="text-[11px] text-zinc-400 hover:text-white underline">Restaurar</button>
            </div>
            <textarea id="sys-prompt" rows={5} value={promptDraft} onChange={(e) => setPromptDraft(e.target.value)} className="w-full p-3 rounded-xl bg-[#09090B] border border-white/15 text-xs text-zinc-200 leading-relaxed focus:outline-none focus:border-white/40" />
          </div>

          <div className="pt-1 flex items-center justify-end gap-2.5">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-zinc-300 transition">Cancelar</button>
            <button type="button" onClick={save} className="px-5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition">Guardar cambios</button>
          </div>
        </div>
      </div>
    </div>
  );
}
