"use client";

import { useState, useEffect } from "react";
import { PieChart, Pie, Cell, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { apiFetch } from "@/lib/api";
import styles from "./page.module.css";

const SENTIMENT_COLORS: Record<string, string> = {
  positive: "#16a34a",
  neutral: "#737373",
  negative: "#dc2626"
};

const SENTIMENT_LABELS: Record<string, string> = {
  positive: "Positive",
  neutral: "Neutral",
  negative: "Negative"
};

export default function ReviewsPage() {
  const [apps, setApps] = useState<any[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [summary, setSummary] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<any[]>("/apps/").then(setApps).catch(() => {});
  }, []);

  const loadSummary = async (appId: number) => {
    setSelectedAppId(appId);
    setLoading(true);
    setSummary(null);
    setReviews([]);
    setError("");
    try {
      const [sum, rev] = await Promise.all([
        apiFetch<any>(`/reviews/summary/${appId}?days=90`),
        apiFetch<{ reviews: any[] }>(`/reviews/${appId}?limit=20`),
      ]);
      setSummary(sum);
      setReviews(rev.reviews || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    if (!selectedAppId) return;
    setFetching(true);
    setError("");
    try {
      await apiFetch("/reviews/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app_id: selectedAppId, country: "US" }),
        timeout: 30000,
      });
      await loadSummary(selectedAppId);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setFetching(false);
    }
  };

  const pieData = summary
    ? Object.entries(summary.sentiment_breakdown || {})
        .filter(([_, value]) => (value as number) > 0)
        .map(([name, value]) => ({ name: SENTIMENT_LABELS[name] || name, value: value as number, key: name }))
    : [];

  const filteredReviews = filter ? reviews.filter((r) => r.sentiment === filter) : reviews;

  const formatRating = (rating: number) => "★".repeat(rating) + "☆".repeat(5 - rating);

  const getSentimentClass = (sentiment: string) => {
    switch (sentiment) {
      case "positive": return styles.sentimentPositive;
      case "negative": return styles.sentimentNegative;
      default: return styles.sentimentNeutral;
    }
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Review Insights</h1>
          <p className={styles.subtitle}>Analyze sentiment, topics, and trends from App Store reviews</p>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: "24px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* App Selector */}
      <div className={styles.selectorCard}>
        <div className={styles.selectorGrid}>
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>Select App</label>
            <select
              className="input select"
              value={selectedAppId ?? ""}
              onChange={(e) => { const v = e.target.value; if (v) loadSummary(parseInt(v)); }}
            >
              <option value="">Choose an app...</option>
              {apps.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div className={styles.buttonWrapper}>
            <button
              onClick={fetchReviews}
              disabled={!selectedAppId || fetching}
              className="btn btn-secondary"
            >
              {fetching ? (
                <>
                  <div className="spinner" />
                  Fetching...
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 21h5v-5"/>
                  </svg>
                  Fetch Live Reviews
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className={styles.loadingCard}>
          <div className="spinner" style={{ width: "32px", height: "32px" }} />
          <p>Loading review data...</p>
        </div>
      )}

      {/* Results */}
      {summary && summary.total > 0 && !loading && (
        <>
          {/* Stats Row */}
          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Total Reviews</span>
              <span className={styles.statValue}>{summary.total.toLocaleString()}</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Average Rating</span>
              <span className={styles.statValue}>{formatRating(Math.round(summary.avg_rating || 0))}</span>
              <span className={styles.statHint}>{summary.avg_rating?.toFixed(1)} out of 5</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Positive Rate</span>
              <span className={styles.statValue}>
                {Math.round(((summary.sentiment_breakdown.positive || 0) / summary.total) * 100)}%
              </span>
            </div>
          </div>

          {/* Charts Row */}
          <div className={styles.chartsGrid}>
            <div className={styles.chartCard}>
              <h2 className={styles.chartTitle}>Sentiment Breakdown</h2>
              <div className={styles.chartContainer}>
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie 
                      data={pieData} 
                      dataKey="value" 
                      nameKey="name" 
                      cx="50%" 
                      cy="50%" 
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={4}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.key} fill={SENTIMENT_COLORS[entry.key]} />
                      ))}
                    </Pie>
                    <Legend 
                      verticalAlign="bottom" 
                      height={36}
                      iconType="circle"
                      wrapperStyle={{ fontSize: 12 }}
                    />
                    <Tooltip 
                      contentStyle={{
                        background: "white",
                        border: "1px solid var(--border-primary)",
                        borderRadius: "8px",
                        boxShadow: "var(--shadow-md)",
                        fontSize: 13
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className={styles.chartCard}>
              <h2 className={styles.chartTitle}>Top Topics</h2>
              {summary.top_topics?.length > 0 ? (
                <div className={styles.topicsList}>
                  {summary.top_topics.map(([topic, count]: [string, number]) => (
                    <div key={topic} className={styles.topicItem}>
                      <div className={styles.topicHeader}>
                        <span className={styles.topicName}>{topic.replace(/_/g, " ")}</span>
                        <span className={styles.topicCount}>{count}</span>
                      </div>
                      <div className={styles.topicBar}>
                        <div 
                          className={styles.topicFill} 
                          style={{ width: `${(count / summary.total) * 100}%` }} 
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={styles.emptyHint}>No topics extracted yet.</p>
              )}
            </div>
          </div>

          {/* Time Series Chart */}
          <div className={styles.timeCard}>
            <h2 className={styles.chartTitle}>Reviews Over Time</h2>
            <div className={styles.chartContainer} style={{ height: "300px" }}>
              {summary.reviews_over_time?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.reviews_over_time}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
                    <XAxis 
                      dataKey="date" 
                      tick={{ fontSize: 11, fill: '#737373' }} 
                      tickFormatter={(v) => v?.slice(5) || ""}
                      axisLine={{ stroke: '#e5e5e5' }}
                      tickLine={false}
                    />
                    <YAxis 
                      tick={{ fontSize: 11, fill: '#737373' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip 
                      contentStyle={{
                        background: "white",
                        border: "1px solid var(--border-primary)",
                        borderRadius: "8px",
                        boxShadow: "var(--shadow-md)",
                        fontSize: 13
                      }}
                    />
                    <Bar dataKey="positive" stackId="a" fill="#16a34a" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="neutral" stackId="a" fill="#737373" />
                    <Bar dataKey="negative" stackId="a" fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className={styles.emptyHint}>No time-series data yet.</p>
              )}
            </div>
          </div>

          {/* Reviews List */}
          <div className={styles.reviewsCard}>
            <div className={styles.reviewsHeader}>
              <h2 className={styles.chartTitle}>Recent Reviews</h2>
              <div className={styles.filterGroup}>
                {["all", "positive", "neutral", "negative"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f === "all" ? null : f)}
                    className={`${styles.filterBtn} ${(f === "all" && !filter) || filter === f ? styles.filterActive : ""}`}
                  >
                    {f === "all" ? "All" : f}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.reviewsList}>
              {filteredReviews.map((r) => (
                <div key={r.id} className={styles.reviewItem}>
                  <div className={styles.reviewHeader}>
                    <div className={styles.reviewMeta}>
                      <span className={styles.reviewRating}>{formatRating(r.rating || 0)}</span>
                      <span className={`${styles.sentimentBadge} ${getSentimentClass(r.sentiment)}`}>
                        {r.sentiment}
                      </span>
                    </div>
                    <span className={styles.reviewAuthor}>{r.author}</span>
                  </div>
                  {r.title && (
                    <h4 className={styles.reviewTitle}>{r.title}</h4>
                  )}
                  <p className={styles.reviewBody}>{r.body}</p>
                  {r.topics?.length > 0 && (
                    <div className={styles.reviewTopics}>
                      {r.topics.map((topic: string) => (
                        <span key={topic} className={styles.topicBadge}>{topic}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Empty States */}
      {summary && summary.total === 0 && !loading && (
        <div className={styles.emptyCard}>
          <div className={styles.emptyIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <h3>No reviews found</h3>
          <p>Click &quot;Fetch Live Reviews&quot; to pull from the App Store.</p>
        </div>
      )}

      {!summary && !loading && !selectedAppId && (
        <div className={styles.emptyCard}>
          <div className={styles.emptyIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <h3>Select an app to view insights</h3>
          <p>Choose an app above to analyze reviews, sentiment, and trends.</p>
        </div>
      )}
    </div>
  );
}
