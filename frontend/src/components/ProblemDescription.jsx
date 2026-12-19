import React, { useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

function renderInlineFormatting(text) {
  // Highlight expressions like 10^5, O(n), nums[i], <=, >=
  const parts = text.split(/(`[^`]+`|\b[a-zA-Z_][a-zA-Z0-9_]*\[[^\]]+\]|\bO\([^)]+\))/g);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-[12px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^[a-zA-Z_][a-zA-Z0-9_]*\[[^\]]+\]$/.test(part) || /^O\([^)]+\)$/.test(part)) {
      return (
        <code key={i} className="px-1.5 py-0.5 mx-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 font-mono text-[12px]">
          {part}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export default function ProblemDescription({ description, expandedDefault = false }) {
  const [expanded, setExpanded] = useState(expandedDefault);
  if (!description) return null;

  const lines = description.split('\n');
  const blocks = [];
  let currentExample = null;
  let inConstraints = false;
  let constraints = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (/^Example\s*\d*\s*:/i.test(line)) {
      if (currentExample) blocks.push({ type: 'example', ...currentExample });
      currentExample = { title: line.replace(/:$/, ''), items: [] };
      inConstraints = false;
      continue;
    }

    if (/^Constraints\s*:/i.test(line)) {
      if (currentExample) {
        blocks.push({ type: 'example', ...currentExample });
        currentExample = null;
      }
      inConstraints = true;
      continue;
    }

    if (/^Follow[- ]up\s*:/i.test(line)) {
      if (currentExample) {
        blocks.push({ type: 'example', ...currentExample });
        currentExample = null;
      }
      if (inConstraints && constraints.length > 0) {
        blocks.push({ type: 'constraints', items: constraints });
        constraints = [];
      }
      inConstraints = false;
      blocks.push({ type: 'followup', text: line });
      continue;
    }

    if (currentExample) {
      currentExample.items.push(line);
    } else if (inConstraints) {
      constraints.push(line.replace(/^[•\-*]\s*/, ''));
    } else {
      blocks.push({ type: 'para', text: line });
    }
  }

  if (currentExample) blocks.push({ type: 'example', ...currentExample });
  if (constraints.length > 0) blocks.push({ type: 'constraints', items: constraints });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-600 dark:text-amber-400"
        >
          {expanded ? <><Minimize2 className="w-3 h-3" /> Compact</> : <><Maximize2 className="w-3 h-3" /> Expand Full Description</>}
        </button>
      </div>

      <div className={`space-y-3.5 pr-1 ${expanded ? '' : 'max-h-[340px] overflow-y-auto'}`}>
        {blocks.map((b, idx) => {
          if (b.type === 'para') {
            return (
              <p key={idx} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {renderInlineFormatting(b.text)}
              </p>
            );
          }

          if (b.type === 'example') {
            return (
              <div key={idx} className="rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700 border-l-4 border-l-emerald-500 dark:border-l-amber-500 p-3.5 shadow-sm">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">{b.title}</div>
                <div className="space-y-1 font-mono text-xs text-slate-700 dark:text-slate-300">
                  {b.items.map((item, j) => {
                    const match = item.match(/^(Input:|Output:|Explanation:)\s*(.*)$/i);
                    if (match) {
                      return (
                        <div key={j} className="leading-relaxed">
                          <span className="font-bold text-slate-900 dark:text-white">{match[1]} </span>
                          <span className={match[1].toLowerCase().startsWith('explanation') ? 'font-sans text-slate-600 dark:text-slate-300' : ''}>
                            {match[2]}
                          </span>
                        </div>
                      );
                    }
                    return <div key={j}>{item}</div>;
                  })}
                </div>
              </div>
            );
          }

          if (b.type === 'constraints') {
            return (
              <div key={idx} className="rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 p-3.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">Constraints</div>
                <ul className="space-y-1.5">
                  {b.items.map((c, j) => (
                    <li key={j} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <span className="text-indigo-500 mt-0.5">•</span>
                      <code className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200/70 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                        {c}
                      </code>
                    </li>
                  ))}
                </ul>
              </div>
            );
          }

          if (b.type === 'followup') {
            return (
              <div key={idx} className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-800 px-3.5 py-2.5 text-xs text-indigo-900 dark:text-indigo-200 font-medium">
                {renderInlineFormatting(b.text)}
              </div>
            );
          }

          return null;
        })}
      </div>
    </div>
  );
}
