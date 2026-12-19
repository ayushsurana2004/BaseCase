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
} from 'lucide-react';
import Layout from '../components/Layout';
import { DifficultyBadge, SheetBadge, StatusBadge, ResultBadge } from '../components/Badges';
import { api } from '../api/client';

export default function QuestionDetailPage() {
  const { id } = useParams();
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('description');
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = useState('');

  // Add Attempt Modal state
  const [showModal, setShowModal] = useState(false);
  const [language, setLanguage] = useState('C++');
  const [result, setResult] = useState('ACCEPTED');
  const [attemptNotes, setAttemptNotes] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedCodeId, setExpandedCodeId] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [d, h] = await Promise.all([api.getQuestionDetail(id), api.getAttempts(id)]);
      setDetail(d);
      setHistory(h);
      setNotes(d.personalNotes || '');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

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
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Questions
      </Link>

      {/* Header Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-xs font-bold text-slate-400">#{detail.questionNumber}</span>
              <SheetBadge sheetSlug={detail.sheetSlug} sheetName={detail.sheetName} />
              <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full">
                {detail.topicName}
              </span>
              {detail.pattern && (
                <span className="text-xs font-medium bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full">
                  {detail.pattern}
                </span>
              )}
              <DifficultyBadge difficulty={detail.difficulty} />
              <StatusBadge status={detail.status} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{detail.title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              {detail.chapter} {detail.section ? `• ${detail.section}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={toggleFav}
              className={`p-2 rounded-xl border transition ${
                detail.isFavourite ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-white border-slate-200 text-slate-400'
              }`}
              title="Toggle Favourite"
            >
              <Heart className={`w-4 h-4 ${detail.isFavourite ? 'fill-rose-500' : ''}`} />
            </button>
            <button
              onClick={toggleRev}
              className={`p-2 rounded-xl border transition ${
                detail.needsRevision ? 'bg-amber-50 border-amber-200 text-amber-600' : 'bg-white border-slate-200 text-slate-400'
              }`}
              title="Needs Revision"
            >
              <Bookmark className={`w-4 h-4 ${detail.needsRevision ? 'fill-amber-500' : ''}`} />
            </button>

            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" /> Add Attempt
            </button>

            {detail.status !== 'SOLVED' ? (
              <button
                onClick={() => updateStatus('SOLVED')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
              >
                <Check className="w-4 h-4" /> Mark Solved
              </button>
            ) : (
              <select
                value={detail.status}
                onChange={(e) => updateStatus(e.target.value)}
                className="text-xs font-semibold rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 px-3 py-2"
              >
                <option value="SOLVED">Solved ✓</option>
                <option value="ATTEMPTED">Attempted</option>
                <option value="NOT_STARTED">Not Started</option>
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Main Split: Description/Notes + My Submission History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Description & Notes */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm flex flex-col">
          <div className="flex gap-4 border-b border-slate-100 pb-3 mb-4 text-sm font-semibold">
            <button
              onClick={() => setTab('description')}
              className={`pb-1 border-b-2 transition ${
                tab === 'description' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
              }`}
            >
              Description
            </button>
            <button
              onClick={() => setTab('notes')}
              className={`pb-1 border-b-2 transition ${
                tab === 'notes' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
              }`}
            >
              Personal Notes
            </button>
          </div>

          {tab === 'description' ? (
            <div className="space-y-4 text-sm text-slate-600 leading-relaxed flex-1">
              <p>{detail.description}</p>
              <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-3">
                {detail.leetcodeUrl && (
                  <a
                    href={detail.leetcodeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-2 rounded-xl hover:bg-indigo-100"
                  >
                    Practice on LeetCode <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {detail.tufUrl && (
                  <a
                    href={detail.tufUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-2 rounded-xl hover:bg-slate-200"
                  >
                    TakeUForward Editorial <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <p className="text-xs text-slate-400 pt-2">
                Note: External submissions on LeetCode/GFG are logged manually using &ldquo;Add Attempt&rdquo; for accurate audit history.
              </p>
            </div>
          ) : (
            <div className="flex flex-col flex-1">
              <textarea
                rows={8}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write your approach, time/space complexity, and edge cases..."
                className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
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

        {/* Right: My Submission History */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200/70 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 text-base">My Submission History</h2>
            <button
              onClick={() => setShowModal(true)}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              + Record Attempt
            </button>
          </div>

          {/* Attempt Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
              <div className="text-[11px] text-slate-500 font-medium">Total Attempts</div>
              <div className="text-lg font-bold text-slate-900">{history?.totalAttempts ?? 0}</div>
            </div>
            <div className="bg-emerald-50/70 rounded-xl p-3 border border-emerald-100">
              <div className="text-[11px] text-emerald-700 font-medium">Accepted</div>
              <div className="text-lg font-bold text-emerald-700">{history?.acceptedAttempts ?? 0}</div>
            </div>
            <div className="bg-rose-50/70 rounded-xl p-3 border border-rose-100">
              <div className="text-[11px] text-rose-700 font-medium">Failed</div>
              <div className="text-lg font-bold text-rose-700">{history?.failedAttempts ?? 0}</div>
            </div>
            <div className="bg-indigo-50/70 rounded-xl p-3 border border-indigo-100">
              <div className="text-[11px] text-indigo-700 font-medium">Before 1st AC</div>
              <div className="text-lg font-bold text-indigo-700">
                {history?.attemptsBeforeFirstAcceptance != null
                  ? `${history.attemptsBeforeFirstAcceptance} (AC #${history.firstAcceptedAttemptNumber})`
                  : '—'}
              </div>
            </div>
          </div>

          {(!history || history.attempts.length === 0) ? (
            <div className="text-center py-10 text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              No submissions recorded for this sheet entry yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-400 font-semibold">
                    <th className="pb-2.5 pr-3">Attempt</th>
                    <th className="pb-2.5 pr-3">Language</th>
                    <th className="pb-2.5 pr-3">Result</th>
                    <th className="pb-2.5 pr-3">Date</th>
                    <th className="pb-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.attempts.map((a) => (
                    <React.Fragment key={a.id}>
                      <tr className="hover:bg-slate-50/60">
                        <td className="py-3 pr-3 font-semibold text-slate-700">#{a.attemptNumber}</td>
                        <td className="py-3 pr-3 text-slate-700">{a.language}</td>
                        <td className="py-3 pr-3"><ResultBadge result={a.result} /></td>
                        <td className="py-3 pr-3 text-xs text-slate-500">
                          {new Date(a.attemptedAt).toLocaleString()}
                        </td>
                        <td className="py-3 text-xs text-slate-500">
                          {a.notes && <span className="block truncate max-w-[180px]" title={a.notes}>{a.notes}</span>}
                          {a.submittedCode && (
                            <button
                              onClick={() => setExpandedCodeId(expandedCodeId === a.id ? null : a.id)}
                              className="inline-flex items-center gap-1 text-indigo-600 font-semibold mt-0.5 hover:underline"
                            >
                              <Code className="w-3 h-3" /> {expandedCodeId === a.id ? 'Hide Code' : 'View Code'}
                            </button>
                          )}
                        </td>
                      </tr>
                      {expandedCodeId === a.id && a.submittedCode && (
                        <tr>
                          <td colSpan={5} className="pb-3">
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
      </div>

      {/* Add Attempt Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-slate-900">Record Submission Attempt</h3>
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
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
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
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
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
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Submitted Code (optional)</label>
                <textarea
                  rows={5}
                  value={submittedCode}
                  onChange={(e) => setSubmittedCode(e.target.value)}
                  placeholder="// Paste your solution code..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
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
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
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
