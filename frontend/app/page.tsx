'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearAuthToken, getAuthToken } from '../lib/auth';

interface LinkItem {
  code: string;
  target_url: string;
  total_clicks: number;
}

export default function Home() {
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.replace('/login');
      return;
    }

    fetch('http://localhost:8080/api/links', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) {
          if (res.status === 401) {
            clearAuthToken();
            router.replace('/login');
            return Promise.reject(new Error('Session expired. Please sign in again.'));
          }
          throw new Error('Unable to load links');
        }
        return res.json();
      })
      .then((data) => setLinks(data.links))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <main className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl shadow-cyan-950/40 backdrop-blur">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="mb-3 inline-flex rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-sm text-cyan-300">
                Linkr • Short links with analytics
              </p>
              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Turn long URLs into polished short links.
              </h1>
              <p className="mt-4 max-w-2xl text-lg text-slate-300">
                Create, share, and track every click from one clean dashboard.
              </p>
            </div>
            <Link
              href="/create"
              className="inline-flex items-center justify-center rounded-2xl bg-cyan-500 px-5 py-3 font-medium text-slate-950 transition hover:bg-cyan-400"
            >
              Create new link
            </Link>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-xl backdrop-blur">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white">Your links</h2>
              <p className="text-sm text-slate-400">Recent links and total click counts</p>
            </div>
          </div>

          {loading && <p className="text-slate-400">Loading links...</p>}
          {error && <p className="text-rose-400">{error}</p>}

          {!loading && !error && (
            <div className="overflow-hidden rounded-2xl border border-white/10">
              <table className="min-w-full divide-y divide-white/10 text-sm">
                <thead className="bg-slate-800/80 text-left text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-medium">Short URL</th>
                    <th className="px-4 py-3 font-medium">Target</th>
                    <th className="px-4 py-3 font-medium">Clicks</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 bg-slate-950/40 text-slate-200">
                  {links.map((link) => (
                    <tr key={link.code} className="hover:bg-slate-800/60">
                      <td className="px-4 py-3">
                        <a
                          href={`http://localhost:8080/${link.code}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-cyan-300 hover:text-cyan-200"
                        >
                          {typeof window !== 'undefined' ? `${window.location.origin}/${link.code}` : `/${link.code}`}
                        </a>
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-slate-400">{link.target_url}</td>
                      <td className="px-4 py-3 font-semibold text-white">{link.total_clicks}</td>
                      <td className="px-4 py-3">
                        <Link href={`/stats/${link.code}`} className="text-sm text-cyan-300 hover:text-cyan-200">
                          View stats
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
