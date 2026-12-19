import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../api/client';

export default function SettingsPage() {
  const { user } = useAuth();
  const { dark, setDark } = useTheme();
  const [sheets, setSheets] = useState([]);

  useEffect(() => {
    api.getSheets().then(setSheets);
  }, []);

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings &amp; Sheet Info</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Appearance, account details, and active DSA sheet catalogues.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-6 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
            <h2 className="font-bold text-slate-900 dark:text-white text-base mb-4">Appearance</h2>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">Theme Mode</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Currently using {dark ? 'Dark' : 'Light'} mode
                </div>
              </div>
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setDark(false)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    !dark ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 text-amber-500" /> Light
                </button>
                <button
                  onClick={() => setDark(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    dark ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" /> Dark
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-6 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
            <h2 className="font-bold text-slate-900 dark:text-white text-base mb-4">Profile</h2>
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-slate-400 text-xs block">Name</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{user?.name}</span>
              </div>
              <div>
                <span className="text-slate-400 text-xs block">Email</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{user?.email}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gradient-to-br dark:from-[#151b33] dark:to-[#1b1938] rounded-2xl p-6 border border-slate-200/70 dark:border-indigo-500/20 shadow-sm">
          <h2 className="font-bold text-slate-900 dark:text-white text-base mb-4">Active DSA Sheets</h2>
          <div className="space-y-4">
            {sheets.map((s) => (
              <div key={s.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">{s.name}</span>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{s.totalQuestions} Questions</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{s.description}</p>
                {s.sourceUrl && (
                  <a
                    href={s.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline mt-2"
                  >
                    Open Official Sheet →
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
