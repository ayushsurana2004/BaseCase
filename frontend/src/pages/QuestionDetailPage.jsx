import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Check,
  Heart,
  Bookmark,
  ExternalLink,
  Save,
  X,
  Code,
  Play,
  Send,
  Lightbulb,
  Terminal,
  History,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import Layout from '../components/Layout';
import { DifficultyBadge, SheetBadge, StatusBadge, ResultBadge } from '../components/Badges';
import ProblemDescription from '../components/ProblemDescription';
import { api } from '../api/client';
import { buildBaseCasesForQuestion } from '../utils/baseCases';

const STARTER_CODE = {
  'C++': `class Solution {
public:
    void solve() {
        // Write your solution here
        
    }
};
`,
  Java: `class Solution {
    public void solve(Scanner sc) {
        // Write your solution here
        
    }
}
`,
  Python: `class Solution:
    def solve(self):
        # Write your solution here
        pass
`,
  JavaScript: `class Solution {
    solve(input) {
        // Write your solution here
        
    }
}
`,
};

export default function QuestionDetailPage() {
  const { id } = useParams();
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [leftTab, setLeftTab] = useState('description'); // 'description' | 'editorial' | 'notes'
  const [editorial, setEditorial] = useState(null);
  const [editorialLang, setEditorialLang] = useState('cpp');
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = useState('');

  // In-app Compiler state
  const [editorLang, setEditorLang] = useState('C++');
  const [code, setCode] = useState(STARTER_CODE['C++']);
  const [stdin, setStdin] = useState('');
  const [expectedOutput, setExpectedOutput] = useState('');
  const [running, setRunning] = useState(false);
  const [execResult, setExecResult] = useState(null);
  const [showHint, setShowHint] = useState(false);

  // Add Attempt Modal state
  const [showModal, setShowModal] = useState(false);
  const [language, setLanguage] = useState('C++');
  const [result, setResult] = useState('ACCEPTED');
  const [attemptNotes, setAttemptNotes] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedCodeId, setExpandedCodeId] = useState(null);

  const getStarterForLang = (d, lang) => {
    let realStarter = null;
    if (d?.starterCode) {
      try {
        const parsed = JSON.parse(d.starterCode);
        if (parsed[lang]) realStarter = parsed[lang];
      } catch {}
    }
    const saved = localStorage.getItem(`dsa_code_${id}_${lang}`);
    if (saved !== null) {
      // Ignore stale generic solve() draft if a real parameterized signature is now available
      const isStaleGeneric = saved.includes('void solve()') || saved.includes('void solve(Scanner sc)') || saved.includes('def solve(self):');
      if (!isStaleGeneric || !realStarter) {
        return saved;
      }
      localStorage.removeItem(`dsa_code_${id}_${lang}`);
    }
    return realStarter || STARTER_CODE[lang] || '';
  };

  const resetStarterCode = () => {
    localStorage.removeItem(`dsa_code_${id}_${editorLang}`);
    if (detail?.starterCode) {
      try {
        const parsed = JSON.parse(detail.starterCode);
        if (parsed[editorLang]) { setCode(parsed[editorLang]); return; }
      } catch {}
    }
    setCode(STARTER_CODE[editorLang] || '');
  };

  const updateCode = (val) => {
    setCode(val);
    localStorage.setItem(`dsa_code_${id}_${editorLang}`, val);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [d, h] = await Promise.all([api.getQuestionDetail(id), api.getAttempts(id)]);
      setDetail(d);
      setHistory(h);
      setNotes(d.personalNotes || '');
      const initialCases = buildBaseCasesForQuestion(d);
      if (initialCases.length > 0 && initialCases[0].isSample) {
        setStdin(initialCases[0].stdin);
        setExpectedOutput(initialCases[0].expected || '');
      } else {
        if (d.sampleInput) setStdin(d.sampleInput);
        if (d.sampleOutput) setExpectedOutput(d.sampleOutput);
      }
      setCode(getStarterForLang(d, editorLang));
      api.getEditorial(id).then(setEditorial).catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const handleLangChange = (newLang) => {
    setEditorLang(newLang);
    setCode(getStarterForLang(detail, newLang));
    setExecResult(null);
    setShowHint(false);
  };

  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!running) handleExecute(false);
      return;
    }

    const el = e.target;
    const start = el.selectionStart;
    const end = el.selectionEnd;

    if (e.key === 'Tab') {
      e.preventDefault();
      const next = code.substring(0, start) + '    ' + code.substring(end);
      updateCode(next);
      setTimeout(() => {
        el.selectionStart = el.selectionEnd = start + 4;
      }, 0);
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const PAIRS = {
      '{': '}',
      '(': ')',
      '[': ']',
      '<': '>',
      '"': '"',
      "'": "'",
    };
    const CLOSING = new Set(['}', ')', ']', '>', '"', "'"]);

    // Skip over existing closing bracket/quote
    if (start === end && CLOSING.has(e.key) && code[start] === e.key) {
      e.preventDefault();
      setTimeout(() => {
        el.selectionStart = el.selectionEnd = start + 1;
      }, 0);
      return;
    }

    // Auto-close opening bracket or quote (and wrap selection if any)
    if (PAIRS[e.key]) {
      e.preventDefault();
      const closeChar = PAIRS[e.key];
      const selected = code.substring(start, end);
      const next = code.substring(0, start) + e.key + selected + closeChar + code.substring(end);
      updateCode(next);
      setTimeout(() => {
        if (selected.length > 0) {
          el.selectionStart = start + 1;
          el.selectionEnd = end + 1;
        } else {
          el.selectionStart = el.selectionEnd = start + 1;
        }
      }, 0);
      return;
    }

    // Backspace deletes empty pair like () or {} or ""
    if (e.key === 'Backspace' && start === end && start > 0 && PAIRS[code[start - 1]] === code[start]) {
      e.preventDefault();
      const next = code.substring(0, start - 1) + code.substring(start + 1);
      updateCode(next);
      setTimeout(() => {
        el.selectionStart = el.selectionEnd = start - 1;
      }, 0);
      return;
    }

    // Enter: auto-indent inside {} or preserve/increase current line indentation
    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = code.lastIndexOf('\n', start - 1) + 1;
      const beforeCursorOnLine = code.slice(lineStart, start);
      const indentMatch = beforeCursorOnLine.match(/^\s*/);
      const baseIndent = indentMatch ? indentMatch[0] : '';

      if (start === end && code[start - 1] === '{' && code[start] === '}') {
        const innerIndent = baseIndent + '    ';
        const next = code.substring(0, start) + '\n' + innerIndent + '\n' + baseIndent + code.substring(end);
        updateCode(next);
        setTimeout(() => {
          el.selectionStart = el.selectionEnd = start + 1 + innerIndent.length;
        }, 0);
        return;
      }

      const trimmedBefore = beforeCursorOnLine.trimEnd();
      const shouldIndent =
        trimmedBefore.endsWith('{') ||
        (editorLang === 'Python' && trimmedBefore.endsWith(':'));
      const nextIndent = shouldIndent ? baseIndent + '    ' : baseIndent;
      const next = code.substring(0, start) + '\n' + nextIndent + code.substring(end);
      updateCode(next);
      setTimeout(() => {
        el.selectionStart = el.selectionEnd = start + 1 + nextIndent.length;
      }, 0);
    }
  };

  const handleExecute = async (submit) => {
    setRunning(true);
    setExecResult(null);
    setShowHint(false);
    try {
      const res = await api.executeCode(id, {
        language: editorLang,
        code,
        stdin,
        expectedOutput,
        submit,
      });
      setExecResult(res);
      if (res.attemptRecorded) {
        await loadAll();
      }
    } catch (err) {
      setExecResult({
        result: 'OTHER',
        stdout: '',
        stderr: err.message,
        compileOutput: '',
        hint: 'Check your connection or record the attempt manually.',
      });
    } finally {
      setRunning(false);
    }
  };

  const updateStatus = async (status) => {
    const res = await api.updateProgress(id, { status });
    setDetail((prev) => ({ ...prev, status: res.status, solvedAt: res.solvedAt }));
  };

  const toggleFav = async () => {
    const next = !detail.isFavourite;
    await api.updateProgress(id, { isFavourite: next });
    setDetail((prev) => ({ ...prev, isFavourite: next }));
  };

  const toggleRev = async () => {
    const next = !detail.needsRevision;
    await api.updateProgress(id, { needsRevision: next });
    setDetail((prev) => ({ ...prev, needsRevision: next }));
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    setNotesSavedMsg('');
    try {
      await api.updateProgress(id, { personalNotes: notes });
      setNotesSavedMsg('Saved!');
      setTimeout(() => setNotesSavedMsg(''), 2000);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAddAttempt = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.recordAttempt(id, {
        language,
        result,
        notes: attemptNotes || null,
        submittedCode: submittedCode || null,
      });
      setShowModal(false);
      setAttemptNotes('');
      setSubmittedCode('');
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !detail) {
    return (
      <Layout>
        <div className="p-8 text-center text-sm text-slate-500">Loading question details...</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <Link
        to="/questions"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-600 dark:text-amber-400 mb-3"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Questions
      </Link>

      {/* Compact Single-Row Header */}
      <div className="bg-white dark:bg-[#121216] rounded-xl px-4 py-2.5 border border-slate-200/70 dark:border-zinc-800 shadow-sm mb-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs font-mono font-bold text-slate-400">#{detail.questionNumber}</span>
            <h1 className="text-base sm:text-lg font-display font-bold text-slate-900 dark:text-white truncate">{detail.title}</h1>
            <DifficultyBadge difficulty={detail.difficulty} />
            <span className="text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded">
              {detail.topicName}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-lg px-2.5 py-1 text-[11px] font-mono">
              <span className="text-slate-500 dark:text-slate-400">
                <strong className="text-slate-900 dark:text-white">{history?.totalAttempts ?? 0}</strong> tries
              </span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="text-emerald-700 dark:text-emerald-400">
                <strong>{history?.acceptedAttempts ?? 0}</strong> AC
              </span>
              <button
                onClick={() => setShowHistoryDrawer(!showHistoryDrawer)}
                className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-amber-400 hover:underline ml-0.5"
              >
                <History className="w-3 h-3" />
                {showHistoryDrawer ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {detail.leetcodeUrl && (
              <a
                href={detail.leetcodeUrl}
                target="_blank"
                rel="noreferrer"
                title="Open on LeetCode to code & submit"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[11px] font-mono font-semibold hover:opacity-85 transition"
              >
                LeetCode <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {detail.gfgUrl && (
              <a
                href={detail.gfgUrl}
                target="_blank"
                rel="noreferrer"
                title="Open on GeeksforGeeks to code & submit"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-mono font-semibold hover:opacity-85 transition"
              >
                GFG <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {!detail.leetcodeUrl && !detail.gfgUrl && (
              <a
                href={`https://leetcode.com/problemset/?search=${encodeURIComponent(detail.title)}`}
                target="_blank"
                rel="noreferrer"
                title="Search on LeetCode"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-semibold hover:opacity-85 transition"
              >
                LeetCode <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              onClick={toggleRev}
              className={`p-1.5 rounded-lg border transition ${
                detail.needsRevision ? 'bg-amber-50 border-amber-200 text-amber-600' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
              }`}
              title="Needs Revision"
            >
              <Bookmark className={`w-3.5 h-3.5 ${detail.needsRevision ? 'fill-amber-500' : ''}`} />
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-[11px] font-mono font-semibold transition"
              title="Log Manual Attempt"
            >
              <Plus className="w-3 h-3" /> Log
            </button>
            {detail.status !== 'SOLVED' ? (
              <button
                onClick={() => updateStatus('SOLVED')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-amber-500 dark:text-zinc-950 text-white text-[11px] font-mono font-semibold hover:opacity-95 transition"
              >
                <Check className="w-3 h-3" /> Solve
              </button>
            ) : (
              <select
                value={detail.status}
                onChange={(e) => updateStatus(e.target.value)}
                className="text-[11px] font-mono font-semibold rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-1"
              >
                <option value="SOLVED">Solved ✓</option>
                <option value="ATTEMPTED">Attempted</option>
                <option value="NOT_STARTED">Not Started</option>
              </select>
            )}
          </div>
        </div>

        {/* Collapsible Submission History Table when clicked */}
        {showHistoryDrawer && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">My Submission History</h3>
              <button onClick={() => setShowHistoryDrawer(false)} className="text-xs text-slate-400 hover:text-slate-700">
                Close
              </button>
            </div>
            {(!history || history.attempts.length === 0) ? (
              <div className="text-xs text-slate-500 py-3">No submissions recorded yet.</div>
            ) : (
              <div className="overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold">
                      <th className="py-2 pr-3">Attempt</th>
                      <th className="py-2 pr-3">Language</th>
                      <th className="py-2 pr-3">Result</th>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2">Notes / Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.attempts.map((a) => (
                      <React.Fragment key={a.id}>
                        <tr>
                          <td className="py-2 pr-3 font-semibold text-slate-700">#{a.attemptNumber}</td>
                          <td className="py-2 pr-3 text-slate-700">{a.language}</td>
                          <td className="py-2 pr-3"><ResultBadge result={a.result} /></td>
                          <td className="py-2 pr-3 text-slate-500">{new Date(a.attemptedAt).toLocaleString()}</td>
                          <td className="py-2 text-slate-500">
                            {a.notes && <span className="mr-2">{a.notes}</span>}
                            {a.submittedCode && (
                              <button
                                onClick={() => setExpandedCodeId(expandedCodeId === a.id ? null : a.id)}
                                className="inline-flex items-center gap-1 text-emerald-600 dark:text-amber-400 font-semibold hover:underline"
                              >
                                <Code className="w-3 h-3" /> {expandedCodeId === a.id ? 'Hide Code' : 'View Code'}
                              </button>
                            )}
                          </td>
                        </tr>
                        {expandedCodeId === a.id && a.submittedCode && (
                          <tr>
                            <td colSpan={5} className="pb-2">
                              <pre className="bg-slate-900 text-slate-100 p-3 rounded-xl text-xs overflow-x-auto">
                                {a.submittedCode}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Side-by-Side Split: Left = Description & Notes | Right = Code Editor & Compiler */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Pane: Problem Description & Personal Notes */}
        <div className="lg:col-span-5 bg-white dark:bg-[#121216] rounded-2xl p-5 border border-slate-200/70 dark:border-zinc-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3 mb-4">
            <div className="flex gap-4 text-sm font-semibold">
              <button
                onClick={() => setLeftTab('description')}
                className={`pb-1 border-b-2 transition ${
                  leftTab === 'description' ? 'border-emerald-600 dark:border-amber-400 text-emerald-600 dark:text-amber-400' : 'border-transparent text-slate-500'
                }`}
              >
                Description
              </button>
              <button
                onClick={() => setLeftTab('editorial')}
                className={`pb-1 border-b-2 transition ${
                  leftTab === 'editorial' ? 'border-emerald-600 dark:border-amber-400 text-emerald-600 dark:text-amber-400' : 'border-transparent text-slate-500'
                }`}
              >
                Optimal Solution
              </button>
              <button
                onClick={() => setLeftTab('notes')}
                className={`pb-1 border-b-2 transition ${
                  leftTab === 'notes' ? 'border-emerald-600 dark:border-amber-400 text-emerald-600 dark:text-amber-400' : 'border-transparent text-slate-500'
                }`}
              >
                Personal Notes
              </button>
            </div>
          </div>

          {leftTab === 'description' ? (
            <div className="space-y-4">
              <ProblemDescription description={detail.description} expandedDefault={true} />
              <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2.5">
                {detail.tufUrl && (
                  <a
                    href={detail.tufUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-xl hover:bg-slate-200"
                  >
                    TUF Editorial <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ) : leftTab === 'editorial' ? (
            <div className="space-y-4">
              {editorial ? (
                <>
                  <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-emerald-600 dark:text-amber-400">
                        {editorial.pattern}
                      </span>
                      <div className="flex gap-2 text-[11px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                          Time: {editorial.timeComplexity}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                          Space: {editorial.spaceComplexity}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">{editorial.approach}</p>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="inline-flex bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-mono font-semibold">
                      {[
                        { k: 'cpp', label: 'C++' },
                        { k: 'java', label: 'Java' },
                        { k: 'python', label: 'Python' },
                      ].map((l) => (
                        <button
                          key={l.k}
                          onClick={() => setEditorialLang(l.k)}
                          className={`px-2.5 py-1 rounded-md ${
                            editorialLang === l.k ? 'bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-950' : 'text-zinc-500'
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() => {
                        const map = { cpp: 'C++', java: 'Java', python: 'Python' };
                        const codeMap = { cpp: editorial.cppCode, java: editorial.javaCode, python: editorial.pythonCode };
                        setEditorLang(map[editorialLang]);
                        updateCode(codeMap[editorialLang]);
                      }}
                      className="text-xs font-mono font-semibold text-emerald-600 dark:text-amber-400 hover:underline"
                    >
                      Copy to Editor →
                    </button>
                  </div>

                  <pre className="p-4 rounded-xl bg-[#0f172a] text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                    {editorialLang === 'cpp' ? editorial.cppCode : editorialLang === 'java' ? editorial.javaCode : editorial.pythonCode}
                  </pre>
                </>
              ) : (
                <div className="text-xs font-mono text-zinc-500 py-6 text-center">Loading optimal solution...</div>
              )}
            </div>
          ) : (
            <div className="flex flex-col">
              <textarea
                rows={14}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write your approach, time/space complexity, and edge cases..."
                className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
              />
              <div className="flex items-center justify-between mt-3">
                <span className="text-xs text-emerald-600 font-semibold">{notesSavedMsg}</span>
                <button
                  onClick={saveNotes}
                  disabled={savingNotes}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" /> {savingNotes ? 'Saving...' : 'Save Notes'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Pane: Code Editor & Compiler */}
        <div className="lg:col-span-7 bg-white dark:bg-[#121216] rounded-2xl p-5 border border-slate-200/70 dark:border-zinc-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
              <Terminal className="w-4 h-4 text-emerald-600 dark:text-amber-400 dark:text-indigo-400" /> Code Editor &amp; Compiler
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetStarterCode}
                title="Reset to starter template"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <select
                value={editorLang}
                onChange={(e) => handleLangChange(e.target.value)}
                className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
              >
                <option value="C++">C++ (GCC)</option>
                <option value="Java">Java (15)</option>
                <option value="Python">Python 3</option>
                <option value="JavaScript">JavaScript (Node)</option>
              </select>
            </div>
          </div>

          <textarea
            rows={16}
            value={code}
            onChange={(e) => updateCode(e.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            className="w-full p-4 rounded-xl bg-[#0f172a] text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y"
          />

          {(() => {
            const baseCases = buildBaseCasesForQuestion(detail);
            return (
              <div className="space-y-2">
                {baseCases.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-zinc-500 dark:text-zinc-400">
                      TEST_BASE_CASES:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {baseCases.map((bc) => (
                        <button
                          key={bc.label}
                          type="button"
                          onClick={() => {
                            setStdin(bc.stdin);
                            setExpectedOutput(bc.expected || '');
                          }}
                          className={
                            bc.isSample
                              ? 'px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:opacity-80'
                              : 'px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:border-zinc-400'
                          }
                        >
                          {bc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Custom Input (stdin)</label>
                <textarea
                  rows={2}
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="e.g., [2,7,11,15]&#10;9"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Expected Output (optional)</label>
                <textarea
                  rows={2}
                  value={expectedOutput}
                  onChange={(e) => setExpectedOutput(e.target.value)}
                  placeholder="Leave blank to just run & inspect stdout"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-xs"
                />
              </div>
            </div>
              </div>
            );
          })()}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border dark:border-slate-700 text-[10px]">Ctrl/Cmd + Enter</kbd> to Run • <kbd className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border dark:border-slate-700 text-[10px]">Tab</kbd> to indent
            </span>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => handleExecute(false)}
                disabled={running}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" /> {running ? 'Running...' : 'Run Code'}
              </button>
              <button
                onClick={() => handleExecute(true)}
                disabled={running}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> {running ? 'Submitting...' : 'Submit & Record'}
              </button>
            </div>
          </div>

          {/* Execution Output + Smart Error Hint */}
          {execResult && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ResultBadge result={execResult.result} />
                  {execResult.attemptRecorded && (
                    <span className="text-xs font-semibold text-emerald-600 dark:text-amber-400">
                      Saved as Attempt #{execResult.attemptNumber}
                    </span>
                  )}
                </div>

                {execResult.hint && (
                  <button
                    onClick={() => setShowHint(!showHint)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-semibold transition"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {showHint ? 'Hide Hint' : 'Get Error Hint'}
                  </button>
                )}
              </div>

              {showHint && execResult.hint && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed flex items-start gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{execResult.hint}</span>
                </div>
              )}

              {(execResult.aiSummary || execResult.aiFailingTestCase || execResult.aiSuggestion) && (
                <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      AI Code Review
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                      {execResult.aiTimeComplexity && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200">
                          Time: {execResult.aiTimeComplexity}
                        </span>
                      )}
                      {execResult.aiSpaceComplexity && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200">
                          Space: {execResult.aiSpaceComplexity}
                        </span>
                      )}
                      {execResult.aiOptimal !== null && execResult.aiOptimal !== undefined && (
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            execResult.aiOptimal
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {execResult.aiOptimal ? 'Optimal' : 'Can Optimize'}
                        </span>
                      )}
                    </div>
                  </div>

                  {execResult.aiSummary && (
                    <p className="text-slate-700 dark:text-zinc-300 leading-relaxed">
                      {execResult.aiSummary}
                    </p>
                  )}

                  {execResult.aiFailingTestCase && (
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 space-y-1">
                      <div className="font-semibold flex items-center gap-1.5">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        Hint — Failing Test Case
                      </div>
                      <pre className="font-mono text-[11px] whitespace-pre-wrap overflow-x-auto">
                        {execResult.aiFailingTestCase}
                      </pre>
                    </div>
                  )}

                  {execResult.aiSuggestion && (
                    <div className="text-slate-600 dark:text-zinc-400 leading-relaxed">
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">Suggestion: </span>
                      {execResult.aiSuggestion}
                    </div>
                  )}
                </div>
              )}

              {execResult.compileOutput && (
                <div>
                  <div className="text-[11px] font-semibold text-rose-600 mb-1">Compiler Output</div>
                  <pre className="p-3 rounded-lg bg-rose-950 text-rose-100 font-mono text-xs overflow-x-auto whitespace-pre-wrap">
                    {execResult.compileOutput}
                  </pre>
                </div>
              )}

              {execResult.stderr && (
                <div>
                  <div className="text-[11px] font-semibold text-rose-600 mb-1">Error Output (stderr)</div>
                  <pre className="p-3 rounded-lg bg-rose-950 text-rose-100 font-mono text-xs overflow-x-auto whitespace-pre-wrap">
                    {execResult.stderr}
                  </pre>
                </div>
              )}

              {execResult.stdout !== '' && (
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">Output (stdout)</div>
                  <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto whitespace-pre-wrap">
                    {execResult.stdout}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Manual Add Attempt Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">Record Manual Submission Attempt</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddAttempt} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder-slate-400 text-sm"
                  >
                    <option value="C++">C++</option>
                    <option value="Java">Java</option>
                    <option value="Python">Python</option>
                    <option value="JavaScript">JavaScript</option>
                    <option value="Go">Go</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Result</label>
                  <select
                    value={result}
                    onChange={(e) => setResult(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder-slate-400 text-sm"
                  >
                    <option value="ACCEPTED">Accepted</option>
                    <option value="WRONG_ANSWER">Wrong Answer</option>
                    <option value="TIME_LIMIT_EXCEEDED">Time Limit Exceeded</option>
                    <option value="RUNTIME_ERROR">Runtime Error</option>
                    <option value="COMPILATION_ERROR">Compilation Error</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes (optional)</label>
                <input
                  type="text"
                  value={attemptNotes}
                  onChange={(e) => setAttemptNotes(e.target.value)}
                  placeholder="e.g., Missed overflow edge case on 10^9"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder-slate-400 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Submitted Code (optional)</label>
                <textarea
                  rows={5}
                  value={submittedCode}
                  onChange={(e) => setSubmittedCode(e.target.value)}
                  placeholder="// Paste your solution code..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder-slate-400 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 dark:text-zinc-950 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Attempt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
