"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CreatePage() {
  const [targetUrl, setTargetUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!targetUrl) {
      setError("Target URL is required");
      return;
    }
    setLoading(true);
    const token = localStorage.getItem("linkr_token");
    try {
      const res = await fetch("http://localhost:8080/api/links", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ target_url: targetUrl, alias }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create link");
      }
      setSuccess(`Created ${data.short_url}`);
      setTargetUrl("");
      setAlias("");
      setTimeout(() => router.push("/"), 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ padding: 24, fontFamily: "Arial, sans-serif" }}>
      <h1>Create Link</h1>
      <form onSubmit={handleSubmit} style={{ maxWidth: 520, display: "grid", gap: 12 }}>
        <label>
          Target URL
          <input
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://example.com"
            style={{ width: "100%", padding: 8, marginTop: 4 }}
          />
        </label>
        <label>
          Alias (optional)
          <input
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="custom-alias"
            style={{ width: "100%", padding: 8, marginTop: 4 }}
          />
        </label>
        <button type="submit" disabled={loading} style={{ padding: 12 }}>
          {loading ? "Creating..." : "Create"}
        </button>
        {error && <p style={{ color: "red" }}>{error}</p>}
        {success && <p style={{ color: "green" }}>{success}</p>}
      </form>
    </main>
  );
}
