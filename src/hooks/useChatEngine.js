import { useCallback, useEffect, useRef, useState } from 'react';
import { buildContents, GeminiError, streamGemini } from '../lib/gemini';
import { makeTitle, uid } from '../lib/utils';

/**
 * Orquesta el envío: crea los mensajes, lanza el streaming y gestiona cancelación y errores.
 * Cada sesión tiene su propio AbortController, así que detener o cambiar de chat nunca pisa otra respuesta.
 */
export function useChatEngine({ sessions, dispatch, getConfig }) {
  const [busy, setBusy] = useState({});
  const controllers = useRef(new Map());
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;

  useEffect(() => {
    const map = controllers.current;
    return () => map.forEach((c) => c.abort());
  }, []);

  const start = useCallback(async (sessionId, base, text, image) => {
    const { apiKey, systemPrompt, temperature } = getConfig();
    const userMsg = {
      id: uid(), role: 'user', createdAt: Date.now(), image,
      content: text.trim() || 'Analiza esta imagen en detalle.'
    };
    const reply = { id: uid(), role: 'assistant', content: '', createdAt: Date.now(), pending: true };

    dispatch({
      type: 'setMessages', id: sessionId, messages: [...base, userMsg, reply],
      title: base.length === 0 ? makeTitle(userMsg.content) : undefined
    });

    const controller = new AbortController();
    controllers.current.set(sessionId, controller);
    setBusy((b) => ({ ...b, [sessionId]: true }));

    let buffer = '';
    let frame = 0;
    const patch = (p) => dispatch({ type: 'patchMessage', sessionId, id: reply.id, patch: p });
    const flush = () => { frame = 0; patch({ content: buffer }); };

    try {
      const { text: full, model } = await streamGemini({
        apiKey, systemPrompt, temperature,
        contents: buildContents([...base, userMsg]),
        signal: controller.signal,
        onToken: (t) => { buffer += t; if (!frame) frame = requestAnimationFrame(flush); }
      });
      cancelAnimationFrame(frame);
      patch({ content: full, model, pending: false });
    } catch (err) {
      cancelAnimationFrame(frame);
      if (err?.name === 'AbortError') {
        patch({ content: buffer, pending: false, stopped: true });
      } else {
        const message = err instanceof GeminiError ? err.message : `Error inesperado: ${err?.message || err}`;
        if (buffer) patch({ content: buffer, pending: false, stopped: true, errorNote: message });
        else patch({ content: message, pending: false, error: true });
      }
    } finally {
      controllers.current.delete(sessionId);
      setBusy((b) => { const { [sessionId]: _omit, ...rest } = b; return rest; });
    }
  }, [dispatch, getConfig]);

  const send = useCallback((sessionId, text, image = null) => {
    if (controllers.current.has(sessionId)) return false;
    const session = sessionsRef.current.find((s) => s.id === sessionId);
    if (!session || (!text.trim() && !image)) return false;
    start(sessionId, session.messages, text, image);
    return true;
  }, [start]);

  const regenerate = useCallback((sessionId, assistantId) => {
    if (controllers.current.has(sessionId)) return false;
    const session = sessionsRef.current.find((s) => s.id === sessionId);
    if (!session) return false;
    const idx = session.messages.findIndex((m) => m.id === assistantId);
    let u = idx - 1;
    while (u >= 0 && session.messages[u].role !== 'user') u--;
    if (u < 0) return false;
    const userMsg = session.messages[u];
    start(sessionId, session.messages.slice(0, u), userMsg.content, userMsg.image ?? null);
    return true;
  }, [start]);

  const stop = useCallback((sessionId) => controllers.current.get(sessionId)?.abort(), []);

  return { send, regenerate, stop, isBusy: (id) => Boolean(busy[id]) };
}
