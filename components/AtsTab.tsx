'use client';

import { useState, useEffect } from 'react';

interface AtsResult {
  score: number;
  matched: string[];
  missing: string[];
  suggestions: string[];
}

interface Props {
  hasClaude: boolean;
}

export default function AtsTab({ hasClaude }: Props) {
  const [resume, setResume] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [method, setMethod] = useState<'rules' | 'claude'>(hasClaude ? 'claude' : 'rules');
  const [result, setResult] = useState<AtsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumeSaved, setResumeSaved] = useState(false);

  useEffect(() => {
    fetch('/api/resume')
      .then((r) => r.json())
      .then((d) => { if (d.resume) setResume(d.resume); })
      .catch(() => {});
  }, []);

  async function handleSaveResume() {
    setSaving(true);
    setResumeSaved(false);
    try {
      await fetch('/api/resume', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume }),
      });
      setResumeSaved(true);
      setTimeout(() => setResumeSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  async function handleScore() {
    if (!resume.trim() || !jobDescription.trim()) {
      setError('Paste your resume and a job description first.');
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/ats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume, jobDescription, method }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? 'Scoring failed');
        return;
      }
      setResult(await res.json());
    } catch {
      setError('Request failed');
    } finally {
      setLoading(false);
    }
  }

  const scoreColor =
    result === null
      ? ''
      : result.score >= 80
      ? 'text-green-600 dark:text-green-400'
      : result.score >= 60
      ? 'text-amber-600 dark:text-amber-400'
      : result.score >= 40
      ? 'text-orange-500 dark:text-orange-400'
      : 'text-red-600 dark:text-red-400';

  const scoreBg =
    result === null
      ? ''
      : result.score >= 80
      ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
      : result.score >= 60
      ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'
      : result.score >= 40
      ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800'
      : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Resume */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Your Resume</label>
            <button
              onClick={handleSaveResume}
              disabled={saving}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
            >
              {resumeSaved ? 'Saved!' : saving ? 'Saving...' : 'Save for next time'}
            </button>
          </div>
          <textarea
            value={resume}
            onChange={(e) => setResume(e.target.value)}
            placeholder="Paste your resume text here..."
            rows={16}
            className="w-full text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y font-mono"
          />
        </div>

        {/* Job Description */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Job Description</label>
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job description here..."
            rows={16}
            className="w-full text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y font-mono"
          />
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-3 text-sm">
          <span className="text-gray-600 dark:text-gray-400 font-medium">Method:</span>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="radio"
              name="method"
              value="rules"
              checked={method === 'rules'}
              onChange={() => setMethod('rules')}
              className="accent-blue-600"
            />
            <span className="text-gray-700 dark:text-gray-300">Free (keyword match)</span>
          </label>
          <label className={`flex items-center gap-1.5 ${hasClaude ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'}`}>
            <input
              type="radio"
              name="method"
              value="claude"
              checked={method === 'claude'}
              onChange={() => setMethod('claude')}
              disabled={!hasClaude}
              className="accent-blue-600"
            />
            <span className="text-gray-700 dark:text-gray-300">Claude AI (semantic)</span>
            {!hasClaude && (
              <span className="text-xs text-gray-400 dark:text-gray-600">(requires API key)</span>
            )}
          </label>
        </div>

        <button
          onClick={handleScore}
          disabled={loading}
          className="ml-auto flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-5 py-2 rounded-lg transition-colors"
        >
          {loading ? (
            <>
              <Spinner />
              Scoring...
            </>
          ) : (
            'Calculate ATS Score'
          )}
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3">
          {error}
        </p>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Score */}
          <div className={`rounded-xl border p-6 flex items-center gap-6 ${scoreBg}`}>
            <div className={`text-6xl font-bold tabular-nums ${scoreColor}`}>{result.score}</div>
            <div>
              <div className={`text-lg font-semibold ${scoreColor}`}>
                {result.score >= 80
                  ? 'Strong match'
                  : result.score >= 60
                  ? 'Good match'
                  : result.score >= 40
                  ? 'Moderate match'
                  : 'Poor match'}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">ATS compatibility score out of 100</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Matched */}
            {result.matched.length > 0 && (
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                  Matched keywords <span className="text-green-600 dark:text-green-400">({result.matched.length})</span>
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {result.matched.map((k) => (
                    <span key={k} className="text-xs px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300">
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Missing */}
            {result.missing.length > 0 && (
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                  Missing keywords <span className="text-red-500 dark:text-red-400">({result.missing.length})</span>
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {result.missing.map((k) => (
                    <span key={k} className="text-xs px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300">
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Suggestions */}
          {result.suggestions.length > 0 && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Suggestions</h3>
              <ol className="space-y-2">
                {result.suggestions.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-gray-600 dark:text-gray-400">
                    <span className="text-blue-500 font-medium shrink-0">{i + 1}.</span>
                    {s}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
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
