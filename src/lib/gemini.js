const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

/** Orden de preferencia. Solo se usa tal cual si no se puede consultar ListModels. */
export const PREFERRED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash',
  'gemini-flash-latest'
];
const EXCLUDED = /(tts|image|live|embed|transcribe|translate|robotics|omni|audio|aqa|computer-use)/i;

export class GeminiError extends Error {
  constructor(kind, message, { status, retryable = false } = {}) {
    super(message);
    this.name = 'GeminiError';
    this.kind = kind;
    this.status = status;
    this.retryable = retryable; // true => tiene sentido probar el siguiente modelo
  }
}

export function sanitizeKey(raw) {
  if (!raw) return '';
  const cleaned = String(raw).trim().replace(/^["'[\]]+|["'[\]]+$/g, '');
  return /^https?:\/\//i.test(cleaned) ? '' : cleaned;
}
export const isPlausibleKey = (k) => /^\S{20,}$/.test(k);

async function safeFetch(url, init) {
  try {
    return await fetch(url, init);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new GeminiError('network', 'No se pudo conectar con Google. Revisa tu conexión, la VPN o el bloqueador de anuncios.', { retryable: false });
  }
}

async function toApiError(res, model) {
  let apiMsg = '';
  try {
    const body = await res.text();
    try { apiMsg = JSON.parse(body)?.error?.message || ''; } catch { apiMsg = body.slice(0, 300); }
  } catch { /* sin cuerpo */ }
  const s = res.status;
  const tail = apiMsg ? ` (${apiMsg})` : '';
  if (s === 401 || s === 403 || (s === 400 && /api key/i.test(apiMsg)))
    return new GeminiError('auth', `La API Key no es válida o no tiene permiso. Revísala en Configuración.${tail}`, { status: s });
  if (s === 400) return new GeminiError('bad_request', `Google rechazó la petición.${tail}`, { status: s });
  if (s === 404) return new GeminiError('not_found', `El modelo ${model} no existe o no está disponible para tu clave.${tail}`, { status: s, retryable: true });
  if (s === 429) return new GeminiError('quota', `Se alcanzó el límite de uso de ${model}. Espera un momento o revisa tu cuota.${tail}`, { status: s, retryable: true });
  if (s >= 500) return new GeminiError('server', `Google tuvo un error temporal (${s}) con ${model}.${tail}`, { status: s, retryable: true });
  return new GeminiError('unknown', `Error ${s} con ${model}.${tail}`, { status: s });
}

/** Ordena los modelos disponibles: primero los preferidos, luego los Flash estables más nuevos. */
export function orderModels(available) {
  const preferred = PREFERRED_MODELS.filter((m) => available.includes(m));
  const extra = available
    .filter((m) => !PREFERRED_MODELS.includes(m) && /flash/.test(m) && !/preview|exp/.test(m))
    .sort()
    .reverse()
    .slice(0, 3);
  return [...preferred, ...extra];
}

export async function listModels(apiKey, signal) {
  const res = await safeFetch(`${API_BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': apiKey }, signal });
  if (!res.ok) throw await toApiError(res, 'ListModels');
  const data = await res.json();
  return (data.models || [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((id) => id.startsWith('gemini') && !EXCLUDED.test(id));
}

let modelCache = { key: '', models: [], at: 0 };
async function resolveModels(apiKey, signal) {
  if (modelCache.key === apiKey && Date.now() - modelCache.at < 10 * 60_000) return modelCache.models;
  try {
    const ordered = orderModels(await listModels(apiKey, signal));
    const models = ordered.length ? ordered : PREFERRED_MODELS;
    modelCache = { key: apiKey, models, at: Date.now() };
    return models;
  } catch (err) {
    if (err?.name === 'AbortError' || err?.kind === 'auth') throw err;
    return PREFERRED_MODELS; // el descubrimiento falló: probamos la lista estática
  }
}

/** Convierte el historial de la app al formato de Gemini (omite errores/vacíos y fusiona turnos consecutivos). */
export function buildContents(messages) {
  const out = [];
  for (const m of messages) {
    if (m.error || m.pending) continue;
    const parts = [];
    if (m.content) parts.push({ text: m.content });
    if (m.image?.base64) parts.push({ inlineData: { mimeType: m.image.mimeType, data: m.image.base64 } });
    if (!parts.length) continue;
    const role = m.role === 'assistant' ? 'model' : 'user';
    const last = out[out.length - 1];
    if (last?.role === role) last.parts.push(...parts);
    else out.push({ role, parts });
  }
  while (out.length && out[0].role === 'model') out.shift();
  return out;
}

async function streamOne({ apiKey, model, contents, systemPrompt, temperature, signal, onToken }) {
  const res = await safeFetch(`${API_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, // la clave va en cabecera, no en la URL
    signal,
    body: JSON.stringify({
      ...(systemPrompt && { systemInstruction: { parts: [{ text: systemPrompt }] } }),
      contents,
      generationConfig: { temperature }
    })
  });
  if (!res.ok) throw await toApiError(res, model);
  if (!res.body) throw new GeminiError('network', 'La respuesta de Google llegó sin contenido.', { retryable: true });

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  let finishReason = null;
  let blockReason = null;

  const handleLine = (line) => {
    if (!line.startsWith('data:')) return;
    const payload = line.slice(5).trim();
    if (!payload) return;
    let json;
    try { json = JSON.parse(payload); } catch { return; }
    if (json.error) throw new GeminiError('server', json.error.message || 'Error en el stream de Google.', { retryable: true });
    blockReason = json.promptFeedback?.blockReason ?? blockReason;
    const cand = json.candidates?.[0];
    if (cand?.finishReason) finishReason = cand.finishReason;
    const chunk = (cand?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
    if (chunk) { full += chunk; onToken(chunk); }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      lines.forEach(handleLine);
    }
    (buffer + decoder.decode()).split(/\r?\n/).forEach(handleLine);
  } catch (err) {
    if (err?.name === 'AbortError' || err instanceof GeminiError) throw err;
    throw new GeminiError('network', 'Se cortó la conexión mientras llegaba la respuesta.', { retryable: !full });
  }

  if (!full.trim()) {
    if (blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'RECITATION', 'BLOCKLIST'].includes(finishReason))
      throw new GeminiError('blocked', `Google bloqueó esta respuesta por sus filtros de seguridad (${blockReason || finishReason}). Reformula la petición.`);
    throw new GeminiError('empty', `${model} devolvió una respuesta vacía.`, { retryable: true });
  }
  return { text: full, finishReason };
}

/**
 * Genera una respuesta en streaming real (SSE). Prueba los modelos en orden y solo salta al siguiente
 * si el error es del modelo (404/429/5xx/vacío) y aún no se emitió ningún token. Errores de clave o de
 * petición (400/401/403) cortan de inmediato: probar otro modelo no los arregla.
 */
export async function streamGemini({ apiKey, contents, systemPrompt, temperature, signal, onToken }) {
  const models = await resolveModels(apiKey, signal);
  const failures = [];
  for (const model of models) {
    let emitted = false;
    try {
      const { text } = await streamOne({
        apiKey, model, contents, systemPrompt, temperature, signal,
        onToken: (t) => { emitted = true; onToken(t); }
      });
      return { text, model };
    } catch (err) {
      if (!(err instanceof GeminiError)) throw err; // incluye AbortError
      if (emitted || !err.retryable) throw err;
      failures.push(`• ${model}: ${err.message}`);
    }
  }
  throw new GeminiError('unavailable', `Ningún modelo respondió:\n\n${failures.join('\n')}`);
}
