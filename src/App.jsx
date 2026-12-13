import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase, supabaseConfigured } from './supabaseClient.js';
import {
  Plus, Search, Pencil, Trash2, Download, Settings, Copy, Check, RefreshCw, Square,
  Volume2, VolumeX, Mic, MicOff, ImagePlus, X, ArrowUp, Menu, RotateCcw, LogOut, Sparkles,
} from 'lucide-react';

/* ───────── Constantes ───────── */
const FREE_LIMIT = 10;
const DEFAULT_SYSTEM =
  'Eres Ginola AI, un asistente preciso, claro y honesto. Responde en el idioma del usuario, con estructura limpia y sin relleno. Usa Markdown cuando ayude.';
const MODES = {
  standard: { label: 'Estándar', temp: 0.7, hint: 'Equilibrado y directo.', directive: 'Responde de forma equilibrada, clara y concisa.' },
  code: { label: 'Programación', temp: 0.2, hint: 'Código limpio y explicado.', directive: 'Actúa como ingeniero senior. Entrega código completo, correcto y comentado lo justo, dentro de bloques con lenguaje indicado. Señala casos límite.' },
  deep: { label: 'Razonamiento profundo', temp: 0.4, hint: 'Paso a paso y riguroso.', directive: 'Razona paso a paso antes de concluir. Considera alternativas, verifica supuestos y termina con una conclusión clara.' },
  creative: { label: 'Creativo', temp: 1.1, hint: 'Ideas y estilo propio.', directive: 'Sé creativo, original y evocador. Propón ángulos inesperados y cuida el estilo del texto.' },
};
const STARTERS = [
  { t: 'Explícame un concepto', p: 'Explícame cómo funciona el aprendizaje por refuerzo con un ejemplo cotidiano.', m: 'standard' },
  { t: 'Escribe código', p: 'Escribe una función en JavaScript que haga debounce y explica cómo usarla.', m: 'code' },
  { t: 'Analiza un problema', p: 'Tengo que decidir entre contratar a un freelance o a un empleado. Analiza pros y contras.', m: 'deep' },
  { t: 'Idea creativa', p: 'Escribe el arranque de un relato breve que ocurre en una biblioteca submarina.', m: 'creative' },
];
const LS = { active: 'ginola.active', sys: 'ginola.system', mode: 'ginola.mode' };
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const read = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* cuota llena */ } };
const newChat = () => ({ id: crypto.randomUUID(), title: 'Nueva conversación', messages: [], updated: Date.now() });

/* ───────── API (función serverless /api/chat) ───────── */
async function callChatApi({ token, messages, system, temperature, signal }) {
  const clean = messages.filter((m) => !m.error);
  const payload = clean.map((m, i) => ({
    role: m.role, text: m.text, image: i === clean.length - 1 ? m.image : undefined, // solo se reenvía la última imagen
  }));
  const res = await fetch('/api/chat', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ messages: payload, system, temperature }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error del servidor (${res.status}). Si estás en local, usa "npx vercel dev".`);
  return data;
}

/* ───────── UI auxiliar ───────── */
const Logo = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-label="Ginola AI">
    <rect width="32" height="32" rx="8" fill="#141418" stroke="rgba(255,255,255,0.12)" />
    <path d="M22 11a7 7 0 1 0 0 10v-5h-6" fill="none" stroke="#FAFAFA" strokeWidth="2.4" strokeLinecap="square" />
  </svg>
);
const IconBtn = ({ children, label, onClick, active, danger, className = '' }) => (
  <button
    type="button" title={label} aria-label={label} onClick={onClick}
    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-50 ${active ? 'bg-white/10 text-zinc-50' : ''} ${danger ? 'hover:text-red-400' : ''} ${className}`}
  >
    {children}
  </button>
);

function useCopy() {
  const [done, setDone] = useState(null);
  const copy = useCallback(async (text, id = 'x') => {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    setDone(id); setTimeout(() => setDone(null), 1500);
  }, []);
  return [done, copy];
}

