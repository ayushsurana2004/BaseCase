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
  Flame,
  Shuffle,
  Zap,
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
  const [topicView, setTopicView] = useState('solved');
  const [weakAreas, setWeakAreas] = useState([]);
  const [recent, setRecent] = useState([]);
  const [attemptStats, setAttemptStats] = useState(null);
  const [allQuestions, setAllQuestions] = useState([]);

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
      api.getQuestions(),
    ])
      .then(([ov, sh, df, tp, wk, rc, as, qs]) => {
        if (!active) return;
        setOverview(ov);
        setSheets(sh);
        setDifficulty(df);
        setTopics(tp);
        setWeakAreas(wk);
        setRecent(rc);
        setAttemptStats(as);
        setAllQuestions(qs);
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [range]);

  const nextRecommended = useMemo(() => {
    const inProgress = allQuestions.find((q) => q.status === 'ATTEMPTED');
    if (inProgress) return inProgress;
    return allQuestions.find((q) => q.status === 'NOT_STARTED') || null;
  }, [allQuestions]);

  const pickRandomUnsolved = () => {
    const pool = allQuestions.filter((q) => q.status !== 'SOLVED');
    const target = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : allQuestions[0];
    if (target) navigate(`/questions/${target.id}`);
  };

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
          <div className="h-32 bg-slate-200 rounded-3xl" />
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-28 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl border border-slate-100 dark:border-indigo-500/20" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="h-36 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl" />
            <div className="h-36 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl" />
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
      {/* 1. Header + Motivational Hero Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Hey {user?.name || 'Ayush'}! 👋
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track your progress, sharpen weak patterns, and conquer today&apos;s problems.
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-sm self-start sm:self-auto">
          {todayStr}
          {range !== 'all' && (
            <span className="ml-2 text-indigo-600 font-semibold">
              • Submissions: {range === '7d' ? 'Last 7 days' : 'Last 30 days'}
            </span>
          )}
        </div>
      </div>

      {/* Quick Launch Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#13162b] via-[#1f2451] to-[#4338ca] p-5 sm:p-6 text-white shadow-lg shadow-indigo-900/15 mb-6">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-purple-500/20 blur-2xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-200 bg-white/10 px-3 py-1 rounded-full">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              {nextRecommended?.status === 'ATTEMPTED' ? 'Resume In-Progress Problem' : 'Recommended Next Problem'}
            </div>
            {nextRecommended ? (
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white flex flex-wrap items-center gap-2.5">
                  {nextRecommended.title}
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/15 text-indigo-100">
                    {nextRecommended.sheetSlug === 'striver-a2z' ? 'A2Z Sheet' : "Striver's 180"}
                  </span>
                </h2>
                <p className="text-xs sm:text-sm text-indigo-200 mt-1">
                  {nextRecommended.topicName} • {nextRecommended.pattern} • {nextRecommended.difficulty}
                </p>
              </div>
            ) : (
              <p className="text-sm text-indigo-100">All problems solved! Pick any problem to review.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={pickRandomUnsolved}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold border border-white/15 transition"
            >
              <Shuffle className="w-4 h-4" /> Random Problem
            </button>
            {nextRecommended && (
              <Link
                to={`/questions/${nextRecommended.id}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-indigo-950 hover:bg-indigo-50 text-xs sm:text-sm font-bold shadow-md transition"
              >
                <Zap className="w-4 h-4 text-indigo-600" /> Solve Now <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 2. Overall Statistics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-4 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </span>
            Total Entries
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">{overview?.totalSheetEntries ?? 0}</div>
          <div className="text-xs text-slate-400 mt-0.5">A2Z + Striver 180</div>
        </div>

        <div className="bg-gradient-to-br from-blue-50/90 to-white dark:from-blue-950/40 dark:to-slate-900 rounded-2xl p-4 border border-blue-100 dark:border-blue-900/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            Unique Qs
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">{overview?.totalUniqueQuestions ?? 0}</div>
          <div className="text-xs text-blue-600 font-semibold mt-0.5">
            {overview?.solvedUniqueQuestions ?? 0} unique solved
          </div>
        </div>

        <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-4 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
            Solved Entries
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">{overview?.solvedSheetEntries ?? 0}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="text-emerald-600 font-semibold">{solvedPct}%</span> • {overview?.unsolvedSheetEntries ?? 0} left
          </div>
        </div>

        <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-4 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <Play className="w-3.5 h-3.5" />
            </span>
            Total Attempts
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">{overview?.totalSubmissions ?? 0}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {overview?.avgAttemptsPerQuestion != null ? `Avg: ${overview.avgAttemptsPerQuestion} per Q` : 'No attempts yet'}
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-50/80 to-white dark:from-emerald-950/40 dark:to-slate-900 rounded-2xl p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Target className="w-3.5 h-3.5" />
            </span>
            Accuracy
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">{formatAccuracy(accPct)}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {overview?.acceptedSubmissions ?? 0} / {overview?.totalSubmissions ?? 0} accepted
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-50/70 to-white dark:from-rose-950/40 dark:to-slate-900 rounded-2xl p-4 border border-rose-100 dark:border-rose-900/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-500 flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 fill-rose-500" />
            </span>
            Favourites
          </div>
          <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">{overview?.favouriteQuestions ?? 0}</div>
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
            <div
              key={s.sheetId}
              className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm hover:shadow-md transition-all"
            >
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shadow-sm ${
                    isA2Z ? 'bg-blue-600 text-white' : 'bg-gradient-to-br from-violet-600 to-purple-600 text-white'
                  }`}>
                    {isA2Z ? 'A2Z' : <Trophy className="w-4 h-4" />}
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 dark:text-white text-base">{s.sheetName}</h2>
                    <span className="text-xs text-slate-400">
                      Submission Accuracy: <strong className="text-slate-600 dark:text-slate-400">{formatAccuracy(s.accuracyPercent)}</strong> ({s.acceptedSubmissions}/{s.totalSubmissions})
                    </span>
                  </div>
                </div>
                <Link
                  to={`/questions?sheet=${s.sheetSlug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-slate-900 hover:bg-indigo-600 px-3.5 py-2 rounded-xl transition"
                >
                  Practice <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex items-center gap-3 mb-3.5">
                <div className="flex-1 h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isA2Z ? 'bg-gradient-to-r from-blue-500 to-indigo-600' : 'bg-gradient-to-r from-violet-500 to-purple-600'
                    }`}
                    style={{ width: `${s.completionPercent}%` }}
                  />
                </div>
                <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100 w-14 text-right">{s.completionPercent}%</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  Total: {s.totalQuestions}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
                  Solved: {s.solved}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold">
                  Attempted: {s.attempted}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 font-medium">
                  Not Started: {s.notStarted}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Difficulty Distribution & 5. Your DSA Pattern Analysis */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 mb-6">
        <div className="xl:col-span-5 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-indigo-600" />
              <h2 className="font-bold text-slate-900 dark:text-white text-base">Difficulty Distribution</h2>
            </div>
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
              {[
                { key: 'combined', label: 'Combined' },
                { key: 'a2z', label: 'A2Z' },
                { key: '180', label: '180' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setDiffTab(t.key)}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    diffTab === t.key ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3.5">
            {activeDiffItems.map((item) => {
              const cfg = {
                EASY: { dot: 'bg-emerald-500', bar: 'bg-emerald-500', bg: 'bg-emerald-50/50 border-emerald-100', label: 'Easy' },
                MEDIUM: { dot: 'bg-amber-400', bar: 'bg-amber-400', bg: 'bg-amber-50/50 border-amber-100', label: 'Medium' },
                HARD: { dot: 'bg-rose-500', bar: 'bg-rose-500', bg: 'bg-rose-50/50 border-rose-100', label: 'Hard' },
              }[item.difficulty];
              return (
                <div key={item.difficulty} className={`rounded-xl p-3.5 border ${cfg.bg}`}>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                    {cfg.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <strong className="text-slate-900 dark:text-white text-base">{item.solved}</strong> / {item.total}
                  </div>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 mb-2">{item.completionPercent}%</div>
                  <div className="h-1.5 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-full overflow-hidden mb-2">
                    <div className={`h-full rounded-full ${cfg.bar}`} style={{ width: `${item.completionPercent}%` }} />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Acc: <strong>{formatAccuracy(item.accuracyPercent)}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-7 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                <span className="text-amber-500">💡</span>
                Your DSA Pattern Analysis
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Click any bar to practice that topic directly</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs font-medium">
                <button
                  onClick={() => setTopicView('solved')}
                  className={`px-2.5 py-1 rounded-md ${topicView === 'solved' ? 'bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  Solved
                </button>
                <button
                  onClick={() => setTopicView('distribution')}
                  className={`px-2.5 py-1 rounded-md ${topicView === 'distribution' ? 'bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  Total Qs
                </button>
              </div>
              <select
                value={topicSort}
                onChange={(e) => setTopicSort(e.target.value)}
                className="text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5"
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
              const pct = Math.max(8, Math.round((val / maxBarValue) * 100));
              return (
                <button
                  key={t.topicId}
                  onClick={() => navigate(`/questions?topic=${t.topicSlug}`)}
                  title={`${t.topicName}: ${t.solved}/${t.totalQuestions} solved (${t.completionPercent}%), Accuracy: ${formatAccuracy(t.accuracyPercent)}`}
                  className="group flex flex-col items-center h-full justify-end focus:outline-none"
                >
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 group-hover:text-indigo-600 transition">{val}</span>
                  <div className="w-full max-w-[40px] bg-slate-100 dark:bg-slate-800 rounded-t-xl flex items-end h-28 overflow-hidden">
                    <div
                      className={`w-full rounded-t-xl transition-all duration-300 group-hover:brightness-110 ${
                        topicView === 'solved'
                          ? 'bg-gradient-to-t from-blue-600 to-indigo-400'
                          : 'bg-gradient-to-t from-violet-600 to-purple-400'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-2 truncate w-full text-center group-hover:text-indigo-600">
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
        <div className="lg:col-span-4 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 dark:text-white text-base">Overall Performance</h2>
            <span
              title="Submission Accuracy = Accepted Submissions / Total Submissions × 100"
              className="text-xs text-slate-400 flex items-center gap-1 cursor-help"
            >
              <Info className="w-3.5 h-3.5" /> Formula
            </span>
          </div>

          <div className="flex items-center gap-5 mb-4">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#fee2e2" strokeWidth="3.5" />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3.5"
                  strokeDasharray={`${donutDash}, 100`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">{formatAccuracy(accPct)}</span>
                <span className="text-[10px] text-slate-400 font-medium">Accuracy</span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs flex-1">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Accepted
                </span>
                <strong className="text-slate-900 dark:text-white">{overview?.acceptedSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-rose-500" /> Failed
                </span>
                <strong className="text-slate-900 dark:text-white">{overview?.failedSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-indigo-500/20">
                <span className="text-slate-500 dark:text-slate-400">Total Submissions</span>
                <strong className="text-slate-900 dark:text-white">{overview?.totalSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-500 dark:text-slate-400">Avg Attempts to Solve</span>
                <strong className="text-indigo-600">{overview?.averageAttemptsToSolve ?? 'N/A'}</strong>
              </div>
            </div>
          </div>

          {attemptStats && (
            <div className="pt-3 border-t border-slate-100 dark:border-indigo-500/20 flex flex-wrap gap-2">
              {Object.entries(attemptStats.byLanguage || {}).map(([lang, m]) => (
                <span key={lang} className="text-[11px] bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-lg text-slate-700 dark:text-slate-300 font-medium">
                  {lang}: <strong>{formatAccuracy(m.accuracyPercent)}</strong> ({m.accepted}/{m.total})
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <h2 className="font-bold text-slate-900 dark:text-white text-base">Topics to Improve</h2>
          </div>

          {weakAreas.length === 0 ? (
            <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Great job! Record more attempts to uncover pattern-level weak areas.
            </div>
          ) : (
            <div className="space-y-3">
              {weakAreas.slice(0, 3).map((w) => (
                <button
                  key={w.topicId}
                  onClick={() => navigate(`/questions?topic=${w.topicSlug}`)}
                  className="w-full text-left p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/30 hover:bg-amber-50 dark:hover:bg-amber-950/50 border border-amber-100/80 dark:border-amber-900/50 transition flex items-start justify-between gap-2 group"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      {w.topicName}
                      {w.accuracyPercent != null && (
                        <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                          {w.accuracyPercent}% acc
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{w.insight}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0 mt-1 transition" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-5 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <h2 className="font-bold text-slate-900 dark:text-white text-base">Recent Activity</h2>
            </div>
            <Link to="/questions" className="text-xs font-semibold text-indigo-600 hover:underline">
              View all →
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No activity yet. Start solving questions!
            </div>
          ) : (
            <div className="space-y-3">
              {recent.slice(0, 5).map((item, idx) => (
                <Link
                  key={`${item.sheetQuestionId}-${idx}`}
                  to={`/questions/${item.sheetQuestionId}`}
                  className="flex items-start justify-between gap-3 p-2 rounded-xl hover:bg-slate-50 dark:bg-slate-800/70 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${
                        item.type === 'SOLVED' ? 'text-emerald-600' : 'text-blue-600'
                      }`}>
                        {item.type === 'SOLVED' ? 'Solved' : 'Attempted'}
                      </span>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{item.questionTitle}</span>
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
