import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { formatAccuracy } from '../components/Badges';
import { api } from '../api/client';

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState('all');
  const [topics, setTopics] = useState([]);
  const [attemptStats, setAttemptStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getTopics(range), api.getAttemptStats(range)])
      .then(([tp, as]) => {
        setTopics(tp);
        setAttemptStats(as);
      })
      .finally(() => setLoading(false));
  }, [range]);

  return (
    <Layout range={range} onRangeChange={setRange}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Deep Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Accuracy formula: <code className="bg-slate-200/70 px-1.5 py-0.5 rounded text-xs">Accepted Submissions / Total Submissions × 100</code>
        </p>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading analytics...</div>
      ) : (
        <div className="space-y-6">
          {/* Sheet, Difficulty & Language Accuracy Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
              <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Sheet-wise Accuracy</h2>
              <div className="space-y-2.5 text-sm">
                {Object.entries(attemptStats?.bySheet || {}).map(([slug, m]) => (
                  <div key={slug} className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">{slug === 'striver-a2z' ? "Striver's A2Z" : "Striver's 180"}</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatAccuracy(m.accuracyPercent)} <span className="text-xs font-normal text-slate-400">({m.accepted}/{m.total})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
              <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Difficulty-wise Accuracy</h2>
              <div className="space-y-2.5 text-sm">
                {Object.entries(attemptStats?.byDifficulty || {}).map(([diff, m]) => (
                  <div key={diff} className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-400">{diff.charAt(0) + diff.slice(1).toLowerCase()}</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatAccuracy(m.accuracyPercent)} <span className="text-xs font-normal text-slate-400">({m.accepted}/{m.total})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
              <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Language-wise Accuracy</h2>
              <div className="space-y-2.5 text-sm">
                {Object.entries(attemptStats?.byLanguage || {}).length === 0 ? (
                  <span className="text-xs text-slate-400">No submissions recorded yet.</span>
                ) : (
                  Object.entries(attemptStats?.byLanguage || {}).map(([lang, m]) => (
                    <div key={lang} className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-400">{lang}</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatAccuracy(m.accuracyPercent)} <span className="text-xs font-normal text-slate-400">({m.accepted}/{m.total})</span>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Full Topic Table */}
          <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm overflow-x-auto">
            <h2 className="font-bold text-slate-900 dark:text-white text-base mb-4">Complete Topic & Pattern Breakdown</h2>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-indigo-500/20 text-xs text-slate-400 font-semibold">
                  <th className="pb-3 pr-4">Topic</th>
                  <th className="pb-3 pr-4">Total Qs</th>
                  <th className="pb-3 pr-4">Solved</th>
                  <th className="pb-3 pr-4">Attempted</th>
                  <th className="pb-3 pr-4">Not Started</th>
                  <th className="pb-3 pr-4">Completion %</th>
                  <th className="pb-3 pr-4">Submissions</th>
                  <th className="pb-3 pr-4">Accuracy</th>
                  <th className="pb-3">Avg Attempts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {topics.map((t) => (
                  <tr
                    key={t.topicId}
                    onClick={() => navigate(`/questions?topic=${t.topicSlug}`)}
                    className="hover:bg-slate-50 dark:bg-slate-800/70 cursor-pointer transition"
                  >
                    <td className="py-3 pr-4 font-semibold text-indigo-600">{t.topicName}</td>
                    <td className="py-3 pr-4">{t.totalQuestions}</td>
                    <td className="py-3 pr-4 text-emerald-600 font-semibold">{t.solved}</td>
                    <td className="py-3 pr-4 text-amber-600">{t.attempted}</td>
                    <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{t.notStarted}</td>
                    <td className="py-3 pr-4 font-semibold">{t.completionPercent}%</td>
                    <td className="py-3 pr-4">{t.totalSubmissions}</td>
                    <td className="py-3 pr-4 font-semibold">{formatAccuracy(t.accuracyPercent)}</td>
                    <td className="py-3">{t.avgAttemptsToSolve ?? 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}
