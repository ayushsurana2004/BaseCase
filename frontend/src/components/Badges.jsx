import React from 'react';
import { CheckCircle2, Clock, Circle } from 'lucide-react';

export function DifficultyBadge({ difficulty }) {
  const styles = {
    EASY: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    HARD: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  };
  const label = difficulty ? difficulty.charAt(0) + difficulty.slice(1).toLowerCase() : '';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[difficulty] || 'bg-slate-100 text-slate-700'}`}>
      {label}
    </span>
  );
}

export function SheetBadge({ sheetSlug, sheetName }) {
  if (sheetSlug === 'leetcode-bank') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
        BANK
      </span>
    );
  }
  const isA2Z = sheetSlug === 'striver-a2z';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-semibold ${
      isA2Z
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
        : 'bg-zinc-100 text-zinc-800 border border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700'
    }`}>
      {isA2Z ? 'A2Z' : 'MASTER'}
    </span>
  );
}

export function StatusBadge({ status }) {
  if (status === 'SOLVED') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        Solved
      </span>
    );
  }
  if (status === 'ATTEMPTED') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        Attempted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
      <Circle className="w-3.5 h-3.5 text-slate-400" />
      Not Started
    </span>
  );
}

export function ResultBadge({ result }) {
  const map = {
    ACCEPTED: { label: 'Accepted', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    WRONG_ANSWER: { label: 'Wrong Answer', cls: 'text-rose-700 bg-rose-50 border-rose-200' },
    TIME_LIMIT_EXCEEDED: { label: 'Time Limit Exceeded', cls: 'text-amber-700 bg-amber-50 border-amber-200' },
    RUNTIME_ERROR: { label: 'Runtime Error', cls: 'text-orange-700 bg-orange-50 border-orange-200' },
    COMPILATION_ERROR: { label: 'Compilation Error', cls: 'text-red-700 bg-red-50 border-red-200' },
    OTHER: { label: 'Other', cls: 'text-slate-700 bg-slate-100 border-slate-200' },
  };
  const info = map[result] || map.OTHER;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${info.cls}`}>
      {info.label}
    </span>
  );
}

export function formatAccuracy(val) {
  return val === null || val === undefined ? 'N/A' : `${val}%`;
}
