import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export default function SettingsPage() {
  const { user } = useAuth();
  const [sheets, setSheets] = useState([]);

  useEffect(() => {
    api.getSheets().then(setSheets);
  }, []);

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Settings & Sheet Info</h1>
        <p className="text-sm text-slate-500">Account details and active DSA sheet catalogues.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm">
          <h2 className="font-bold text-slate-900 text-base mb-4">Profile</h2>
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-slate-400 text-xs block">Name</span>
              <span className="font-semibold text-slate-900">{user?.name}</span>
            </div>
            <div>
              <span className="text-slate-400 text-xs block">Email</span>
              <span className="font-semibold text-slate-900">{user?.email}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-sm">
          <h2 className="font-bold text-slate-900 text-base mb-4">Active DSA Sheets</h2>
          <div className="space-y-4">
            {sheets.map((s) => (
              <div key={s.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900">{s.name}</span>
                  <span className="text-xs font-bold text-indigo-600">{s.totalQuestions} Questions</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{s.description}</p>
                {s.sourceUrl && (
                  <a
                    href={s.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-semibold text-indigo-600 hover:underline mt-2"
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
