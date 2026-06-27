"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { clearAuthToken, getAuthToken } from '../../../lib/auth';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

interface DailyCount {
  date: string;
  count: number;
}

interface Stats {
  code: string;
  target_url: string;
  total_clicks: number;
  daily: DailyCount[];
}

export default function StatsPage() {
  const params = useParams();
  const code = params?.code as string;
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!code) return;
    const token = getAuthToken();
    if (!token) {
      router.replace('/login');
      return;
    }

    fetch(`http://localhost:8080/api/links/${code}/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) {
          if (res.status === 401) {
            clearAuthToken();
            router.replace('/login');
            return Promise.reject(new Error('Session expired. Please sign in again.'));
          }
          throw new Error('Failed to load stats');
        }
        return res.json();
      })
      .then((data) => setStats(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [code, router]);

  if (loading) return <p className="p-6 text-slate-300">Loading stats...</p>;
  if (error) return <p className="p-6 text-rose-400">{error}</p>;
  if (!stats) return <p className="p-6 text-slate-300">No stats available.</p>;

  const labels = stats.daily.map((item) => item.date).reverse();
  const data = {
    labels,
    datasets: [
      {
        label: 'Clicks',
        data: stats.daily.map((item) => item.count).reverse(),
        backgroundColor: 'rgba(34, 211, 238, 0.7)',
      },
    ],
  };

  return (
    <main className="min-h-screen px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl shadow-cyan-950/40 backdrop-blur">
        <div className="mb-6">
          <p className="text-sm text-cyan-300">Analytics</p>
          <h1 className="mt-2 text-3xl font-semibold text-white">Stats for {stats.code}</h1>
          <p className="mt-2 text-slate-400">Target: {stats.target_url}</p>
        </div>

        <div className="grid gap-4 rounded-2xl border border-white/10 bg-slate-950/50 p-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-900/80 p-4">
            <p className="text-sm text-slate-400">Total clicks</p>
            <p className="mt-2 text-3xl font-semibold text-white">{stats.total_clicks}</p>
          </div>
          <div className="rounded-2xl bg-slate-900/80 p-4">
            <p className="text-sm text-slate-400">Short link</p>
            <p className="mt-2 break-all text-sm font-medium text-cyan-300">/{stats.code}</p>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
          <Bar data={data} />
        </div>
      </div>
    </main>
  );
}
