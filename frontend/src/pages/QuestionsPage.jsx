import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Heart,
  Bookmark,
  ExternalLink,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Check,
  FileText,
  Layers,
  List,
  BookOpen,
  Terminal,
} from 'lucide-react';
import Layout from '../components/Layout';
import { DifficultyBadge, SheetBadge } from '../components/Badges';
import { api } from '../api/client';

const DIFF_WEIGHT = { EASY: 1, MEDIUM: 2, HARD: 3 };

const A2Z_TOPIC_ORDER = [
  'Basics',
  'Maths',
  'Hashing',
  'Sorting',
  'Arrays',
  'Binary Search',
  'Strings',
  'Linked Lists',
  'Recursion',
  'Backtracking',
  'Bit Manipulation',
  'Stacks and Queues',
  'Sliding Window',
  'Two Pointers',
  'Heaps',
  'Greedy',
  'Trees',
  'Binary Search Trees',
  'Graphs',
  'Dynamic Programming',
  'Tries',
];

function getTopicRank(topicName) {
  const idx = A2Z_TOPIC_ORDER.indexOf(topicName);
  return idx === -1 ? 999 : idx;
}

export default function QuestionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [questions, setQuestions] = useState([]);
  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState('accordion'); // 'accordion' | 'list'
  const [sheetFilter, setSheetFilter] = useState(searchParams.get('sheet') || 'all');
  const [topicFilter, setTopicFilter] = useState(searchParams.get('topic') || 'all');
  const [patternFilter, setPatternFilter] = useState('all');
  const [diffFilter, setDiffFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [favOnly, setFavOnly] = useState(searchParams.get('fav') === 'true');
  const [revOnly, setRevOnly] = useState(searchParams.get('rev') === 'true');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sortBy, setSortBy] = useState('number-asc');
  const [page, setPage] = useState(1);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const PAGE_SIZE = 60;

  // Accordion open state: keys like "ch:<chapterKey>" and "sec:<chapterKey>::<sectionKey>"
  const [openChapters, setOpenChapters] = useState({});
  const [openSections, setOpenSections] = useState({});

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getSheets(), api.getQuestions()])
      .then(([sh, qs]) => {
        setSheets(sh);
        setQuestions(qs);
        // Auto-open the first chapter and its first section like the reference UI
        if (qs.length > 0) {
          const firstCh = `${qs[0].sheetSlug}::${qs[0].chapter || qs[0].topicName}`;
          const firstSec = `${firstCh}::${qs[0].section || qs[0].pattern || 'General'}`;
          setOpenChapters({ [firstCh]: true });
          setOpenSections({ [firstSec]: true });
        }
      })
      .finally(() => setLoading(false));
  }, []);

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

  const baseQuestions = useMemo(() => {
    if (sheetFilter !== 'all') {
      return questions.filter((item) => item.sheetSlug === sheetFilter);
    }
    // Deduplicate by questionId for the unified "All" view (prefer leetcode-bank entry)
    const byQId = new Map();
    for (const q of questions) {
      const existing = byQId.get(q.questionId);
      if (!existing || q.sheetSlug === 'leetcode-bank') {
        byQId.set(q.questionId, q);
      }
    }
    return [...byQId.values()];
  }, [questions, sheetFilter]);

  const uniqueTotalCount = useMemo(() => {
    const ids = new Set();
    questions.forEach((q) => ids.add(q.questionId));
    return ids.size;
  }, [questions]);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    const list = baseQuestions.filter((item) => {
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
          if (sheetFilter === 'all') {
            return getTopicRank(a.topicName) - getTopicRank(b.topicName) ||
              a.topicName.localeCompare(b.topicName) ||
              DIFF_WEIGHT[a.difficulty] - DIFF_WEIGHT[b.difficulty] ||
              a.questionNumber - b.questionNumber;
          }
          return a.sheetId - b.sheetId || a.displayOrder - b.displayOrder;
      }
    });
  }, [baseQuestions, sheetFilter, topicFilter, patternFilter, diffFilter, statusFilter, favOnly, revOnly, search, sortBy]);

  // Group into Chapter -> Section/Pattern for accordion view
  const groupedChapters = useMemo(() => {
    const chMap = new Map();
    for (const q of filtered) {
      const chTitle = sheetFilter === 'all' ? q.topicName : (q.chapter || q.topicName);
      const chKey = sheetFilter === 'all' ? `all::${chTitle}` : `${q.sheetSlug}::${chTitle}`;
      if (!chMap.has(chKey)) {
        chMap.set(chKey, {
          key: chKey,
          title: chTitle,
          sheetSlug: q.sheetSlug,
          sheetName: q.sheetName,
          sections: new Map(),
          total: 0,
          solved: 0,
        });
      }
      const ch = chMap.get(chKey);
      ch.total++;
      if (q.status === 'SOLVED') ch.solved++;

      const secTitle = sheetFilter === 'all'
        ? (q.difficulty.charAt(0) + q.difficulty.slice(1).toLowerCase())
        : (q.section || q.pattern || 'General');
      const secKey = `${chKey}::${secTitle}`;
      if (!ch.sections.has(secKey)) {
        ch.sections.set(secKey, {
          key: secKey,
          title: secTitle,
          items: [],
          total: 0,
          solved: 0,
        });
      }
      const sec = ch.sections.get(secKey);
      sec.items.push(q);
      sec.total++;
      if (q.status === 'SOLVED') sec.solved++;
    }

    return [...chMap.values()].map((ch) => ({
      ...ch,
      sections: [...ch.sections.values()],
    }));
  }, [filtered]);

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

  const toggleSolvedCheckbox = async (item) => {
    const nextStatus = item.status === 'SOLVED' ? 'NOT_STARTED' : 'SOLVED';
    const res = await api.updateProgress(item.id, { status: nextStatus });
    setQuestions((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, status: res.status, solvedAt: res.solvedAt } : q))
    );
  };

  const changeStatus = async (item, status) => {
    const res = await api.updateProgress(item.id, { status });
    setQuestions((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, status: res.status, solvedAt: res.solvedAt } : q))
    );
  };

  const toggleChapter = (key) => {
    setOpenChapters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allExpanded = useMemo(() => {
    if (groupedChapters.length === 0) return false;
    return groupedChapters.every((ch) => openChapters[ch.key]);
  }, [groupedChapters, openChapters]);

  const toggleExpandCollapseAll = () => {
    if (allExpanded) {
      setOpenChapters({});
      setOpenSections({});
    } else {
      const chObj = {};
      const secObj = {};
      groupedChapters.forEach((ch) => {
        chObj[ch.key] = true;
        ch.sections.forEach((s) => {
          secObj[s.key] = true;
        });
      });
      setOpenChapters(chObj);
      setOpenSections(secObj);
    }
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
  const bankCount = sheets.find((s) => s.slug === 'leetcode-bank')?.totalQuestions ?? 0;

  useEffect(() => {
    setPage(1);
  }, [sheetFilter, topicFilter, patternFilter, diffFilter, statusFilter, favOnly, revOnly, search, sortBy]);

  const pagedList = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  return (
    <Layout searchQuery={search} onSearchSubmit={(val) => setSearch(val)}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Problems</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">BaseCase — Problem Bank, A to Z &amp; Master Plan</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Single Expand All / Collapse All Toggle */}
          <button
            type="button"
            onClick={() => {
              if (viewMode !== 'accordion') setViewMode('accordion');
              toggleExpandCollapseAll();
            }}
            className="inline-flex items-center gap-2.5 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition"
          >
            <span>{allExpanded ? 'Collapse All' : 'Expand All'}</span>
            <span className={`relative inline-flex h-4 w-8 items-center rounded-full transition-colors ${
              allExpanded ? 'bg-emerald-500 dark:bg-amber-500' : 'bg-zinc-300 dark:bg-zinc-700'
            }`}>
              <span className={`inline-block h-3 w-3 transform rounded-full bg-white dark:bg-zinc-950 transition-transform ${
                allExpanded ? 'translate-x-4' : 'translate-x-1'
              }`} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-zinc-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 rounded-xl transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Compact Progress Summary */}
      <div className="bg-white dark:bg-[#121216] rounded-2xl p-4 border border-slate-200/70 dark:border-zinc-800 shadow-sm mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <span>Showing: <strong className="text-slate-900 dark:text-white">{summary.total}</strong></span>
          <span>Solved: <strong className="text-emerald-600">{summary.solved}</strong></span>
          <span>Attempted: <strong className="text-amber-600">{summary.attempted}</strong></span>
          <span>Not Started: <strong className="text-slate-600 dark:text-slate-400">{summary.notStarted}</strong></span>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-64">
          <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-zinc-900 dark:bg-amber-500 dark:text-zinc-950 rounded-full transition-all" style={{ width: `${summary.pct}%` }} />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{summary.pct}%</span>
        </div>
      </div>

      {/* Sheet Selector Tabs + Filters */}
      <div className="bg-white dark:bg-[#121216] rounded-2xl p-4 border border-slate-200/70 dark:border-zinc-800 shadow-sm mb-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 pb-3">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: `All (${uniqueTotalCount})` },
              { key: 'striver-a2z', label: `A to Z (${a2zCount})` },
              { key: 'striver-180', label: `Master Plan (${s180Count})` },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setSheetFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition ${
                  sheetFilter === tab.key
                    ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-zinc-950 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70'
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
                favOnly ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-white dark:bg-[#121216] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favOnly ? 'fill-rose-500 text-rose-500' : ''}`} />
              Favourites
            </button>
            <button
              onClick={() => setRevOnly(!revOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                revOnly ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-white dark:bg-[#121216] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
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
            className="text-xs font-medium bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
          >
            <option value="all">All Topics</option>
            {topics.map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </select>

          <select
            value={patternFilter}
            onChange={(e) => setPatternFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
          >
            <option value="all">All Patterns</option>
            {patterns.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
          >
            <option value="all">All Difficulties</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-medium bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
          >
            <option value="all">All Statuses</option>
            <option value="SOLVED">Solved</option>
            <option value="ATTEMPTED">Attempted</option>
            <option value="NOT_STARTED">Not Started</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              if (e.target.value !== 'number-asc') setViewMode('list');
            }}
            className="text-xs font-medium bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
          >
            <option value="number-asc">Sort: Sheet Order</option>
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

      {loading ? (
        <div className="bg-white dark:bg-[#121216] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-zinc-800">
          Loading questions...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#121216] rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-zinc-800">
          No questions match your current filters.
        </div>
      ) : viewMode === 'accordion' ? (
        /* Nested Chapter -> Section/Pattern Accordion View (TakeUForward style) */
        <div className="space-y-3">
          {groupedChapters.map((ch) => {
            const isChOpen = !!openChapters[ch.key];
            const chPct = ch.total === 0 ? 0 : Math.round((ch.solved * 100) / ch.total);
            return (
              <div
                key={ch.key}
                className="bg-white dark:bg-[#121216] rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-sm overflow-hidden"
              >
                {/* Chapter Header */}
                <button
                  onClick={() => toggleChapter(ch.key)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {sheetFilter !== 'all' && <SheetBadge sheetSlug={ch.sheetSlug} sheetName={ch.sheetName} />}
                    <span className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">{ch.title}</span>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="hidden sm:block w-36 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-zinc-900 dark:bg-amber-500 dark:text-zinc-950 rounded-full transition-all"
                        style={{ width: `${chPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-400 tabular-nums">
                      {ch.solved} / {ch.total}
                    </span>
                    {isChOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {/* Nested Sections / Patterns */}
                {isChOpen && (
                  <div className="px-4 pb-4 space-y-2.5 border-t border-slate-100 dark:border-zinc-800 pt-3 bg-slate-50/40">
                    {ch.sections.map((sec) => {
                      const isSecOpen = !!openSections[sec.key];
                      const secPct = sec.total === 0 ? 0 : Math.round((sec.solved * 100) / sec.total);
                      return (
                        <div
                          key={sec.key}
                          className="bg-white dark:bg-[#121216] rounded-xl border border-slate-200/80 dark:border-slate-700 overflow-hidden"
                        >
                          <button
                            onClick={() => toggleSection(sec.key)}
                            className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:bg-slate-800/70 transition text-left"
                          >
                            <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">{sec.title}</span>
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="hidden sm:block w-28 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 rounded-full transition-all"
                                  style={{ width: `${secPct}%` }}
                                />
                              </div>
                              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                {sec.solved} / {sec.total}
                              </span>
                              {isSecOpen ? (
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                          </button>

                          {isSecOpen && (
                            <div className="overflow-x-auto border-t border-slate-100 dark:border-zinc-800">
                              <table className="w-full text-left text-sm">
                                <thead>
                                  <tr className="bg-slate-50/70 dark:bg-slate-800/60 text-[11px] text-slate-400 font-semibold border-b border-slate-100 dark:border-zinc-800">
                                    <th className="py-2.5 pl-4 pr-2 w-10">Done</th>
                                    <th className="py-2.5 px-3">Topic / Problem</th>
                                    <th className="py-2.5 px-2 text-center">Difficulty</th>
                                    <th className="py-2.5 px-2 text-center">Solve</th>
                                    <th className="py-2.5 px-2 text-center">Editorial</th>
                                    <th className="py-2.5 px-2 text-center">Attempts</th>
                                    <th className="py-2.5 px-2 text-center">Notes</th>
                                    <th className="py-2.5 px-2 text-center">Practice</th>
                                    <th className="py-2.5 pl-2 pr-4 text-center">Rev</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {sec.items.map((q) => (
                                    <tr key={q.id} className="hover:bg-slate-50/70 dark:bg-slate-800/60 transition">
                                      <td className="py-3 pl-4 pr-2">
                                        <button
                                          onClick={() => toggleSolvedCheckbox(q)}
                                          title={q.status === 'SOLVED' ? 'Mark Not Started' : 'Mark Solved'}
                                          className={`w-5 h-5 rounded-md border flex items-center justify-center transition ${
                                            q.status === 'SOLVED'
                                              ? 'bg-emerald-500 border-emerald-500 text-white'
                                              : q.status === 'ATTEMPTED'
                                              ? 'bg-amber-50 border-amber-400 text-amber-600'
                                              : 'border-slate-300 hover:border-indigo-500'
                                          }`}
                                        >
                                          {q.status === 'SOLVED' && <Check className="w-3.5 h-3.5" />}
                                        </button>
                                      </td>
                                      <td className="py-3 px-3">
                                        <Link
                                          to={`/questions/${q.id}`}
                                          className="font-semibold text-slate-900 dark:text-white hover:text-emerald-600 dark:text-amber-400 transition"
                                        >
                                          {q.title}
                                        </Link>
                                        {q.pattern && (
                                          <span className="ml-2 text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 px-1.5 py-0.5 rounded">
                                            {q.pattern}
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-3 px-2 text-center">
                                        <DifficultyBadge difficulty={q.difficulty} />
                                      </td>
                                      <td className="py-3 px-2 text-center">
                                        <Link
                                          to={`/questions/${q.id}`}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-zinc-900 dark:bg-amber-500 dark:text-zinc-950 text-indigo-700 hover:text-white text-xs font-semibold transition"
                                          title="Open Built-in Code Editor"
                                        >
                                          <Terminal className="w-3 h-3" /> Code
                                        </Link>
                                      </td>
                                      <td className="py-3 px-2 text-center">
                                        {q.tufUrl ? (
                                          <a
                                            href={q.tufUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex p-1.5 rounded-lg text-emerald-600 dark:text-amber-400 hover:bg-indigo-50"
                                            title="TakeUForward Editorial"
                                          >
                                            <BookOpen className="w-4 h-4" />
                                          </a>
                                        ) : '—'}
                                      </td>
                                      <td className="py-3 px-2 text-center">
                                        <Link
                                          to={`/questions/${q.id}`}
                                          className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:text-amber-400"
                                        >
                                          {q.attemptCount > 0 ? q.attemptCount : '—'}
                                        </Link>
                                      </td>
                                      <td className="py-3 px-2 text-center">
                                        <Link
                                          to={`/questions/${q.id}`}
                                          className="inline-flex p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:text-amber-400 hover:bg-slate-100 dark:bg-slate-800"
                                          title="Notes & Attempts"
                                        >
                                          <FileText className="w-4 h-4" />
                                        </Link>
                                      </td>
                                      <td className="py-3 px-2 text-center">
                                        <div className="inline-flex items-center justify-center gap-1">
                                          {q.leetcodeUrl && (
                                            <a
                                              href={q.leetcodeUrl}
                                              target="_blank"
                                              rel="noreferrer"
                                              title="Open on LeetCode"
                                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[11px] font-mono font-semibold hover:opacity-85 transition"
                                            >
                                              LC <ExternalLink className="w-2.5 h-2.5" />
                                            </a>
                                          )}
                                          {q.gfgUrl && (
                                            <a
                                              href={q.gfgUrl}
                                              target="_blank"
                                              rel="noreferrer"
                                              title="Open on GeeksforGeeks"
                                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-mono font-semibold hover:opacity-85 transition"
                                            >
                                              GFG <ExternalLink className="w-2.5 h-2.5" />
                                            </a>
                                          )}
                                          {!q.leetcodeUrl && !q.gfgUrl && (
                                            <a
                                              href={`https://leetcode.com/problemset/?search=${encodeURIComponent(q.title)}`}
                                              target="_blank"
                                              rel="noreferrer"
                                              title="Search on LeetCode"
                                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-mono font-semibold hover:opacity-85 transition"
                                            >
                                              LC <ExternalLink className="w-2.5 h-2.5" />
                                            </a>
                                          )}
                                        </div>
                                      </td>
                                      <td className="py-3 pl-2 pr-4 text-center">
                                        <button
                                          onClick={() => toggleRev(q)}
                                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:bg-slate-800"
                                          title="Bookmark for Revision"
                                        >
                                          <Bookmark className={`w-4 h-4 ${q.needsRevision ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Flat List View (Paginated for 3,300+ Problems) */
        <div className="space-y-3">
          <div className="bg-white dark:bg-[#121216] rounded-2xl border border-slate-200/70 dark:border-zinc-800 shadow-sm overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            {pagedList.map((q) => (
            <div
              key={q.id}
              className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 dark:bg-slate-800/60 transition"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span className="text-xs font-bold text-slate-400 w-8 pt-0.5 shrink-0">#{q.questionNumber}</span>
                <div className="min-w-0">
                  <Link
                    to={`/questions/${q.id}`}
                    className="font-semibold text-sm text-slate-900 dark:text-white hover:text-emerald-600 dark:text-amber-400 transition block truncate"
                  >
                    {q.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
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
                {sheetFilter !== 'all' && <SheetBadge sheetSlug={q.sheetSlug} sheetName={q.sheetName} />}
                <Link
                  to={`/questions/${q.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-zinc-900 dark:bg-amber-500 dark:text-zinc-950 text-indigo-700 hover:text-white text-xs font-semibold transition"
                >
                  <Terminal className="w-3 h-3" /> Code
                </Link>

                <select
                  value={q.status}
                  onChange={(e) => changeStatus(q, e.target.value)}
                  className="text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121216] px-2 py-1 text-slate-700 dark:text-slate-300"
                >
                  <option value="NOT_STARTED">Not Started</option>
                  <option value="ATTEMPTED">Attempted</option>
                  <option value="SOLVED">Solved</option>
                </select>

                <Link
                  to={`/questions/${q.id}`}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:text-amber-400 w-20 text-right"
                >
                  {q.attemptCount > 0 ? `${q.attemptCount} ${q.attemptCount === 1 ? 'attempt' : 'attempts'}` : '—'}
                </Link>

                {q.leetcodeUrl && (
                  <a
                    href={q.leetcodeUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Open on LeetCode"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[11px] font-mono font-semibold hover:opacity-85 transition"
                  >
                    LC <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {q.gfgUrl && (
                  <a
                    href={q.gfgUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Open on GeeksforGeeks"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-mono font-semibold hover:opacity-85 transition"
                  >
                    GFG <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {!q.leetcodeUrl && !q.gfgUrl && (
                  <a
                    href={`https://leetcode.com/problemset/?search=${encodeURIComponent(q.title)}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Search on LeetCode"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-mono font-semibold hover:opacity-85 transition"
                  >
                    LC <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                <button onClick={() => toggleRev(q)} title="Toggle Needs Revision" className="p-1.5 rounded-lg hover:bg-slate-100 dark:bg-slate-800">
                  <Bookmark className={`w-4 h-4 ${q.needsRevision ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />
                </button>
              </div>
            </div>
          ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-xs font-mono">
              <span className="text-zinc-500">
                Page {page} of {totalPages} ({filtered.length} problems)
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-sm p-6 shadow-xl">
            <h3 className="font-display font-bold text-base text-zinc-900 dark:text-white mb-2">
              Do you really want to reset?
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-5">
              This will clear all active filters, search queries, and sorting back to default. Your solved progress and attempts will not be affected.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-mono font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                  setShowResetConfirm(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-rose-600 hover:bg-rose-500 text-white transition"
              >
                Yes, Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
