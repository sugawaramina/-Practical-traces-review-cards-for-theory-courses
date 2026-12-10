'use client';

import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';

/**
 * 卡片背面渲染：支持 Markdown（加粗、列表、表格）+ KaTeX（$...$ 行内、$$...$$ 块级）。
 * 锚点里的 cardBack 就是按这个格式写的。
 */
export default function MathText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          strong: ({ children }) => <strong className="font-semibold text-neutral-900">{children}</strong>,
          ul: ({ children }) => <ul className="my-1 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-1 list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          h1: ({ children }) => <p className="mt-2 font-semibold text-neutral-900">{children}</p>,
          h2: ({ children }) => <p className="mt-2 font-semibold text-neutral-900">{children}</p>,
          h3: ({ children }) => <p className="mt-2 font-semibold text-neutral-900">{children}</p>,
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-neutral-300 px-2 py-1 font-medium text-neutral-600">{children}</th>
          ),
          td: ({ children }) => <td className="border-b border-neutral-100 px-2 py-1 align-top">{children}</td>,
          code: ({ children }) => (
            <code className="rounded bg-neutral-100 px-1 py-0.5 font-mono text-[0.85em]">{children}</code>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-neutral-300 pl-3 text-neutral-600">{children}</blockquote>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
