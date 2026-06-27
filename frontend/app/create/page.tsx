"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuthToken, getAuthToken } from '../../lib/auth';

export default function CreatePage() {
  const [targetUrl, setTargetUrl] = useState('');
  const [alias, setAlias] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace('/login');
    }
  }, [router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!targetUrl) {
      setError('Target URL is required');
      return;
    }
    setLoading(true);
    const token = getAuthToken();
    try {
      const res = await fetch('http://localhost:8080/api/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ target_url: targetUrl, alias }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          clearAuthToken();
          router.replace('/login');
        }
        throw new Error(data.error || 'Failed to create link');
      }
      setSuccess(`Created ${data.short_url}`);
      setTargetUrl('');
      setAlias('');
      setTimeout(() => router.push('/'), 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl shadow-cyan-950/40 backdrop-blur">
        <div className="mb-8">
          <p className="mb-3 inline-flex rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-sm text-cyan-300">
            New link
          </p>
          <h1 className="text-3xl font-semibold text-white">Create a short link</h1>
          <p className="mt-2 text-slate-400">Add a destination and an optional alias.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">Target URL</span>
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none ring-0 placeholder:text-slate-500 focus:border-cyan-400"
            />
          </label>

          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">Alias (optional)</span>
            <input
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="custom-alias"
              className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-cyan-500 px-4 py-3 font-medium text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? 'Creating...' : 'Create link'}
          </button>

          {error && <p className="text-sm text-rose-400">{error}</p>}
          {success && <p className="text-sm text-emerald-400">{success}</p>}
        </form>
      </div>
    </main>
  );
}
