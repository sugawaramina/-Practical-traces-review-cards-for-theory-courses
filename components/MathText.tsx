'use client';

import katex from 'katex';
import { useMemo } from 'react';

function Inline({ text }: { text: string }) {
  const parts = useMemo(() => text.split(/(\$[^$]+\$)/g), [text]);
  return (
    <>
      {parts.map((p, i) =>
        p.length > 2 && p.startsWith('$') && p.endsWith('$') ? (
          <span
            key={i}
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(p.slice(1, -1), { throwOnError: false, displayMode: false }),
            }}
          />
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** 极简渲染：支持空行分段和 $...$ 行内公式，不做完整 markdown */
export default function MathText({ text, className }: { text: string; className?: string }) {
  const lines = text.split('\n');
  return (
    <div className={className}>
      {lines.map((line, i) =>
        line.trim() === '' ? (
          <div key={i} className="h-2" />
        ) : (
          <p key={i} className="leading-relaxed">
            <Inline text={line} />
          </p>
        ),
      )}
    </div>
  );
}
