import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Image as ImageIcon, Mic, MicOff, Square, X } from 'lucide-react';
import { fileToImage } from '../lib/image';
import { useDictation } from '../hooks/useDictation';

export default function Composer({ isGenerating, onSend, onStop, focusKey }) {
  const [input, setInput] = useState('');
  const [image, setImage] = useState(null);
  const [error, setError] = useState('');
  const textareaRef = useRef(null);
  const fileRef = useRef(null);
  const dictation = useDictation(useCallback((t) => setInput((p) => (p ? `${p} ${t}` : t)), []));

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  useEffect(() => { textareaRef.current?.focus(); }, [focusKey]);

  const attach = useCallback(async (file) => {
    try { setError(''); setImage(await fileToImage(file)); }
    catch (e) { setError(e.message || 'No se pudo cargar la imagen.'); }
  }, []);

  const submit = () => {
    if (isGenerating || (!input.trim() && !image)) return;
    if (onSend(input, image)) { setInput(''); setImage(null); setError(''); }
  };

  const onPaste = (e) => {
    const file = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); attach(file); }
  };
  const onDrop = (e) => {
    const file = Array.from(e.dataTransfer?.files || []).find((f) => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); attach(file); }
  };

  const canSend = Boolean(input.trim() || image);
  const note = error || dictation.error;

  return (
    <footer className="px-4 sm:px-6 pb-5 pt-2 bg-gradient-to-t from-[#09090B] via-[#09090B] to-transparent shrink-0">
      <div className="max-w-3xl mx-auto">
        {image && (
          <div className="mb-2.5 inline-flex items-center gap-3 p-2 rounded-xl bg-[#141418] border border-white/10">
            <img src={image.dataUrl} alt="Vista previa" className="w-11 h-11 rounded-lg object-cover border border-white/10" />
            <div className="pr-1">
              <div className="text-xs font-medium text-zinc-200 truncate max-w-[180px]">{image.name}</div>
              <div className="font-mono text-[10px] text-zinc-500">Imagen lista</div>
            </div>
            <button type="button" onClick={() => setImage(null)} aria-label="Quitar imagen" className="p-1 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white transition"><X className="w-4 h-4" /></button>
          </div>
        )}
        {note && <p role="alert" className="mb-2 text-xs text-amber-300">{note}</p>}

        <div onDrop={onDrop} onDragOver={(e) => e.preventDefault()} className="rounded-2xl bg-[#141418] border border-white/[0.1] focus-within:border-white/30 shadow-2xl transition-colors p-2">
          <textarea
            ref={textareaRef} rows={1} value={input} aria-label="Mensaje" placeholder="Escribe un mensaje para Ginola AI..."
            onChange={(e) => setInput(e.target.value)} onPaste={onPaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
            }}
            className="w-full px-3 py-2 bg-transparent text-[15px] text-[#FAFAFA] placeholder-zinc-500 resize-none focus:outline-none max-h-[180px]"
          />
          <div className="flex items-center justify-between pt-1.5 px-1 border-t border-white/[0.05]">
            <div className="flex items-center gap-1">
              <input ref={fileRef} type="file" accept="image/*" className="hidden"
                onChange={(e) => { if (e.target.files?.[0]) attach(e.target.files[0]); e.target.value = ''; }} />
              <button type="button" onClick={() => fileRef.current?.click()} aria-label="Adjuntar imagen" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white hover:bg-white/[0.06] transition">
                <ImageIcon className="w-4 h-4" /><span className="hidden sm:inline">Imagen</span>
              </button>
              {dictation.supported && (
                <button type="button" onClick={dictation.toggle} aria-pressed={dictation.listening} aria-label="Dictado por voz"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs transition ${dictation.listening ? 'bg-white text-[#09090B] font-semibold animate-pulse' : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'}`}>
                  {dictation.listening ? <><MicOff className="w-4 h-4" /><span>Escuchando…</span></> : <><Mic className="w-4 h-4" /><span className="hidden sm:inline">Voz</span></>}
                </button>
              )}
            </div>
            {isGenerating ? (
              <button type="button" onClick={onStop} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold transition">
                <Square className="w-3.5 h-3.5 fill-current" /><span>Detener</span>
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={!canSend} aria-label="Enviar mensaje"
                className="w-9 h-9 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-600 text-[#09090B] flex items-center justify-center transition shadow-md">
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
        <div className="text-center mt-2 font-mono text-[10px] text-zinc-600">Enter envía · Shift + Enter nueva línea · Ctrl/⌘ K nuevo chat · puedes pegar o arrastrar imágenes</div>
      </div>
    </footer>
  );
}
