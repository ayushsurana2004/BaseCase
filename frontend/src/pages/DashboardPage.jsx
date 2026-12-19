import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Layers,
  CheckCircle2,
  Play,
  Target,
  Heart,
  Sparkles,
  Trophy,
  AlertTriangle,
  Clock,
  ArrowRight,
  BarChart2,
  ChevronRight,
  Info,
} from 'lucide-react';
import Layout from '../components/Layout';
import { DifficultyBadge, SheetBadge, ResultBadge, formatAccuracy } from '../components/Badges';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [range, setRange] = useState('all');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [sheets, setSheets] = useState([]);
  const [difficulty, setDifficulty] = useState(null);
  const [diffTab, setDiffTab] = useState('combined');
  const [topics, setTopics] = useState([]);
  const [topicSort, setTopicSort] = useState('most-solved');
  const [topicView, setTopicView] = useState('solved'); // 'solved' | 'distribution'
  const [weakAreas, setWeakAreas] = useState([]);
  const [recent, setRecent] = useState([]);
  const [attemptStats, setAttemptStats] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getOverview(range),
      api.getDashboardSheets(range),
      api.getDifficulty(range),
      api.getTopics(range),
      api.getWeakAreas(range),
      api.getRecentActivity(8),
      api.getAttemptStats(range),
    ])
      .then(([ov, sh, df, tp, wk, rc, as]) => {
        if (!active) return;
        setOverview(ov);
        setSheets(sh);
        setDifficulty(df);
        setTopics(tp);
        setWeakAreas(wk);
        setRecent(rc);
        setAttemptStats(as);
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [range]);

  const sortedTopics = useMemo(() => {
    const copy = [...topics];
    switch (topicSort) {
      case 'least-solved':
        return copy.sort((a, b) => a.solved - b.solved);
      case 'highest-accuracy':
        return copy.sort((a, b) => (b.accuracyPercent ?? -1) - (a.accuracyPercent ?? -1));
      case 'lowest-accuracy':
        return copy.sort((a, b) => (a.accuracyPercent ?? 999) - (b.accuracyPercent ?? 999));
      case 'most-attempted':
        return copy.sort((a, b) => b.totalSubmissions - a.totalSubmissions);
      case 'least-attempted':
        return copy.sort((a, b) => a.totalSubmissions - b.totalSubmissions);
      case 'most-solved':
      default:
        return copy.sort((a, b) => b.solved - a.solved);
    }
  }, [topics, topicSort]);

  const topTopics = sortedTopics.slice(0, 8);
  const maxBarValue = useMemo(() => {
    if (topTopics.length === 0) return 1;
    const vals = topTopics.map((t) => (topicView === 'solved' ? t.solved : t.totalQuestions));
    return Math.max(1, ...vals);
  }, [topTopics, topicView]);

  const activeDiffItems = useMemo(() => {
    if (!difficulty) return [];
    if (diffTab === 'a2z') return difficulty.a2z || [];
    if (diffTab === '180') return difficulty.striver180 || [];
    return difficulty.combined || [];
  }, [difficulty, diffTab]);

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (loading && !overview) {
    return (
      <Layout range={range} onRangeChange={setRange}>
        <div className="animate-pulse space-y-6">
          <div className="h-10 w-64 bg-slate-200 rounded-xl" />
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-28 bg-white rounded-2xl border border-slate-100" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="h-36 bg-white rounded-2xl" />
            <div className="h-36 bg-white rounded-2xl" />
          </div>
        </div>
      </Layout>
    );
  }

  const solvedPct = overview?.totalSheetEntries
    ? ((overview.solvedSheetEntries * 100) / overview.totalSheetEntries).toFixed(1)
    : '0.0';

  const accPct = overview?.overallAccuracyPercent;
  const donutDash = accPct !== null && accPct !== undefined ? accPct : 0;

  return (
    <Layout range={range} onRangeChange={setRange}>
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Hey {user?.name || 'Ayush'}! 👋
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track your progress, analyse your performance and keep improving.
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 self-start sm:self-auto">
          {todayStr}
          {range !== 'all' && (
            <span className="ml-2 text-indigo-600 font-semibold">
              • Submissions: {range === '7d' ? 'Last 7 days' : 'Last 30 days'}
            </span>
          )}
        </div>
      </div>

      {/* 2. Overall Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </span>
            Total Sheet Entries
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">{overview?.totalSheetEntries ?? 0}</div>
          <div className="text-xs text-slate-400 mt-0.5">(A2Z + 180)</div>
        </div>

        <div className="bg-gradient-to-br from-blue-50/80 to-white rounded-2xl p-4 border border-blue-100 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            Unique Questions
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">{overview?.totalUniqueQuestions ?? 0}</div>
          <div className="text-xs text-blue-600 font-medium mt-0.5">
            {overview?.solvedUniqueQuestions ?? 0} unique solved
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
            Solved Entries
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">{overview?.solvedSheetEntries ?? 0}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {solvedPct}% • {overview?.unsolvedSheetEntries ?? 0} left
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="w-6 h-6 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <Play className="w-3.5 h-3.5" />
            </span>
            Total Attempts
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">{overview?.totalSubmissions ?? 0}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {overview?.avgAttemptsPerQuestion != null ? `Avg: ${overview.avgAttemptsPerQuestion} per Q` : 'No attempts yet'}
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-50/70 to-white rounded-2xl p-4 border border-emerald-100 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Target className="w-3.5 h-3.5" />
            </span>
            Accuracy
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">{formatAccuracy(accPct)}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            ({overview?.acceptedSubmissions ?? 0} / {overview?.totalSubmissions ?? 0})
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-50/60 to-white rounded-2xl p-4 border border-rose-100 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span className="w-6 h-6 rounded-lg bg-rose-100 text-rose-500 flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 fill-rose-500" />
            </span>
            Favourites
          </div>
          <div className="mt-2.5 text-2xl font-bold text-slate-900">{overview?.favouriteQuestions ?? 0}</div>
          <Link to="/questions?fav=true" className="text-xs font-semibold text-indigo-600 hover:underline mt-0.5 inline-block">
            View all →
          </Link>
        </div>
      </div>

      {/* 3. Two Separate Sheet Progress Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        {sheets.map((s) => {
          const isA2Z = s.sheetSlug === 'striver-a2z';
          return (
            <div key={s.sheetId} className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                    isA2Z ? 'bg-blue-100 text-blue-700' : 'bg-violet-100 text-violet-700'
                  }`}>
                    {isA2Z ? 'A' : <Trophy className="w-4 h-4" />}
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">{s.sheetName}</h2>
                    <span className="text-xs text-slate-400">
                      Accuracy: {formatAccuracy(s.accuracyPercent)} ({s.acceptedSubmissions}/{s.totalSubmissions})
                    </span>
                  </div>
                </div>
                <Link
                  to={`/questions?sheet=${s.sheetSlug}`}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                >
                  View <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isA2Z ? 'bg-gradient-to-r from-blue-500 to-indigo-500' : 'bg-gradient-to-r from-violet-500 to-purple-600'
                    }`}
                    style={{ width: `${s.completionPercent}%` }}
                  />
                </div>
                <span className="text-sm font-bold text-slate-800 w-14 text-right">{s.completionPercent}%</span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Total: <strong className="text-slate-800">{s.totalQuestions}</strong></span>
                <span className="text-slate-300">|</span>
                <span>Solved: <strong className="text-emerald-600">{s.solved}</strong></span>
                <span className="text-slate-300">|</span>
                <span>Attempted: <strong className="text-amber-600">{s.attempted}</strong></span>
                <span className="text-slate-300">|</span>
                <span>Not Started: <strong className="text-slate-700">{s.notStarted}</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Difficulty Distribution & 5. Your DSA Pattern Analysis */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 mb-6">
        {/* Difficulty Distribution */}
        <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-indigo-600" />
              <h2 className="font-bold text-slate-900 text-base">Difficulty Distribution</h2>
            </div>
            <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              {[
                { key: 'combined', label: 'Combined' },
                { key: 'a2z', label: 'A2Z' },
                { key: '180', label: '180' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setDiffTab(t.key)}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    diffTab === t.key ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {activeDiffItems.map((item) => {
              const cfg = {
                EASY: { dot: 'bg-emerald-500', bar: 'bg-emerald-500', label: 'Easy' },
                MEDIUM: { dot: 'bg-amber-400', bar: 'bg-amber-400', label: 'Medium' },
                HARD: { dot: 'bg-rose-500', bar: 'bg-rose-500', label: 'Hard' },
              }[item.difficulty];
              return (
                <div key={item.difficulty} className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                    <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                    {cfg.label}
                  </div>
                  <div className="text-sm text-slate-500">
                    <strong className="text-slate-900 text-base">{item.solved}</strong> / {item.total}
                  </div>
                  <div className="text-xl font-bold text-slate-900 mt-1 mb-2">{item.completionPercent}%</div>
                  <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden mb-2">
                    <div className={`h-full rounded-full ${cfg.bar}`} style={{ width: `${item.completionPercent}%` }} />
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Att: {item.attempted} • Acc: {formatAccuracy(item.accuracyPercent)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Your DSA Pattern Analysis */}
        <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <span className="text-amber-500">💡</span>
                Your DSA Pattern Analysis
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Click any topic bar to view its filtered questions</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-xs font-medium">
                <button
                  onClick={() => setTopicView('solved')}
                  className={`px-2.5 py-1 rounded-md ${topicView === 'solved' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                >
                  Solved
                </button>
                <button
                  onClick={() => setTopicView('distribution')}
                  className={`px-2.5 py-1 rounded-md ${topicView === 'distribution' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                >
                  Total Qs
                </button>
              </div>
              <select
                value={topicSort}
                onChange={(e) => setTopicSort(e.target.value)}
                className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
              >
                <option value="most-solved">Most Solved</option>
                <option value="least-solved">Least Solved</option>
                <option value="highest-accuracy">Highest Accuracy</option>
                <option value="lowest-accuracy">Lowest Accuracy</option>
                <option value="most-attempted">Most Attempted</option>
                <option value="least-attempted">Least Attempted</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-3 items-end h-44 pt-4">
            {topTopics.map((t) => {
              const val = topicView === 'solved' ? t.solved : t.totalQuestions;
              const pct = Math.max(6, Math.round((val / maxBarValue) * 100));
              return (
                <button
                  key={t.topicId}
                  onClick={() => navigate(`/questions?topic=${t.topicSlug}`)}
                  title={`${t.topicName}: ${t.solved}/${t.totalQuestions} solved (${t.completionPercent}%), Accuracy: ${formatAccuracy(t.accuracyPercent)}`}
                  className="group flex flex-col items-center h-full justify-end focus:outline-none"
                >
                  <span className="text-xs font-bold text-slate-700 mb-1">{val}</span>
                  <div className="w-full max-w-[38px] bg-slate-100 rounded-t-lg flex items-end h-28 overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 group-hover:opacity-85 ${
                        topicView === 'solved'
                          ? 'bg-gradient-to-t from-blue-600 to-indigo-500'
                          : 'bg-gradient-to-t from-violet-600 to-purple-500'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-600 mt-2 truncate w-full text-center group-hover:text-indigo-600">
                    {t.topicName.replace('Dynamic Programming', 'DP').replace('Binary Search Trees', 'BST').replace('Stacks and Queues', 'Stacks')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 6. Overall Performance + 7. Topics to Improve + 8. Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Overall Performance (Accuracy + Avg Attempts) */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 text-base">Overall Performance</h2>
            <span
              title="Submission Accuracy = Accepted Submissions / Total Submissions × 100"
              className="text-xs text-slate-400 flex items-center gap-1 cursor-help"
            >
              <Info className="w-3.5 h-3.5" /> Formula
            </span>
          </div>

          <div className="flex items-center gap-5 mb-4">
            {/* SVG Donut */}
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#f1f5f9" strokeWidth="3.5" />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="3.5"
                  strokeDasharray={`${donutDash}, 100`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold text-slate-900">{formatAccuracy(accPct)}</span>
                <span className="text-[10px] text-slate-400 font-medium">Accuracy</span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs flex-1">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Accepted
                </span>
                <strong className="text-slate-900">{overview?.acceptedSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-rose-500" /> Failed
                </span>
                <strong className="text-slate-900">{overview?.failedSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-slate-500">Total Submissions</span>
                <strong className="text-slate-900">{overview?.totalSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-500">Avg Attempts to Solve</span>
                <strong className="text-indigo-600">{overview?.averageAttemptsToSolve ?? 'N/A'}</strong>
              </div>
            </div>
          </div>

          {/* Language & Difficulty Accuracy Pills */}
          {attemptStats && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
              {Object.entries(attemptStats.byLanguage || {}).map(([lang, m]) => (
                <span key={lang} className="text-[11px] bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg text-slate-700 font-medium">
                  {lang}: <strong>{formatAccuracy(m.accuracyPercent)}</strong> ({m.accepted}/{m.total})
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Topics to Improve (Weak Areas) */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <h2 className="font-bold text-slate-900 text-base">Topics to Improve</h2>
          </div>

          {weakAreas.length === 0 ? (
            <div className="text-sm text-slate-500 py-8 text-center">
              Great job! Record more attempts to uncover pattern-level weak areas.
            </div>
          ) : (
            <div className="space-y-3">
              {weakAreas.slice(0, 3).map((w) => (
                <button
                  key={w.topicId}
                  onClick={() => navigate(`/questions?topic=${w.topicSlug}`)}
                  className="w-full text-left p-3 rounded-xl bg-amber-50/50 hover:bg-amber-50 border border-amber-100/80 transition flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                      {w.topicName}
                      {w.accuracyPercent != null && (
                        <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                          {w.accuracyPercent}% acc
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{w.insight}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <h2 className="font-bold text-slate-900 text-base">Recent Activity</h2>
            </div>
            <Link to="/questions" className="text-xs font-semibold text-indigo-600 hover:underline">
              View all →
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="text-sm text-slate-500 py-8 text-center">
              No activity yet. Start solving questions!
            </div>
          ) : (
            <div className="space-y-3">
              {recent.slice(0, 5).map((item, idx) => (
                <Link
                  key={`${item.sheetQuestionId}-${idx}`}
                  to={`/questions/${item.sheetQuestionId}`}
                  className="flex items-start justify-between gap-3 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${
                        item.type === 'SOLVED' ? 'text-emerald-600' : 'text-blue-600'
                      }`}>
                        {item.type === 'SOLVED' ? 'Solved' : 'Attempted'}
                      </span>
                      <span className="text-sm font-semibold text-slate-800 truncate">{item.questionTitle}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <SheetBadge sheetSlug={item.sheetSlug} sheetName={item.sheetName} />
                      <span className="text-[11px] text-slate-400">{formatRelativeTime(item.timestamp)}</span>
                      {item.attemptResult && <ResultBadge result={item.attemptResult} />}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
