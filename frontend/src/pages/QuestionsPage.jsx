import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Heart, Bookmark, ExternalLink, RotateCcw } from 'lucide-react';
import Layout from '../components/Layout';
import { DifficultyBadge, SheetBadge, StatusBadge } from '../components/Badges';
import { api } from '../api/client';

const DIFF_WEIGHT = { EASY: 1, MEDIUM: 2, HARD: 3 };

export default function QuestionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [questions, setQuestions] = useState([]);
  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [sheetFilter, setSheetFilter] = useState(searchParams.get('sheet') || 'all');
  const [topicFilter, setTopicFilter] = useState(searchParams.get('topic') || 'all');
  const [patternFilter, setPatternFilter] = useState('all');
  const [diffFilter, setDiffFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [favOnly, setFavOnly] = useState(searchParams.get('fav') === 'true');
  const [revOnly, setRevOnly] = useState(searchParams.get('rev') === 'true');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sortBy, setSortBy] = useState('number-asc');

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getSheets(), api.getQuestions()])
      .then(([sh, qs]) => {
        setSheets(sh);
        setQuestions(qs);
      })
      .finally(() => setLoading(false));
  }, []);

  // Sync URL params when navigated from dashboard
  useEffect(() => {
    const s = searchParams.get('sheet');
    const t = searchParams.get('topic');
    const f = searchParams.get('fav');
    const q = searchParams.get('q');
    if (s) setSheetFilter(s);
    if (t) setTopicFilter(t);
    if (f === 'true') setFavOnly(true);
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const topics = useMemo(() => {
    const map = new Map();
    questions.forEach((q) => map.set(q.topicSlug, q.topicName));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [questions]);

  const patterns = useMemo(() => {
    const set = new Set();
    questions.forEach((q) => {
      if (q.pattern && (topicFilter === 'all' || q.topicSlug === topicFilter)) {
        set.add(q.pattern);
      }
    });
    return [...set].sort();
  }, [questions, topicFilter]);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    const list = questions.filter((item) => {
      if (sheetFilter !== 'all' && item.sheetSlug !== sheetFilter) return false;
      if (topicFilter !== 'all' && item.topicSlug !== topicFilter) return false;
      if (patternFilter !== 'all' && item.pattern !== patternFilter) return false;
      if (diffFilter !== 'all' && item.difficulty !== diffFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (favOnly && !item.isFavourite) return false;
      if (revOnly && !item.needsRevision) return false;
      if (qLower && !item.title.toLowerCase().includes(qLower) && !item.topicName.toLowerCase().includes(qLower)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'diff-asc':
          return DIFF_WEIGHT[a.difficulty] - DIFF_WEIGHT[b.difficulty] || a.questionNumber - b.questionNumber;
        case 'diff-desc':
          return DIFF_WEIGHT[b.difficulty] - DIFF_WEIGHT[a.difficulty] || a.questionNumber - b.questionNumber;
        case 'recent-attempt':
          return (new Date(b.lastAttemptedAt || 0).getTime()) - (new Date(a.lastAttemptedAt || 0).getTime());
        case 'least-attempted':
          return (new Date(a.lastAttemptedAt || 0).getTime()) - (new Date(b.lastAttemptedAt || 0).getTime());
        case 'most-attempts':
          return b.attemptCount - a.attemptCount;
        case 'least-attempts-count':
          return a.attemptCount - b.attemptCount;
        case 'recent-solved':
          return (new Date(b.solvedAt || 0).getTime()) - (new Date(a.solvedAt || 0).getTime());
        case 'number-asc':
        default:
          return a.sheetId - b.sheetId || a.displayOrder - b.displayOrder;
      }
    });
  }, [questions, sheetFilter, topicFilter, patternFilter, diffFilter, statusFilter, favOnly, revOnly, search, sortBy]);

  const summary = useMemo(() => {
    const total = filtered.length;
    const solved = filtered.filter((q) => q.status === 'SOLVED').length;
    const attempted = filtered.filter((q) => q.status === 'ATTEMPTED').length;
    const notStarted = total - solved - attempted;
    const pct = total === 0 ? 0 : Math.round((solved * 1000) / total) / 10;
    return { total, solved, attempted, notStarted, pct };
  }, [filtered]);

  const toggleFav = async (item) => {
    const next = !item.isFavourite;
    setQuestions((prev) => prev.map((q) => (q.id === item.id ? { ...q, isFavourite: next } : q)));
    await api.updateProgress(item.id, { isFavourite: next });
  };

  const toggleRev = async (item) => {
    const next = !item.needsRevision;
    setQuestions((prev) => prev.map((q) => (q.id === item.id ? { ...q, needsRevision: next } : q)));
    await api.updateProgress(item.id, { needsRevision: next });
  };

  const changeStatus = async (item, status) => {
    const res = await api.updateProgress(item.id, { status });
    setQuestions((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, status: res.status, solvedAt: res.solvedAt } : q))
    );
  };

  const resetFilters = () => {
    setSheetFilter('all');
    setTopicFilter('all');
    setPatternFilter('all');
    setDiffFilter('all');
    setStatusFilter('all');
    setFavOnly(false);
    setRevOnly(false);
    setSearch('');
    setSortBy('number-asc');
    setSearchParams({});
  };

  const a2zCount = sheets.find((s) => s.slug === 'striver-a2z')?.totalQuestions ?? 0;
  const s180Count = sheets.find((s) => s.slug === 'striver-180')?.totalQuestions ?? 0;

  return (
    <Layout searchQuery={search} onSearchSubmit={(val) => setSearch(val)}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Questions</h1>
          <p className="text-sm text-slate-500">Independent tracking for Striver&apos;s A2Z & Striver&apos;s 180</p>
        </div>
        <button
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-xl self-start"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
        </button>
      </div>

      {/* Compact Progress Summary */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <span>Showing: <strong className="text-slate-900">{summary.total}</strong></span>
          <span>Solved: <strong className="text-emerald-600">{summary.solved}</strong></span>
          <span>Attempted: <strong className="text-amber-600">{summary.attempted}</strong></span>
          <span>Not Started: <strong className="text-slate-600">{summary.notStarted}</strong></span>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-64">
          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${summary.pct}%` }} />
          </div>
          <span className="text-xs font-bold text-slate-800">{summary.pct}%</span>
        </div>
      </div>

      {/* Sheet Selector Tabs + Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm mb-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: `All Sheets (${a2zCount + s180Count})` },
              { key: 'striver-a2z', label: `A2Z DSA Sheet (${a2zCount})` },
              { key: 'striver-180', label: `Striver's 180 (${s180Count})` },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setSheetFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                  sheetFilter === tab.key
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setFavOnly(!favOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                favOnly ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favOnly ? 'fill-rose-500 text-rose-500' : ''}`} />
              Favourites
            </button>
            <button
              onClick={() => setRevOnly(!revOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                revOnly ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${revOnly ? 'fill-amber-500 text-amber-500' : ''}`} />
              Revision
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <select
            value={topicFilter}
            onChange={(e) => { setTopicFilter(e.target.value); setPatternFilter('all'); }}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="all">All Topics</option>
            {topics.map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </select>

          <select
            value={patternFilter}
            onChange={(e) => setPatternFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="all">All Patterns</option>
            {patterns.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="all">All Difficulties</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="all">All Statuses</option>
            <option value="SOLVED">Solved</option>
            <option value="ATTEMPTED">Attempted</option>
            <option value="NOT_STARTED">Not Started</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="number-asc">Sort: Question Number</option>
            <option value="diff-asc">Sort: Easy to Hard</option>
            <option value="diff-desc">Sort: Hard to Easy</option>
            <option value="recent-attempt">Sort: Most Recently Attempted</option>
            <option value="least-attempted">Sort: Least Attempted</option>
            <option value="most-attempts">Sort: Highest Attempts</option>
            <option value="least-attempts-count">Sort: Lowest Attempts</option>
            <option value="recent-solved">Sort: Recently Solved</option>
          </select>
        </div>
      </div>

      {/* Questions List */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading questions...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No questions match your current filters.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((q) => (
              <div
                key={q.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="text-xs font-bold text-slate-400 w-8 pt-0.5 shrink-0">#{q.questionNumber}</span>
                  <div className="min-w-0">
                    <Link
                      to={`/questions/${q.id}`}
                      className="font-semibold text-sm text-slate-900 hover:text-indigo-600 transition block truncate"
                    >
                      {q.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                      <span>{q.topicName}</span>
                      {q.pattern && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-400">{q.pattern}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <DifficultyBadge difficulty={q.difficulty} />
                  <SheetBadge sheetSlug={q.sheetSlug} sheetName={q.sheetName} />

                  <select
                    value={q.status}
                    onChange={(e) => changeStatus(q, e.target.value)}
                    className="text-xs font-semibold rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700"
                  >
                    <option value="NOT_STARTED">Not Started</option>
                    <option value="ATTEMPTED">Attempted</option>
                    <option value="SOLVED">Solved</option>
                  </select>

                  <Link
                    to={`/questions/${q.id}`}
                    className="text-xs font-medium text-slate-500 hover:text-indigo-600 w-20 text-right"
                  >
                    {q.attemptCount > 0 ? `${q.attemptCount} ${q.attemptCount === 1 ? 'attempt' : 'attempts'}` : '—'}
                  </Link>

                  <button
                    onClick={() => toggleFav(q)}
                    title="Toggle Favourite"
                    className="p-1.5 rounded-lg hover:bg-slate-100"
                  >
                    <Heart className={`w-4 h-4 ${q.isFavourite ? 'fill-rose-500 text-rose-500' : 'text-slate-300'}`} />
                  </button>

                  <button
                    onClick={() => toggleRev(q)}
                    title="Toggle Needs Revision"
                    className="p-1.5 rounded-lg hover:bg-slate-100"
                  >
                    <Bookmark className={`w-4 h-4 ${q.needsRevision ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />
                  </button>

                  {q.leetcodeUrl && (
                    <a
                      href={q.leetcodeUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Open on LeetCode"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
