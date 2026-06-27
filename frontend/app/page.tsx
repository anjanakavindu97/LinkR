'use client'

import Link from "next/link";
import { useEffect, useState } from "react";

interface LinkItem {
  code: string;
  target_url: string;
  total_clicks: number;
}

export default function Home() {
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("http://localhost:8080/api/links", {
      headers: { Authorization: `Bearer ${localStorage.getItem("linkr_token")}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to load links");
        return res.json();
      })
      .then((data) => setLinks(data.links))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main style={{ padding: 24, fontFamily: "Arial, sans-serif" }}>
      <h1>Linkr Dashboard</h1>
      <p>Create short links and review click analytics.</p>
      <div style={{ marginTop: 24 }}>
        <Link href="/create">Create a new link</Link>
      </div>
      {loading && <p>Loading links...</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}
      {!loading && !error && (
        <table style={{ width: "100%", marginTop: 16, borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ddd", padding: 8 }}>Short URL</th>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ddd", padding: 8 }}>Target</th>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ddd", padding: 8 }}>Clicks</th>
              <th style={{ textAlign: "left", borderBottom: "1px solid #ddd", padding: 8 }}></th>
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <tr key={link.code}>
                <td style={{ padding: 8 }}>
                  <a href={`http://localhost:8080/${link.code}`} target="_blank" rel="noreferrer">
                    {window.location.origin}/{link.code}
                  </a>
                </td>
                <td style={{ padding: 8 }}>{link.target_url}</td>
                <td style={{ padding: 8 }}>{link.total_clicks}</td>
                <td style={{ padding: 8 }}>
                  <Link href={`/stats/${link.code}`}>Stats</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
