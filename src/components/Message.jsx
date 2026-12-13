import React, { memo, useState } from 'react';
import { AlertTriangle, Check, Copy, ImageOff, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import GinolaLogo from './GinolaLogo';
import Markdown from './Markdown';
import { formatTime } from '../lib/utils';

const actionCls = 'flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40 transition';

function UserMessage({ msg, onDelete }) {
  return (
    <div className="group flex flex-col items-end">
      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-[#1C1C21] border border-white/[0.08] px-4 py-3 text-[15px] leading-relaxed text-[#FAFAFA] shadow-md">
        {msg.image?.dataUrl && (
          <div className="mb-2.5 rounded-xl overflow-hidden border border-white/10">
            <img src={msg.image.dataUrl} alt={msg.image.name || 'Imagen adjunta'} className="max-h-56 w-auto object-contain" />
          </div>
        )}
        {msg.image?.expired && (
          <div className="mb-2.5 inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
            <ImageOff className="w-3.5 h-3.5" /> {msg.image.name || 'Imagen'} (no se guarda al recargar)
          </div>
        )}
        <div className="whitespace-pre-wrap break-words">{msg.content}</div>
      </div>
      <div className="flex items-center gap-2 mt-1.5 px-1">
        <span className="font-mono text-[10px] text-zinc-600">{formatTime(msg.createdAt)}</span>
        <button type="button" onClick={() => onDelete(msg.id)} aria-label="Eliminar mensaje"
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 text-[10px] text-zinc-600 hover:text-zinc-300 transition">
          Eliminar
        </button>
      </div>
    </div>
  );
}

function AssistantMessage({ msg, speaking, speechSupported, onDelete, onRegenerate, onSpeak }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg.content); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* sin portapapeles */ }
  };
  const showActions = !msg.pending;

  return (
    <div className="flex items-start gap-3.5">
      <div className="w-8 h-8 rounded-xl bg-[#141418] border border-white/10 flex items-center justify-center shrink-0 mt-0.5"><GinolaLogo size={18} /></div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-xs font-semibold text-white">Ginola AI</span>
          <span className="font-mono text-[10px] text-zinc-500">{formatTime(msg.createdAt)}</span>
          {msg.model && <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border bg-white/[0.05] text-zinc-400 border-white/[0.06]">{msg.model}</span>}
        </div>

        {msg.error ? (
          <div role="alert" className="flex gap-2.5 p-3.5 rounded-xl bg-red-500/[0.08] border border-red-500/25 text-sm text-red-200">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="whitespace-pre-wrap break-words min-w-0">{msg.content}</div>
          </div>
        ) : msg.pending && !msg.content ? (
          <div className="flex items-center gap-1.5 py-2" aria-label="Ginola AI está escribiendo">
            <span className="w-2 h-2 rounded-full bg-zinc-400 animate-bounce [animation-delay:-0.3s]" />
            <span className="w-2 h-2 rounded-full bg-zinc-400 animate-bounce [animation-delay:-0.15s]" />
            <span className="w-2 h-2 rounded-full bg-zinc-400 animate-bounce" />
          </div>
        ) : (
          <>
            {msg.content && <Markdown content={msg.content} />}
            {msg.pending && <span className="inline-block w-2 h-4 bg-white align-middle animate-pulse ml-1" />}
          </>
        )}

        {msg.stopped && !msg.errorNote && <p className="mt-2 text-xs text-zinc-500">Generación detenida.</p>}
        {msg.errorNote && <p role="alert" className="mt-2 text-xs text-red-300/90 whitespace-pre-wrap">Se interrumpió: {msg.errorNote}</p>}

        {showActions && (
          <div className="flex flex-wrap items-center gap-1 mt-3">
            {msg.content && !msg.error && (
              <button type="button" onClick={copy} className={actionCls} aria-label="Copiar respuesta">
                {copied ? <><Check className="w-3.5 h-3.5 text-emerald-400" /><span className="text-emerald-400">Copiado</span></> : <><Copy className="w-3.5 h-3.5" /><span>Copiar</span></>}
              </button>
            )}
            <button type="button" onClick={() => onRegenerate(msg.id)} className={actionCls} aria-label={msg.error ? 'Reintentar' : 'Regenerar respuesta'}>
              <RotateCcw className="w-3.5 h-3.5" /><span>{msg.error || !msg.content ? 'Reintentar' : 'Regenerar'}</span>
            </button>
            {speechSupported && msg.content && !msg.error && (
              <button type="button" onClick={() => onSpeak(msg.id, msg.content)} className={actionCls} aria-label={speaking ? 'Detener lectura' : 'Escuchar respuesta'}>
                {speaking ? <><VolumeX className="w-3.5 h-3.5 text-white" /><span className="text-white">Detener</span></> : <><Volume2 className="w-3.5 h-3.5" /><span>Escuchar</span></>}
              </button>
            )}
            <button type="button" onClick={() => onDelete(msg.id)} className={actionCls} aria-label="Eliminar respuesta"><Trash2 className="w-3 h-3" /></button>
          </div>
        )}
      </div>
    </div>
  );
}

// memo: durante el streaming solo cambia el último mensaje; el resto no se vuelve a renderizar.
export default memo(function Message({ msg, ...rest }) {
  return msg.role === 'user' ? <UserMessage msg={msg} onDelete={rest.onDelete} /> : <AssistantMessage msg={msg} {...rest} />;
});