function CodeBlock({ lang, code }) {
  const [done, copy] = useCopy();
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/10 bg-[#0d0d10] font-sans">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#141418] px-3 py-1.5">
        <span className="font-mono text-xs text-zinc-400">{lang || 'texto'}</span>
        <button type="button" onClick={() => copy(code, 'c')} className="flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-zinc-50">
          {done ? <Check size={13} /> : <Copy size={13} />} {done ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-zinc-200"><code>{code}</code></pre>
    </div>
  );
}

const mdComponents = {
  pre: ({ children }) => <>{children}</>,
  code: ({ className, children }) => {
    const text = String(children).replace(/\n$/, '');
    const match = /language-(\w+)/.exec(className || '');
    if (match || text.includes('\n')) return <CodeBlock lang={match?.[1]} code={text} />;
    return <code>{children}</code>;
  },
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
  table: ({ children }) => <div className="overflow-x-auto"><table>{children}</table></div>,
};

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#121215] p-6 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-50">{title}</h2>
          <IconBtn label="Cerrar" onClick={onClose}><X size={15} /></IconBtn>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ───────── App ───────── */
function ChatApp({ session, onSignOut }) {
  const userId = session.user.id;
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [profile, setProfile] = useState({ is_pro: false, messages_used: 0 });
  const [ready, setReady] = useState(false);
  const savedRef = useRef({});
  const [mode, setMode] = useState(() => read(LS.mode, 'standard'));
  const [system, setSystem] = useState(() => read(LS.sys, DEFAULT_SYSTEM));
  const [query, setQuery] = useState('');
  const [input, setInput] = useState('');
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [typing, setTyping] = useState(null); // { id, pos }
  const [speakingId, setSpeakingId] = useState(null);
  const [listening, setListening] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [modal, setModal] = useState(null);
  const [sysDraft, setSysDraft] = useState('');
  const [doneCopy, copy] = useCopy();
  const abortRef = useRef(null);
  const recRef = useRef(null);
  const fileRef = useRef(null);
  const endRef = useRef(null);
  const taRef = useRef(null);

  const chat = chats.find((c) => c.id === activeId) || chats[0];
  const limitReached = !profile.is_pro && profile.messages_used >= FREE_LIMIT;

  useEffect(() => {
    let cancel = false;
    (async () => {
      const [chatsRes, profRes] = await Promise.all([
        supabase.from('chats').select('id,title,messages,updated_at').eq('user_id', userId).order('updated_at', { ascending: false }),
        supabase.from('profiles').select('is_pro,messages_used').eq('id', userId).maybeSingle(),
      ]);
      if (cancel) return;
      let list = (chatsRes.data || []).map((r) => ({ id: r.id, title: r.title, messages: r.messages || [], updated: Date.parse(r.updated_at) }));
      list.forEach((c) => { savedRef.current[c.id] = c.updated; });
      if (!list.length) list = [newChat()];
      const stored = read(LS.active, null);
      setChats(list);
      setActiveId(list.some((c) => c.id === stored) ? stored : list[0].id);
      if (profRes.data) setProfile(profRes.data);
      setReady(true);
    })();
    return () => { cancel = true; };
  }, [userId]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(async () => {
      const dirty = chats.filter((c) => c.messages.length && savedRef.current[c.id] !== c.updated);
      if (!dirty.length) return;
      const { error } = await supabase.from('chats').upsert(
        dirty.map((c) => ({ id: c.id, user_id: userId, title: c.title, messages: c.messages, updated_at: new Date(c.updated).toISOString() }))
      );
      if (error) console.error('No se pudo guardar:', error.message);
      else dirty.forEach((c) => { savedRef.current[c.id] = c.updated; });
    }, 800);
    return () => clearTimeout(t);
  }, [chats, ready, userId]);
  useEffect(() => write(LS.active, chat?.id), [chat?.id]);
  useEffect(() => write(LS.mode, mode), [mode]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [chat?.messages, typing?.pos, loading]);
  useEffect(() => {
    const el = taRef.current; if (!el) return;
    el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  const patchChat = useCallback((id, fn) => setChats((cs) => cs.map((c) => (c.id === id ? { ...fn(c), updated: Date.now() } : c))), []);

  const createChat = useCallback(() => {
    const c = newChat(); setChats((cs) => [c, ...cs]); setActiveId(c.id); setSidebar(false); setInput(''); setImage(null);
    setTimeout(() => taRef.current?.focus(), 50);
  }, []);

  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); createChat(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [createChat]);

  /* Typewriter */
  useEffect(() => {
    if (!typing) return;
    const msg = chat?.messages.find((m) => m.id === typing.id);
    if (!msg) { setTyping(null); return; }
    if (typing.pos >= msg.text.length) { setTyping(null); return; }
    const step = Math.max(2, Math.ceil(msg.text.length / 220));
    const t = setTimeout(() => setTyping((s) => (s ? { ...s, pos: s.pos + step } : s)), 16);
    return () => clearTimeout(t);
  }, [typing, chat]);

  const stopAll = () => {
    abortRef.current?.abort();
    if (typing && chat) {
      const { id, pos } = typing;
      patchChat(chat.id, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === id ? { ...m, text: m.text.slice(0, pos) } : m)) }));
      setTyping(null);
    }
    setLoading(false);
  };

  const generate = async (chatId, msgs) => {
    const ctrl = new AbortController(); abortRef.current = ctrl; setLoading(true);
    const m = MODES[mode];
    try {
      const { data: auth } = await supabase.auth.getSession();
      const { text, model } = await callChatApi({
        token: auth.session?.access_token, messages: msgs, signal: ctrl.signal, temperature: m.temp,
        system: `${system}\n\nModo activo (${m.label}): ${m.directive}`,
      });
      const reply = { id: uid(), role: 'model', text, model };
      patchChat(chatId, (c) => ({ ...c, messages: [...msgs, reply] }));
      setTyping({ id: reply.id, pos: 0 });
    } catch (e) {
      if (e.name !== 'AbortError') {
        patchChat(chatId, (c) => ({ ...c, messages: [...msgs, { id: uid(), role: 'model', text: e.message, error: true }] }));
      }
    } finally { setLoading(false); }
  };

  const send = async (override) => {
    const text = (override ?? input).trim();
    if ((!text && !image) || loading || typing) return;
    if (limitReached) { setModal('pro'); return; }
    const userMsg = { id: uid(), role: 'user', text, image: image ? { mime: image.mime, data: image.data } : undefined };
    const msgs = [...chat.messages, userMsg];
    patchChat(chat.id, (c) => ({ ...c, title: c.messages.length ? c.title : (text || 'Imagen').slice(0, 42), messages: msgs }));
    setInput(''); setImage(null);
    const used = profile.messages_used + 1;
    setProfile((p) => ({ ...p, messages_used: used }));
    supabase.from('profiles').update({ messages_used: used }).eq('id', userId).then(() => {});
    await generate(chat.id, msgs);
  };

  const regenerate = async (msgId) => {
    if (loading) return;
    const idx = chat.messages.findIndex((m) => m.id === msgId);
    const msgs = chat.messages.slice(0, idx);
    patchChat(chat.id, (c) => ({ ...c, messages: msgs }));
    await generate(chat.id, msgs);
  };

  const deleteMessage = (id) => patchChat(chat.id, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== id) }));

  const deleteChat = (id) => {
    if (!window.confirm('¿Eliminar esta conversación?')) return;
    supabase.from('chats').delete().eq('id', id).then(() => {});
    delete savedRef.current[id];
    const rest = chats.filter((c) => c.id !== id);
    if (!rest.length) { const c = newChat(); setChats([c]); setActiveId(c.id); return; }
    setChats(rest); if (id === chat.id) setActiveId(rest[0].id);
  };
  const renameChat = (c) => {
    const t = window.prompt('Nuevo nombre de la conversación', c.title);
    if (t && t.trim()) patchChat(c.id, (x) => ({ ...x, title: t.trim().slice(0, 60) }));
  };
  const exportChat = (c) => {
    const md = `# ${c.title}\n\n` + c.messages.map((m) => `### ${m.role === 'user' ? 'Tú' : 'Ginola AI'}\n\n${m.text}\n`).join('\n');
    const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `${c.title.replace(/[^\w\-áéíóúñ ]+/gi, '').trim() || 'conversacion'}.md`; a.click(); URL.revokeObjectURL(url);
  };

  /* Voz */
  const speak = (m) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingId === m.id) { speechSynthesis.cancel(); setSpeakingId(null); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(m.text.replace(/[#*`>_~|-]/g, ' '));
    u.lang = /[¿¡ñáéíóú]/i.test(m.text) ? 'es-ES' : 'en-US';
    u.onend = u.onerror = () => setSpeakingId(null);
    setSpeakingId(m.id); speechSynthesis.speak(u);
  };
  const toggleDictation = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert('Tu navegador no soporta dictado por voz. Prueba con Chrome o Edge.'); return; }
    if (listening) { recRef.current?.stop(); return; }
    const r = new SR(); r.lang = 'es-ES'; r.interimResults = false; r.continuous = true;
    r.onresult = (e) => {
      const t = Array.from(e.results).slice(e.resultIndex).map((x) => x[0].transcript).join(' ');
      setInput((v) => (v ? `${v} ${t}` : t).trim());
    };
    r.onend = r.onerror = () => setListening(false);
    recRef.current = r; setListening(true); r.start();
  };

  /* Imagen */
  const onFile = (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f || !f.type.startsWith('image/')) return;
    if (f.size > 3 * 1024 * 1024) { alert('La imagen supera los 3 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setImage({ mime: f.type, data: url.split(',')[1], preview: url });
    };
    reader.readAsDataURL(f);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...chats].sort((a, b) => b.updated - a.updated);
    return q ? list.filter((c) => c.title.toLowerCase().includes(q) || c.messages.some((m) => m.text?.toLowerCase().includes(q))) : list;
  }, [chats, query]);

  if (!ready || !chat) return <div className="flex h-full items-center justify-center bg-[#09090B]"><Logo size={40} /></div>;

  const busy = loading || !!typing;
  const lastId = chat.messages[chat.messages.length - 1]?.id;

  /* ───────── Render ───────── */
  return (
    <div className="flex h-full bg-[#09090B] font-sans text-[#F4F4F5]">
      {sidebar && <div className="fixed inset-0 z-30 bg-black/60 md:hidden" onClick={() => setSidebar(false)} />}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-white/10 bg-[#111114] transition-transform md:static md:translate-x-0 ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-2.5 px-4 pb-3 pt-4">
          <Logo />
          <span className="text-[15px] font-semibold tracking-tight text-zinc-50">Ginola AI</span>
        </div>
        <div className="space-y-2 px-3 pb-3">
          <button type="button" onClick={createChat} className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#141418] px-3 py-2.5 text-sm font-medium text-zinc-50 transition hover:bg-white/10">
            <span className="flex items-center gap-2"><Plus size={15} /> Nueva conversación</span>
            <kbd className="rounded border border-white/10 px-1.5 font-mono text-[10px] text-zinc-400">⌘K</kbd>
          </button>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar en el historial"
              className="w-full rounded-xl border border-white/10 bg-[#0d0d10] py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-white/30 focus:outline-none" />
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
          {filtered.length === 0 && <p className="px-3 py-6 text-center text-sm text-zinc-500">Sin resultados para esa búsqueda.</p>}
          {filtered.map((c) => (
            <div key={c.id} className={`group flex items-center rounded-lg pr-1 transition ${c.id === chat.id ? 'bg-white/10' : 'hover:bg-white/5'}`}>
              <button type="button" onClick={() => { setActiveId(c.id); setSidebar(false); }} className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm text-zinc-200">{c.title}</button>
              <div className="hidden gap-0.5 group-hover:flex">
                <button type="button" title="Renombrar" aria-label="Renombrar" onClick={() => renameChat(c)} className="rounded p-1.5 text-zinc-400 hover:text-zinc-50"><Pencil size={13} /></button>
                <button type="button" title="Exportar a .md" aria-label="Exportar" onClick={() => exportChat(c)} className="rounded p-1.5 text-zinc-400 hover:text-zinc-50"><Download size={13} /></button>
                <button type="button" title="Eliminar" aria-label="Eliminar" onClick={() => deleteChat(c.id)} className="rounded p-1.5 text-zinc-400 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-3">
          <div className="rounded-xl border border-white/10 bg-[#141418] p-3">
            <div className="truncate text-sm text-zinc-100" title={session.user.email}>{session.user.email}</div>
            <div className="mt-0.5 font-mono text-xs text-zinc-400">
              {profile.is_pro ? 'Plan Pro' : `Gratis: ${Math.min(profile.messages_used, FREE_LIMIT)}/${FREE_LIMIT} mensajes`}
            </div>
          </div>
          {!profile.is_pro && (
            <button type="button" onClick={() => setModal('pro')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200">
              <Sparkles size={15} /> Mejorar a Pro
            </button>
          )}
          <button type="button" onClick={() => { setSysDraft(system); setModal('settings'); }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-zinc-50">
            <Settings size={15} /> Configuración
          </button>
          <button type="button" onClick={onSignOut}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-400 transition hover:bg-white/5 hover:text-zinc-50">
            <LogOut size={15} /> Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-white/10 bg-[#09090B]/90 px-4 py-3 backdrop-blur">
          <IconBtn label="Menú" onClick={() => setSidebar(true)} className="md:!hidden"><Menu size={16} /></IconBtn>
          <h1 className="min-w-0 flex-1 truncate font-serif text-lg text-zinc-50">{chat.title}</h1>
          <div className="flex rounded-xl border border-white/10 bg-[#111114] p-0.5">
            {Object.entries(MODES).map(([k, v]) => (
              <button key={k} type="button" title={v.hint} onClick={() => setMode(k)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${mode === k ? 'bg-zinc-50 text-zinc-900' : 'text-zinc-400 hover:text-zinc-50'}`}>
                <span className="hidden lg:inline">{v.label}</span>
                <span className="lg:hidden">{v.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-8">
            {chat.messages.length === 0 ? (
              <div className="flex flex-col items-center pt-[10vh] text-center">
                <Logo size={48} />
                <h2 className="mt-6 font-serif text-4xl text-zinc-50">¿Qué quieres resolver hoy?</h2>
                <p className="mt-2 max-w-md text-sm text-zinc-400">Modo actual: {MODES[mode].label.toLowerCase()}. {MODES[mode].hint}</p>
                <div className="mt-10 grid w-full gap-3 sm:grid-cols-2">
                  {STARTERS.map((s) => (
                    <button key={s.t} type="button" onClick={() => { setMode(s.m); send(s.p); }}
                      className="rounded-2xl border border-white/10 bg-[#121215] p-4 text-left transition hover:border-white/25 hover:bg-[#141418]">
                      <div className="text-sm font-semibold text-zinc-50">{s.t}</div>
                      <div className="mt-1 line-clamp-2 text-sm text-zinc-400">{s.p}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {chat.messages.map((m) => {
                  const isTyping = typing?.id === m.id;
                  const shown = isTyping ? m.text.slice(0, typing.pos) : m.text;
                  return m.role === 'user' ? (
                    <div key={m.id} className="group flex flex-col items-end gap-1.5">
                      {m.image && <img alt="Adjunto" src={`data:${m.image.mime};base64,${m.image.data}`} className="max-h-56 rounded-xl border border-white/10" />}
                      {m.text && <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-white/10 bg-[#141418] px-4 py-2.5 text-[15px] text-zinc-50">{m.text}</div>}
                      <div className="opacity-0 transition group-hover:opacity-100">
                        <IconBtn label="Eliminar mensaje" danger onClick={() => deleteMessage(m.id)}><Trash2 size={13} /></IconBtn>
                      </div>
                    </div>
                  ) : (
                    <div key={m.id} className="group flex gap-3">
                      <div className="mt-1 shrink-0"><Logo size={26} /></div>
                      <div className="min-w-0 flex-1">
                        {m.error ? (
                          <div className="whitespace-pre-wrap rounded-xl border border-red-400/30 bg-red-400/5 p-3 font-mono text-xs text-red-300">{m.text}</div>
                        ) : (
                          <div className={`prose-ginola ${isTyping ? 'caret' : ''}`}>
                            <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>{shown}</ReactMarkdown>
                          </div>
                        )}
                        {!isTyping && (
                          <div className="mt-2 flex items-center gap-1.5 opacity-0 transition group-hover:opacity-100">
                            {!m.error && <IconBtn label="Copiar respuesta" onClick={() => copy(m.text, m.id)}>{doneCopy === m.id ? <Check size={13} /> : <Copy size={13} />}</IconBtn>}
                            {!m.error && <IconBtn label="Leer en voz alta" active={speakingId === m.id} onClick={() => speak(m)}>{speakingId === m.id ? <VolumeX size={13} /> : <Volume2 size={13} />}</IconBtn>}
                            {m.id === lastId && <IconBtn label="Regenerar" onClick={() => regenerate(m.id)}><RefreshCw size={13} /></IconBtn>}
                            <IconBtn label="Eliminar mensaje" danger onClick={() => deleteMessage(m.id)}><Trash2 size={13} /></IconBtn>
                            {m.model && <span className="ml-1 font-mono text-[10px] text-zinc-600">{m.model}</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {loading && (
                  <div className="flex items-center gap-3">
                    <Logo size={26} />
                    <div className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-400" style={{ animationDelay: `${i * 150}ms` }} />)}</div>
                  </div>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="px-4 pb-4">
          <div className="mx-auto w-full max-w-3xl">
            {limitReached && (
              <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141418] px-4 py-2.5 text-sm text-zinc-300">
                <span>Has usado tus {FREE_LIMIT} mensajes gratuitos.</span>
                <button type="button" onClick={() => setModal('pro')} className="shrink-0 font-semibold text-zinc-50 underline underline-offset-4">Pasar a Pro</button>
              </div>
            )}
            {image && (
              <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#121215] p-1.5 pr-2">
                <img alt="Vista previa" src={image.preview} className="h-12 w-12 rounded-lg object-cover" />
                <button type="button" aria-label="Quitar imagen" onClick={() => setImage(null)} className="text-zinc-400 hover:text-zinc-50"><X size={14} /></button>
              </div>
            )}
            <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-[#121215] p-2 focus-within:border-white/30">
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
              <IconBtn label="Adjuntar imagen" onClick={() => fileRef.current?.click()} className="border-transparent"><ImagePlus size={16} /></IconBtn>
              <IconBtn label={listening ? 'Detener dictado' : 'Dictar por voz'} active={listening} onClick={toggleDictation} className="border-transparent">
                {listening ? <MicOff size={16} className="text-red-400" /> : <Mic size={16} />}
              </IconBtn>
              <textarea ref={taRef} rows={1} value={input} onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder="Escribe un mensaje…"
                className="max-h-[200px] flex-1 resize-none bg-transparent px-1 py-1.5 text-[15px] text-zinc-50 placeholder:text-zinc-500 focus:outline-none" />
              {busy ? (
                <button type="button" onClick={stopAll} title="Detener" aria-label="Detener" className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-50 text-zinc-900 transition hover:bg-zinc-200"><Square size={13} fill="currentColor" /></button>
              ) : (
                <button type="button" onClick={() => send()} disabled={!input.trim() && !image} title="Enviar" aria-label="Enviar"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-50 text-zinc-900 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-30"><ArrowUp size={16} /></button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-zinc-600">Enter para enviar · Shift + Enter para salto de línea · Ginola AI puede equivocarse.</p>
          </div>
        </div>
      </main>

      {modal === 'settings' && (
        <Modal title="Configuración" onClose={() => setModal(null)}>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-sm font-medium text-zinc-200">System prompt</label>
            <button type="button" onClick={() => setSysDraft(DEFAULT_SYSTEM)} className="flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-50"><RotateCcw size={12} /> Restaurar</button>
          </div>
          <textarea rows={5} value={sysDraft} onChange={(e) => setSysDraft(e.target.value)}
            className="w-full resize-none rounded-xl border border-white/10 bg-[#0d0d10] px-3 py-2 text-sm text-zinc-100 focus:border-white/30 focus:outline-none" />

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5">Cancelar</button>
            <button type="button" onClick={() => {
              const s = sysDraft.trim() || DEFAULT_SYSTEM; setSystem(s); write(LS.sys, s); setModal(null);
            }} className="rounded-xl bg-zinc-50 px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-200">Guardar cambios</button>
          </div>
        </Modal>
      )}
      {modal === 'pro' && (
        <Modal title="Ginola AI Pro" onClose={() => setModal(null)}>
          <p className="font-serif text-lg leading-snug text-zinc-100">Mensajes sin límite y acceso prioritario a los modelos más recientes.</p>
          <ul className="mt-4 space-y-2 text-sm text-zinc-300">
            <li>Conversaciones ilimitadas en todos los modos</li>
            <li>Sin tope mensual de mensajes</li>
            <li>Historial sincronizado en todos tus dispositivos</li>
          </ul>
          <div className="mt-5 rounded-xl border border-white/10 bg-[#0d0d10] p-4 text-sm text-zinc-400">
            El pago todavía no está activo. Aquí se conectará Stripe Checkout: al completarse, un webhook pondrá <span className="font-mono text-zinc-200">is_pro = true</span> en tu perfil.
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5">Cerrar</button>
            <button type="button" disabled className="cursor-not-allowed rounded-xl bg-zinc-50 px-4 py-2 text-sm font-semibold text-zinc-900 opacity-40">Pagar con Stripe (próximamente)</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ───────── Acceso ───────── */
function AuthScreen() {
  const [tab, setTab] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const submit = async (e) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      if (tab === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: 'Cuenta creada. Revisa tu correo para confirmar el acceso y luego inicia sesión.' });
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally { setBusy(false); }
  };

  const field = 'w-full rounded-xl border border-white/10 bg-[#0d0d10] px-3.5 py-2.5 text-sm text-zinc-50 placeholder:text-zinc-600 focus:border-white/30 focus:outline-none';
  return (
    <div className="flex h-full items-center justify-center bg-[#09090B] px-4 font-sans text-[#F4F4F5]">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={48} />
          <h1 className="mt-5 font-serif text-3xl text-zinc-50">Ginola AI</h1>
          <p className="mt-1.5 text-sm text-zinc-400">{tab === 'login' ? 'Inicia sesión para continuar.' : 'Crea tu cuenta gratis: 10 mensajes incluidos.'}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#121215] p-6">
          <div className="mb-5 flex rounded-xl border border-white/10 bg-[#111114] p-0.5">
            {[['login', 'Iniciar sesión'], ['signup', 'Crear cuenta']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => { setTab(k); setMsg(null); }}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${tab === k ? 'bg-zinc-50 text-zinc-900' : 'text-zinc-400 hover:text-zinc-50'}`}>{l}</button>
            ))}
          </div>
          <form onSubmit={submit} className="space-y-3">
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" className={field} />
            <input type="password" required minLength={6} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña (mínimo 6 caracteres)" className={field} />
            {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.text}</p>}
            {!supabaseConfigured && <p className="text-sm text-amber-300">Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local.</p>}
            <button type="submit" disabled={busy || !supabaseConfigured}
              className="w-full rounded-xl bg-zinc-50 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200 disabled:opacity-50">
              {busy ? 'Un momento…' : tab === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <div className="flex h-full items-center justify-center bg-[#09090B]"><Logo size={40} /></div>;
  if (!session) return <AuthScreen />;
  return <ChatApp key={session.user.id} session={session} onSignOut={() => supabase.auth.signOut()} />;
}
