import React, { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* portapapeles no disponible */ }
  };
  return (
    <div className="my-4 rounded-xl border border-white/10 bg-[#0D0D10] overflow-hidden shadow-lg">
      <div className="flex items-center justify-between px-4 py-2 bg-[#16161B] border-b border-white/10 text-[11px] font-mono text-zinc-400">
        <span>{language || 'código'}</span>
        <button type="button" onClick={copy} className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 text-zinc-200 transition-colors">
          {copied ? <><Check className="w-3.5 h-3.5 text-emerald-400" /><span className="text-emerald-400">Copiado</span></> : <><Copy className="w-3.5 h-3.5" /><span>Copiar código</span></>}
        </button>
      </div>
      <pre className="p-4 text-[13px] font-mono leading-relaxed text-zinc-200 overflow-x-auto"><code>{code}</code></pre>
    </div>
  );
}

const components = {
  pre({ children }) {
    const child = Array.isArray(children) ? children[0] : children;
    const lang = /language-([\w-]+)/.exec(child?.props?.className || '')?.[1];
    const code = String(child?.props?.children ?? '').replace(/\n$/, '');
    return <CodeBlock language={lang} code={code} />;
  },
  code: ({ children }) => <code className="px-1.5 py-0.5 mx-0.5 rounded bg-white/10 border border-white/10 font-mono text-[12.5px] text-zinc-100">{children}</code>,
  h1: ({ children }) => <h1 className="text-xl font-bold text-white pt-4 pb-1 border-b border-white/15">{children}</h1>,
  h2: ({ children }) => <h2 className="text-lg font-bold text-white pt-4 pb-1 border-b border-white/15">{children}</h2>,
  h3: ({ children }) => <h3 className="text-base font-semibold text-white pt-3 pb-1 border-b border-white/10">{children}</h3>,
  h4: ({ children }) => <h4 className="text-sm font-semibold text-white pt-3">{children}</h4>,
  p: ({ children }) => <p className="leading-[1.72]">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
  ul: ({ children }) => <ul className="my-2 list-disc pl-5 space-y-1.5 marker:text-zinc-500">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal pl-5 space-y-1.5 marker:text-zinc-500">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="my-3 pl-4 py-1 border-l-2 border-white/40 bg-white/[0.03] rounded-r-lg text-zinc-400 italic text-sm">{children}</blockquote>,
  hr: () => <hr className="my-5 border-white/10" />,
  a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2 decoration-white/40 hover:decoration-white">{children}</a>,
  table: ({ children }) => <div className="my-4 overflow-x-auto rounded-xl border border-white/10"><table className="w-full text-left border-collapse text-xs sm:text-sm">{children}</table></div>,
  thead: ({ children }) => <thead className="bg-white/[0.06] text-white font-medium border-b border-white/10">{children}</thead>,
  tbody: ({ children }) => <tbody className="divide-y divide-white/5">{children}</tbody>,
  th: ({ children }) => <th className="px-3.5 py-2.5">{children}</th>,
  td: ({ children }) => <td className="px-3.5 py-2.5 text-zinc-300">{children}</td>
};

// react-markdown no renderiza HTML crudo y filtra URLs peligrosas (javascript:), así que es seguro por defecto.
function Markdown({ content }) {
  return (
    <div className="space-y-3 text-[15px] leading-[1.7] text-zinc-300 break-words">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{content}</ReactMarkdown>
    </div>
  );
}
export default memo(Markdown);
