import { uid } from '../lib/utils';

export const createSession = () => ({ id: uid(), title: 'Nueva conversación', updatedAt: Date.now(), messages: [] });

export function initState(saved) {
  const sessions = saved.length ? saved : [createSession()];
  return { sessions, activeId: sessions[0].id };
}

const mapSession = (state, id, fn) => ({ ...state, sessions: state.sessions.map((s) => (s.id === id ? fn(s) : s)) });

export function chatReducer(state, a) {
  switch (a.type) {
    case 'new': {
      const active = state.sessions.find((s) => s.id === state.activeId);
      if (active && active.messages.length === 0) return state; // no apilar chats vacíos
      const s = createSession();
      return { sessions: [s, ...state.sessions], activeId: s.id };
    }
    case 'select':
      return state.sessions.some((s) => s.id === a.id) ? { ...state, activeId: a.id } : state;
    case 'delete': {
      const rest = state.sessions.filter((s) => s.id !== a.id);
      if (!rest.length) { const s = createSession(); return { sessions: [s], activeId: s.id }; }
      return { sessions: rest, activeId: a.id === state.activeId ? rest[0].id : state.activeId };
    }
    case 'rename':
      return mapSession(state, a.id, (s) => ({ ...s, title: a.title }));
    case 'setMessages':
      return mapSession(state, a.id, (s) => ({ ...s, messages: a.messages, title: a.title ?? s.title, updatedAt: Date.now() }));
    case 'patchMessage':
      return mapSession(state, a.sessionId, (s) => ({
        ...s,
        messages: s.messages.map((m) => (m.id === a.id ? { ...m, ...a.patch } : m))
      }));
    case 'removeMessage':
      return mapSession(state, a.sessionId, (s) => ({ ...s, messages: s.messages.filter((m) => m.id !== a.id) }));
    default:
      return state;
  }
}
