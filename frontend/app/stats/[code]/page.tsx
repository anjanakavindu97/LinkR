"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from "chart.js";
import { Bar } from "react-chartjs-2";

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

  useEffect(() => {
    if (!code) return;
    const token = localStorage.getItem("linkr_token");
    fetch(`http://localhost:8080/api/links/${code}/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load stats");
        return res.json();
      })
      .then((data) => setStats(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [code]);

  if (loading) return <p style={{ padding: 24 }}>Loading stats...</p>;
  if (error) return <p style={{ padding: 24, color: "red" }}>{error}</p>;
  if (!stats) return <p style={{ padding: 24 }}>No stats available.</p>;

  const labels = stats.daily.map((item) => item.date).reverse();
  const data = {
    labels,
    datasets: [
      {
        label: "Clicks",
        data: stats.daily.map((item) => item.count).reverse(),
        backgroundColor: "rgba(75, 192, 192, 0.6)",
      },
    ],
  };

  return (
    <main style={{ padding: 24, fontFamily: "Arial, sans-serif" }}>
      <h1>Stats for {stats.code}</h1>
      <p>Target: {stats.target_url}</p>
      <p>Total clicks: {stats.total_clicks}</p>
      <div style={{ maxWidth: 720, marginTop: 24 }}>
        <Bar data={data} />
      </div>
    </main>
  );
}
