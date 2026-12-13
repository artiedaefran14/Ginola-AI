// Función serverless de Vercel: protege GEMINI_API_KEY (solo vive en el servidor).
const MODELS = ['gemini-2.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-flash-latest'];

async function verifyUser(token) {
  const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!sbUrl || !sbKey) throw new Error('Supabase no está configurado en el servidor.');
  if (!token) return false;
  const r = await fetch(`${sbUrl}/auth/v1/user`, { headers: { apikey: sbKey, Authorization: `Bearer ${token}` } });
  return r.ok;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Falta GEMINI_API_KEY en las variables de entorno del servidor.' });

  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!(await verifyUser(token))) return res.status(401).json({ error: 'Sesión no válida. Vuelve a iniciar sesión.' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }

  const { messages, system, temperature } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: 'Faltan los mensajes.' });

  const contents = messages.map((m) => {
    const parts = [];
    if (m.image?.data) parts.push({ inlineData: { mimeType: m.image.mime, data: m.image.data } });
    parts.push({ text: m.text || ' ' });
    return { role: m.role === 'user' ? 'user' : 'model', parts };
  });
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: String(system || '') }] },
    contents,
    generationConfig: { temperature: typeof temperature === 'number' ? temperature : 0.7 },
  });

  const errors = [];
  for (const modelName of MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body,
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        errors.push(`${modelName}: ${data?.error?.message || `HTTP ${r.status}`}`);
        if (r.status === 401 || r.status === 403) break;
        continue;
      }
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      if (!text) {
        errors.push(`${modelName}: respuesta vacía${data?.promptFeedback?.blockReason ? ` (${data.promptFeedback.blockReason})` : ''}`);
        continue;
      }
      return res.status(200).json({ text, model: modelName });
    } catch (e) {
      errors.push(`${modelName}: ${e.message}`);
    }
  }
  return res.status(502).json({ error: `Ningún modelo respondió.\n${errors.join('\n')}` });
}
