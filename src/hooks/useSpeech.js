import { useCallback, useEffect, useRef, useState } from 'react';

const toPlainText = (md) =>
  md.replace(/```[\s\S]*?```/g, ' bloque de código ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*#>_`|~]/g, '');

export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speakingId, setSpeakingId] = useState(null);
  const idRef = useRef(null);

  const toggle = useCallback((id, text) => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    if (idRef.current === id) { synth.cancel(); idRef.current = null; setSpeakingId(null); return; }
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(toPlainText(text));
    utter.lang = 'es-ES';
    const done = () => { if (idRef.current === id) { idRef.current = null; setSpeakingId(null); } };
    utter.onend = done;
    utter.onerror = done;
    idRef.current = id;
    setSpeakingId(id);
    synth.speak(utter);
  }, [supported]);

  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);
  return { supported, speakingId, toggle };
}
