import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Heart } from 'lucide-react';
import Layout from '../components/Layout';
import { DifficultyBadge, SheetBadge, StatusBadge } from '../components/Badges';
import { api } from '../api/client';

export default function NotesPage() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getQuestions()
      .then((qs) => setQuestions(qs.filter((q) => q.needsRevision || q.isFavourite)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Revision & Favourites</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Quick access to problems marked for revision or favourited.</p>
      </div>

      <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl border border-slate-200/70 dark:border-indigo-500/20 shadow-sm divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading...</div>
        ) : questions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No favourite or revision questions yet. Mark questions on the Questions page!
          </div>
        ) : (
          questions.map((q) => (
            <Link
              key={q.id}
              to={`/questions/${q.id}`}
              className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 dark:bg-slate-800/70 transition"
            >
              <div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white">{q.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{q.topicName} • {q.pattern}</div>
              </div>
              <div className="flex items-center gap-2.5">
                <DifficultyBadge difficulty={q.difficulty} />
                <SheetBadge sheetSlug={q.sheetSlug} sheetName={q.sheetName} />
                <StatusBadge status={q.status} />
                {q.isFavourite && <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />}
                {q.needsRevision && <Bookmark className="w-4 h-4 fill-amber-500 text-amber-500" />}
              </div>
            </Link>
          ))
        )}
      </div>
    </Layout>
  );
}
