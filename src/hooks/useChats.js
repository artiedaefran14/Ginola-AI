import { useEffect, useReducer, useRef } from 'react';
import { chatReducer, initState } from '../state/chatReducer';
import { loadSessions, saveSessions } from '../lib/storage';

export function useChats() {
  const [state, dispatch] = useReducer(chatReducer, undefined, () => initState(loadSessions()));
  const latest = useRef(state.sessions);
  latest.current = state.sessions;

  // Guardado con debounce: durante el streaming cambia el estado en cada frame.
  useEffect(() => {
    const t = setTimeout(() => saveSessions(state.sessions), 500);
    return () => clearTimeout(t);
  }, [state.sessions]);

  useEffect(() => {
    const flush = () => saveSessions(latest.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  return [state, dispatch];
}
