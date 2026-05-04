'use client';

import { useState, useEffect } from 'react';
import { signOut } from 'next-auth/react';
import StatusBadge from './StatusBadge';
import AtsTab from './AtsTab';

interface Application {
  id: string;
  company: string;
  role: string;
  status: string;
  appliedAt: string | Date;
  emailSubject: string | null;
  emailFrom: string | null;
  notes: string | null;
}

interface Props {
  user: { id: string; name?: string | null; email?: string | null; image?: string | null };
  initialApplications: Application[];
  lastSyncAt: Date | null;
  hasClaude: boolean;
}

const STATUSES = ['applied', 'phone_screen', 'interview', 'offer', 'rejected', 'withdrawn'];

const STATUS_COUNTS: Record<string, { label: string; color: string }> = {
  applied: { label: 'Applied', color: 'text-blue-600' },
  phone_screen: { label: 'Phone Screen', color: 'text-purple-600' },
  interview: { label: 'Interview', color: 'text-amber-600' },
  offer: { label: 'Offer', color: 'text-green-600' },
  rejected: { label: 'Rejected', color: 'text-red-600' },
};

export default function Dashboard({ user, initialApplications, lastSyncAt, hasClaude }: Props) {
  const [applications, setApplications] = useState<Application[]>(initialApplications);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<Date | null>(lastSyncAt);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [timeframe, setTimeframe] = useState<string>('1y');
  const [dark, setDark] = useState(false);
  const [tab, setTab] = useState<'applications' | 'ats'>('applications');

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
  }

  const stats = {
    total: applications.length,
    ...Object.fromEntries(
      STATUSES.map((s) => [s, applications.filter((a) => a.status === s).length]),
    ),
  };

  const filtered =
    filterStatus === 'all' ? applications : applications.filter((a) => a.status === filterStatus);

  async function handleSync() {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeframe }),
      });
      const data = await res.json();
      setSyncResult(`Found ${data.added} new application${data.added !== 1 ? 's' : ''} (${data.processed} emails scanned)`);
      setLastSync(new Date());
      const appsRes = await fetch('/api/applications');
      const appsData = await appsRes.json();
      setApplications(appsData.applications);
    } catch {
      setSyncResult('Sync failed — check console');
    } finally {
      setSyncing(false);
    }
  }

  async function handleStatusChange(id: string, status: string) {
    const res = await fetch(`/api/applications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/applications/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setApplications((prev) => prev.filter((a) => a.id !== id));
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Nav */}
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <span className="font-bold text-lg text-gray-900 dark:text-white">AppDash</span>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-200 transition-colors"
              title="Toggle theme"
            >
              {dark ? <SunIcon /> : <MoonIcon />}
            </button>
            {user.image && (
              <img src={user.image} alt="" className="w-7 h-7 rounded-full" />
            )}
            <span className="text-sm text-gray-600 dark:text-gray-400 hidden sm:block">{user.email}</span>
            <button
              onClick={() => signOut()}
              className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Tab bar */}
        <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
          {(['applications', 'ats'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
                tab === t
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              {t === 'applications' ? 'Applications' : 'ATS Check'}
            </button>
          ))}
        </div>

        {tab === 'ats' && <AtsTab hasClaude={hasClaude} />}

        {tab === 'applications' && <>
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Total" value={stats.total} color="text-gray-900 dark:text-white" onClick={() => setFilterStatus('all')} active={filterStatus === 'all'} />
          {Object.entries(STATUS_COUNTS).map(([key, { label, color }]) => (
            <StatCard
              key={key}
              label={label}
              value={(stats as Record<string, number>)[key] ?? 0}
              color={color}
              onClick={() => setFilterStatus(key === filterStatus ? 'all' : key)}
              active={filterStatus === key}
            />
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Applications
            {filterStatus !== 'all' && (
              <span className="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">
                — {filterStatus.replace('_', ' ')}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-3">
            {lastSync && (
              <span className="text-xs text-gray-400 dark:text-gray-500 hidden sm:block">
                Last synced {formatRelative(lastSync)}
              </span>
            )}
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              disabled={syncing}
              className="text-sm border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="1m">Last month</option>
              <option value="3m">Last 3 months</option>
              <option value="6m">Last 6 months</option>
              <option value="1y">Last year</option>
              <option value="2y">Last 2 years</option>
              <option value="all">All time</option>
            </select>
            <button
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            >
              {syncing ? (
                <>
                  <Spinner />
                  Syncing...
                </>
              ) : (
                'Sync Gmail'
              )}
            </button>
          </div>
        </div>

        {syncResult && (
          <p className="text-sm text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-4 py-3">
            {syncResult}
          </p>
        )}

        {/* Table */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400 dark:text-gray-600">
              {applications.length === 0
                ? 'No applications yet — click Sync Gmail to import'
                : 'No applications match this filter'}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                  <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Company</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Role</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Status</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Applied</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {filtered.map((app) => (
                  <tr key={app.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{app.company}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{app.role}</td>
                    <td className="px-4 py-3">
                      <select
                        value={app.status}
                        onChange={(e) => handleStatusChange(app.id, e.target.value)}
                        className="text-xs border-0 bg-transparent dark:text-gray-300 cursor-pointer focus:ring-0 p-0 mr-2"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400 tabular-nums">
                      {formatDate(app.appliedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(app.id)}
                        className="text-gray-300 dark:text-gray-600 hover:text-red-500 dark:hover:text-red-400 transition-colors text-base leading-none"
                        title="Delete"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        </>}
      </main>
    </div>
  );
}

function StatCard({
  label, value, color, onClick, active,
}: {
  label: string; value: number; color: string; onClick: () => void; active: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`bg-white dark:bg-gray-900 rounded-xl border p-4 text-left transition-colors ${
        active
          ? 'border-blue-400 ring-1 ring-blue-400'
          : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
      }`}
    >
      <div className={`text-2xl font-bold tabular-nums ${color}`}>{value}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{label}</div>
    </button>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatRelative(d: Date) {
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
