import { Sparkles, Code2, Brain, Feather } from 'lucide-react';

export const STORAGE_KEYS = {
  sessions: 'ginola_studio_sessions_v2',
  apiKey: 'ginola_studio_api_key_v2',
  systemPrompt: 'ginola_studio_sysprompt_v2',
  mode: 'ginola_studio_mode_v2'
};

export const ENV_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();

export const DEFAULT_SYSTEM_PROMPT = `Eres Ginola AI, un asistente avanzado con precisión de ingeniería, claridad y rigor analítico.
Responde en el idioma del usuario (por defecto, español) con un estilo claro, directo y estructurado, sin relleno.
Si no sabes algo o no puedes hacerlo (por ejemplo, generar imágenes), dilo con franqueza y ofrece una alternativa útil.
Cuando generes código, entrega implementaciones completas, limpias y listas para usar.`;

export const MODES = [
  { id: 'standard', label: 'Estándar', icon: Sparkles, temp: 0.5, hint: 'Equilibrio entre velocidad, claridad y precisión.' },
  { id: 'coding', label: 'Programación', icon: Code2, temp: 0.15, hint: 'Arquitectura de software, código limpio y depuración exacta.' },
  { id: 'reasoning', label: 'Razonamiento Profundo', icon: Brain, temp: 0.25, hint: 'Análisis estructurado paso a paso desde primeros principios.' },
  { id: 'creative', label: 'Creativo', icon: Feather, temp: 0.85, hint: 'Ideación estratégica, redacción persuasiva y conceptos originales.' }
];

export const STARTER_CARDS = [
  { tag: 'INGENIERÍA', title: 'Construir una API REST segura con autenticación JWT', prompt: 'Escribe un ejemplo completo y limpio de un servidor API en Node.js con Express, validación de datos, manejo de errores y autenticación JWT listo para producción.' },
  { tag: 'ESTRATEGIA', title: 'Plan de lanzamiento para un producto digital', prompt: 'Diseña una hoja de ruta estratégica en 4 fases para validar, construir y lanzar un producto digital SaaS B2B desde cero hasta los primeros 100 clientes.' },
  { tag: 'ANÁLISIS', title: 'Explicar arquitecturas de IA y agentes autónomos', prompt: 'Explícame con claridad cómo funciona internamente un modelo de lenguaje moderno y qué diferencia a un chatbot convencional de un agente autónomo con herramientas.' },
  { tag: 'PRODUCTIVIDAD', title: 'Optimizar toma de decisiones y resolución de problemas', prompt: 'Dame un marco práctico basado en primeros principios y pensamiento inverso para tomar mejores decisiones técnicas y de negocio bajo incertidumbre.' }
];
