import { formatTime, slugify } from './utils';

export function exportMarkdown(session) {
  const body = session.messages
    .filter((m) => !m.pending && (m.content || m.image))
    .map((m) => `### ${m.role === 'user' ? 'Usuario' : 'Ginola AI'} (${formatTime(m.createdAt)})\n\n${m.image ? '_[imagen adjunta]_\n\n' : ''}${m.content}`)
    .join('\n\n---\n\n');
  const blob = new Blob([`# Ginola AI — ${session.title}\n\n${body}\n`], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ginola-${slugify(session.title)}-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // revocar de inmediato puede cancelar la descarga
}
