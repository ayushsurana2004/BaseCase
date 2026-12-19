import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Shuffle,
  Terminal,
  AlertTriangle,
  Clock,
  ChevronRight,
  Info,
  Heart,
} from 'lucide-react';
import Layout from '../components/Layout';
import { SheetBadge, ResultBadge, formatAccuracy } from '../components/Badges';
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

    api.getQuestions()
      .then((qs) => {
        if (active) setAllQuestions(qs);
      })
      .catch(() => {});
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
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (loading && !overview) {
    return (
      <Layout range={range} onRangeChange={setRange}>
        <div className="animate-pulse space-y-4">
          <div className="h-24 bg-zinc-200 dark:bg-zinc-900 rounded-xl" />
          <div className="h-24 bg-zinc-200 dark:bg-zinc-900 rounded-xl" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-36 bg-zinc-200 dark:bg-zinc-900 rounded-xl" />
            <div className="h-36 bg-zinc-200 dark:bg-zinc-900 rounded-xl" />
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
      {/* Editorial Header + Quick Launch Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-5 items-stretch">
        <div className="lg:col-span-5 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 uppercase tracking-wider mb-2">
              <span>WORKSPACE // {user?.name?.toUpperCase() || 'AYUSH'}</span>
              <span>{todayStr}</span>
            </div>
            <h1 className="text-2xl font-display font-bold text-zinc-900 dark:text-white tracking-tight">
              Start small. Recurse to mastery.
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
              Independent tracking across A to Z &amp; Master Plan with live submission history.
              {range !== 'all' && (
                <span className="ml-1.5 text-emerald-600 dark:text-amber-400 font-mono font-semibold">
                  [{range === '7d' ? '7D_FILTER' : '30D_FILTER'}]
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Next Recommended Problem Workbench Card */}
        <div className="lg:col-span-7 bg-zinc-900 dark:bg-[#16161b] border border-zinc-800 dark:border-amber-500/30 rounded-xl p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-emerald-400 dark:text-amber-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 dark:bg-amber-400 animate-pulse" />
              {nextRecommended?.status === 'ATTEMPTED' ? 'RESUME_BASE_CASE' : 'NEXT_BASE_CASE'}
            </div>
            {nextRecommended ? (
              <>
                <h2 className="text-lg font-display font-bold text-white truncate">
                  {nextRecommended.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400">
                  <span>{nextRecommended.sheetSlug === 'striver-a2z' ? 'A to Z' : nextRecommended.sheetSlug === 'striver-180' ? 'Master Plan' : 'Problem Bank'}</span>
                  <span>/</span>
                  <span>{nextRecommended.topicName}</span>
                  <span>/</span>
                  <span className={
                    nextRecommended.difficulty === 'EASY' ? 'text-emerald-400' :
                    nextRecommended.difficulty === 'MEDIUM' ? 'text-amber-400' : 'text-rose-400'
                  }>
                    {nextRecommended.difficulty}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-sm text-zinc-300">All problems solved! Pick any problem to review.</p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={pickRandomUnsolved}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono font-semibold border border-zinc-700 transition"
            >
              <Shuffle className="w-3.5 h-3.5" /> RANDOM
            </button>
            {nextRecommended && (
              <Link
                to={`/questions/${nextRecommended.id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 dark:bg-amber-500 dark:hover:bg-amber-400 text-zinc-950 text-xs font-mono font-bold transition"
              >
                <Terminal className="w-3.5 h-3.5" /> OPEN_EDITOR <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Unified 6-Cell Metric Ticker Bar */}
      <div className="bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800 mb-5">
        <div className="p-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Sheet Entries</div>
          <div className="mt-1.5 text-2xl font-mono font-bold text-zinc-900 dark:text-white">{overview?.totalSheetEntries ?? 0}</div>
          <div className="text-[11px] text-zinc-500 mt-0.5">A2Z + 180</div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Unique Qs</div>
          <div className="mt-1.5 text-2xl font-mono font-bold text-zinc-900 dark:text-white">{overview?.totalUniqueQuestions ?? 0}</div>
          <div className="text-[11px] font-mono text-emerald-600 dark:text-amber-400 mt-0.5">{overview?.solvedUniqueQuestions ?? 0} unique solved</div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Solved</div>
          <div className="mt-1.5 text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400">{overview?.solvedSheetEntries ?? 0}</div>
          <div className="text-[11px] font-mono text-zinc-500 mt-0.5">{solvedPct}% • {overview?.unsolvedSheetEntries ?? 0} left</div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Submissions</div>
          <div className="mt-1.5 text-2xl font-mono font-bold text-zinc-900 dark:text-white">{overview?.totalSubmissions ?? 0}</div>
          <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
            {overview?.avgAttemptsPerQuestion != null ? `${overview.avgAttemptsPerQuestion} / Q avg` : '0 / Q'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Accuracy</div>
          <div className="mt-1.5 text-2xl font-mono font-bold text-zinc-900 dark:text-amber-400">{formatAccuracy(accPct)}</div>
          <div className="text-[11px] font-mono text-zinc-500 mt-0.5">{overview?.acceptedSubmissions ?? 0}/{overview?.totalSubmissions ?? 0} AC</div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center justify-between">
            <span>Favourites</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-bold text-zinc-900 dark:text-white">{overview?.favouriteQuestions ?? 0}</div>
          <Link to="/questions?fav=true" className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-amber-400 hover:underline mt-0.5 inline-block">
            VIEW_ALL →
          </Link>
        </div>
      </div>

      {/* Dual Sheet Progress Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        {sheets.map((s) => {
          const isA2Z = s.sheetSlug === 'striver-a2z';
          const filledBlocks = Math.round((s.completionPercent / 100) * 20);
          return (
            <div key={s.sheetId} className="bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                      isA2Z
                        ? 'bg-zinc-900 text-white dark:bg-emerald-500/15 dark:text-emerald-400 dark:border dark:border-emerald-500/30'
                        : 'bg-zinc-900 text-white dark:bg-amber-500/15 dark:text-amber-400 dark:border dark:border-amber-500/30'
                    }`}>
                      {isA2Z ? 'SHEET_01' : 'SHEET_02'}
                    </span>
                    <h2 className="font-display font-bold text-zinc-900 dark:text-white text-base">{s.sheetName}</h2>
                  </div>
                  <div className="text-xs font-mono text-zinc-500 mt-1">
                    ACC: <span className="text-zinc-800 dark:text-zinc-200 font-semibold">{formatAccuracy(s.accuracyPercent)}</span> ({s.acceptedSubmissions}/{s.totalSubmissions})
                  </div>
                </div>
                <Link
                  to={`/questions?sheet=${s.sheetSlug}`}
                  className="text-xs font-mono font-bold px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-900 hover:text-white dark:hover:bg-amber-500 dark:hover:text-zinc-950 transition"
                >
                  OPEN →
                </Link>
              </div>

              {/* 20-segment technical progress bar */}
              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 grid grid-cols-20 gap-1" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
                  {[...Array(20)].map((_, i) => (
                    <div
                      key={i}
                      className={`h-2.5 rounded-sm transition-all ${
                        i < filledBlocks
                          ? isA2Z
                            ? 'bg-emerald-500'
                            : 'bg-zinc-900 dark:bg-amber-500'
                          : 'bg-zinc-100 dark:bg-zinc-800'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm font-mono font-bold text-zinc-900 dark:text-white w-14 text-right">{s.completionPercent}%</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-zinc-500">
                <span>TOTAL:<strong className="text-zinc-900 dark:text-zinc-100 ml-1">{s.totalQuestions}</strong></span>
                <span>SOLVED:<strong className="text-emerald-600 dark:text-emerald-400 ml-1">{s.solved}</strong></span>
                <span>IN_PROG:<strong className="text-amber-600 dark:text-amber-400 ml-1">{s.attempted}</strong></span>
                <span>TODO:<strong className="text-zinc-700 dark:text-zinc-300 ml-1">{s.notStarted}</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Difficulty Distribution & Pattern Analysis */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-5">
        <div className="xl:col-span-5 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display font-bold text-zinc-900 dark:text-white text-base">Difficulty Matrix</h2>
            <div className="inline-flex bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono font-semibold">
              {[
                { key: 'combined', label: 'ALL' },
                { key: 'a2z', label: 'A to Z' },
                { key: '180', label: 'MASTER' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setDiffTab(t.key)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    diffTab === t.key ? 'bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-950' : 'text-zinc-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {activeDiffItems.map((item) => {
              const cfg = {
                EASY: { dot: 'bg-emerald-500', bar: 'bg-emerald-500', label: 'EASY' },
                MEDIUM: { dot: 'bg-amber-500', bar: 'bg-amber-500', label: 'MED' },
                HARD: { dot: 'bg-rose-500', bar: 'bg-rose-500', label: 'HARD' },
              }[item.difficulty];
              return (
                <div key={item.difficulty} className="rounded-lg p-3 bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                    {cfg.label}
                  </div>
                  <div className="text-xs font-mono text-zinc-500">
                    <strong className="text-zinc-900 dark:text-white text-base">{item.solved}</strong>/{item.total}
                  </div>
                  <div className="text-lg font-mono font-bold text-zinc-900 dark:text-white mt-0.5 mb-2">{item.completionPercent}%</div>
                  <div className="h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden mb-1.5">
                    <div className={`h-full ${cfg.bar}`} style={{ width: `${item.completionPercent}%` }} />
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500">ACC {formatAccuracy(item.accuracyPercent)}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-7 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-zinc-900 dark:text-white text-base">Your DSA Pattern Analysis</h2>
              <p className="text-xs text-zinc-500">Click any bar to filter problems by topic</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono font-semibold">
                <button
                  onClick={() => setTopicView('solved')}
                  className={`px-2.5 py-1 rounded-md ${topicView === 'solved' ? 'bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-950' : 'text-zinc-500'}`}
                >
                  SOLVED
                </button>
                <button
                  onClick={() => setTopicView('distribution')}
                  className={`px-2.5 py-1 rounded-md ${topicView === 'distribution' ? 'bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-950' : 'text-zinc-500'}`}
                >
                  TOTAL
                </button>
              </div>
              <select
                value={topicSort}
                onChange={(e) => setTopicSort(e.target.value)}
                className="text-xs font-mono text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2 py-1"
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
                  title={`${t.topicName}: ${t.solved}/${t.totalQuestions} solved (${t.completionPercent}%), Acc: ${formatAccuracy(t.accuracyPercent)}`}
                  className="group flex flex-col items-center h-full justify-end focus:outline-none"
                >
                  <span className="text-xs font-mono font-bold text-zinc-700 dark:text-zinc-300 mb-1 group-hover:text-emerald-600 dark:group-hover:text-amber-400">{val}</span>
                  <div className="w-full max-w-[38px] bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 rounded-t-md flex items-end h-28 overflow-hidden">
                    <div
                      className={`w-full transition-all duration-300 ${
                        topicView === 'solved'
                          ? 'bg-emerald-500 group-hover:bg-emerald-400'
                          : 'bg-zinc-800 dark:bg-amber-500 group-hover:opacity-85'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500 mt-2 truncate w-full text-center group-hover:text-zinc-900 dark:group-hover:text-white">
                    {t.topicName.replace('Dynamic Programming', 'DP').replace('Binary Search Trees', 'BST').replace('Stacks and Queues', 'Stacks')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Performance + Weak Areas + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-zinc-900 dark:text-white text-base">Overall Performance</h2>
            <span title="Accepted Submissions / Total Submissions × 100" className="text-xs font-mono text-zinc-400 flex items-center gap-1 cursor-help">
              <Info className="w-3.5 h-3.5" /> AC/TOT
            </span>
          </div>

          <div className="flex items-center gap-5 mb-4">
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" className="text-zinc-200 dark:text-zinc-800" strokeWidth="3.5" />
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
                <span className="text-base font-mono font-bold text-zinc-900 dark:text-white">{formatAccuracy(accPct)}</span>
                <span className="text-[10px] font-mono text-zinc-400">ACC</span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs font-mono flex-1">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">ACCEPTED</span>
                <strong className="text-emerald-600 dark:text-emerald-400">{overview?.acceptedSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">FAILED</span>
                <strong className="text-rose-600 dark:text-rose-400">{overview?.failedSubmissions ?? 0}</strong>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-zinc-100 dark:border-zinc-800">
                <span className="text-zinc-500">AVG_TO_SOLVE</span>
                <strong className="text-zinc-900 dark:text-amber-400">{overview?.averageAttemptsToSolve ?? 'N/A'}</strong>
              </div>
            </div>
          </div>

          {attemptStats && (
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap gap-2">
              {Object.entries(attemptStats.byLanguage || {}).map(([lang, m]) => (
                <span key={lang} className="text-[11px] font-mono bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 rounded text-zinc-700 dark:text-zinc-300">
                  {lang}: <strong>{formatAccuracy(m.accuracyPercent)}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h2 className="font-display font-bold text-zinc-900 dark:text-white text-base">Topics to Improve</h2>
          </div>

          {weakAreas.length === 0 ? (
            <div className="text-xs font-mono text-zinc-500 py-8 text-center">
              NO_WEAK_PATTERNS_DETECTED
            </div>
          ) : (
            <div className="space-y-2.5">
              {weakAreas.slice(0, 3).map((w) => (
                <button
                  key={w.topicId}
                  onClick={() => navigate(`/questions?topic=${w.topicSlug}`)}
                  className="w-full text-left p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 transition flex items-start justify-between gap-2 group"
                >
                  <div>
                    <div className="font-semibold text-xs text-zinc-900 dark:text-white flex items-center gap-2">
                      {w.topicName}
                      {w.accuracyPercent != null && (
                        <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400">
                          {w.accuracyPercent}%
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">{w.insight}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-zinc-500" />
              <h2 className="font-display font-bold text-zinc-900 dark:text-white text-base">Recent Activity</h2>
            </div>
            <Link to="/questions" className="text-xs font-mono font-semibold text-emerald-600 dark:text-amber-400 hover:underline">
              ALL →
            </Link>
          </div>

          {recent.length === 0 ? (
            <div className="text-xs font-mono text-zinc-500 py-8 text-center">NO_RECENT_ACTIVITY</div>
          ) : (
            <div className="space-y-2.5">
              {recent.slice(0, 5).map((item, idx) => (
                <Link
                  key={`${item.sheetQuestionId}-${idx}`}
                  to={`/questions/${item.sheetQuestionId}`}
                  className="flex items-start justify-between gap-3 p-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-900 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] font-mono font-bold ${
                        item.type === 'SOLVED' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}>
                        {item.type === 'SOLVED' ? 'SOLVED' : 'TRIED'}
                      </span>
                      <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">{item.questionTitle}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <SheetBadge sheetSlug={item.sheetSlug} sheetName={item.sheetName} />
                      <span className="text-[11px] font-mono text-zinc-400">{formatRelativeTime(item.timestamp)}</span>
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
