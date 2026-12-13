export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const formatTime = (ts) =>
  new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

export function formatWhen(ts) {
  const d = new Date(ts);
  const now = new Date();
  return d.toDateString() === now.toDateString()
    ? formatTime(ts)
    : d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
}

export const makeTitle = (text) => {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 40 ? `${clean.slice(0, 40)}…` : clean || 'Nueva conversación';
};

export const slugify = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'chat';
