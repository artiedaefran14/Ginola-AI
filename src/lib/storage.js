import { STORAGE_KEYS } from '../config';
import { uid } from './utils';

export const readString = (key, fallback = '') => {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
};
export const writeString = (key, value) => {
  try {
    if (value) localStorage.setItem(key, value); else localStorage.removeItem(key);
    return true;
  } catch { return false; }
};

/** Normaliza datos antiguos (v2 sin migrar) y descarta estados corruptos. */
function normalizeSessions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s) => s && typeof s.id === 'string' && Array.isArray(s.messages))
    .map((s) => ({
      id: s.id,
      title: typeof s.title === 'string' && s.title ? s.title : 'Nueva conversación',
      updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : Date.now(),
      messages: s.messages
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => {
          const legacyError =
            m.engineUsed === 'ERROR' || (typeof m.content === 'string' && m.content.startsWith('No se obtuvo respuesta de Gemini'));
          return {
            id: m.id || uid(),
            role: m.role,
            content: typeof m.content === 'string' ? m.content : '',
            createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
            image: m.image ?? null,
            model: m.model || undefined,
            error: Boolean(m.error || legacyError),
            // una respuesta que quedó "pendiente" al cerrar la pestaña ya no está en curso
            stopped: Boolean(m.stopped || m.pending),
            errorNote: m.errorNote
          };
        })
    }));
}

export function loadSessions() {
  try {
    return normalizeSessions(JSON.parse(localStorage.getItem(STORAGE_KEYS.sessions) || '[]'));
  } catch { return []; }
}

/** Las imágenes en base64 revientan la cuota de localStorage (~5 MB): se guardan solo como referencia. */
export function saveSessions(sessions) {
  const slim = sessions.map((s) => ({
    ...s,
    messages: s.messages.map(({ pending, ...m }) => ({
      ...m,
      image: m.image ? { name: m.image.name, mimeType: m.image.mimeType, expired: true } : null
    }))
  }));
  try { localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(slim)); return true; } catch { return false; }
}
