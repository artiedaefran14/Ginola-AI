import { useCallback, useEffect, useRef, useState } from 'react';

export function useDictation(onText) {
  const Ctor = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const cb = useRef(onText);
  cb.current = onText;

  const toggle = useCallback(() => {
    if (!Ctor) return;
    if (recRef.current) { recRef.current.stop(); return; }
    const rec = new Ctor();
    rec.lang = 'es-ES';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onstart = () => { setListening(true); setError(''); };
    rec.onresult = (e) => {
      const t = Array.from(e.results).map((r) => r[0].transcript).join(' ').trim();
      if (t) cb.current(t);
    };
    rec.onerror = (e) =>
      setError(e.error === 'not-allowed' ? 'Permiso de micrófono denegado.' : e.error === 'no-speech' ? 'No se detectó voz.' : 'Error de dictado.');
    rec.onend = () => { recRef.current = null; setListening(false); };
    recRef.current = rec;
    rec.start();
  }, [Ctor]);

  useEffect(() => () => recRef.current?.abort(), []);
  return { supported: Boolean(Ctor), listening, error, toggle };
}
