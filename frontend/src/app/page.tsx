"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { API_BASE, apiFetch, HealthInfo, isBackendOutdated } from "@/lib/api";
import styles from "./page.module.css";

interface Stats {
  total_apps: number;
  tracked_keywords: number;
  total_reviews: number;
  competitors: number;
  rank_records: number;
  owner_app: { id: number; name: string; icon_url: string; rating: number } | null;
  recent_ranks: { term: string; current_rank: number | null; best_rank: number | null; country: string }[];
}

const features = [
  {
    title: "Market Intelligence",
    description: "Discover trending keywords and market opportunities.",
    href: "/discovery",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <path d="M12 16v-4"/><path d="M12 8h.01"/>
      </svg>
    ),
  },
  {
    title: "Keyword Research",
    description: "Live App Store search with popularity scores.",
    href: "/keywords",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
      </svg>
    ),
  },
  {
    title: "Keyword Workspace",
    description: "Track rankings, popularity, and competitor positions.",
    href: "/rank-tracking",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
      </svg>
    ),
  },
  {
    title: "Review Insights",
    description: "Sentiment analysis and trend tracking.",
    href: "/reviews",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
    ),
  },
  {
    title: "Competitor Watch",
    description: "Monitor competitors across markets.",
    href: "/competitors",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
      </svg>
    ),
  },
];

const statCards: { key: keyof Pick<Stats, "tracked_keywords" | "total_reviews" | "competitors" | "rank_records">; label: string }[] = [
  { key: "tracked_keywords", label: "Keywords Tracked" },
  { key: "total_reviews", label: "Reviews Analyzed" },
  { key: "competitors", label: "Competitors" },
  { key: "rank_records", label: "Rank Data Points" },
];

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadData = async () => {
      try {
        const h = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(5000) });
        if (h.ok) {
          const healthData = await h.json();
          setHealth(healthData);
          const s = await apiFetch<Stats>("/dashboard/stats");
          setStats(s);
        } else {
          setHealth(null);
        }
      } catch (e) {
        setHealth(null);
        setError("Cannot connect to backend. Is port 8000 running?");
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  const getHealthStatus = () => {
    if (!health) return { label: "Disconnected", color: "#dc2626", bg: "#fee2e2" };
    if (isBackendOutdated(health)) return { label: "Update Required", color: "#d97706", bg: "#fef3c7" };
    return { label: "Connected", color: "#059669", bg: "#dcfce7" };
  };

  const healthStatus = getHealthStatus();

  return (
    <div className={styles.dashboard}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>Overview of your App Store intelligence</p>
        </div>
        <div className={styles.actions}>
          <div className={styles.healthBadge} style={{ background: healthStatus.bg, color: healthStatus.color }}>
            <span className={styles.healthDot} style={{ background: healthStatus.color }} />
            {healthStatus.label}
          </div>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: "24px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>
          </svg>
          {error}
        </div>
      )}

      {/* Stats Grid */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Overview</h2>
        <div className={styles.statsGrid}>
          {statCards.map(({ key, label }) => (
            <div key={key} className={styles.statCard}>
              <span className={styles.statLabel}>{label}</span>
              <span className={styles.statValue}>
                {isLoading ? <span className="skeleton-inline" /> : ((stats?.[key] as number) ?? 0)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Your App Section */}
      {stats?.owner_app && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Your App</h2>
          <div className={styles.appCard}>
            <div className={styles.appHeader}>
              {stats.owner_app.icon_url && (
                <img src={stats.owner_app.icon_url} alt="" className={styles.appIcon} />
              )}
              <div className={styles.appInfo}>
                <h3>{stats.owner_app.name}</h3>
                <div className={styles.appRating}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="#f59e0b">
                    <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                  </svg>
                  <span>{stats.owner_app.rating?.toFixed(1) || "—"}</span>
                </div>
              </div>
            </div>
            
            {stats.recent_ranks.length > 0 && (
              <div className={styles.keywordsContainer}>
                {stats.recent_ranks.slice(0, 6).map((rank) => (
                  <div key={rank.term} className={styles.keywordPill}>
                    <span className={styles.keywordName}>{rank.term}</span>
                    <span className={`${styles.keywordRank} ${getRankClass(rank.current_rank)}`}>
                      {rank.current_rank ? `#${rank.current_rank}` : "—"}
                    </span>
                    <span className={styles.keywordCountry}>{rank.country}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Features Grid */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Tools</h2>
        <div className={styles.featuresGrid}>
          {features.map((feature) => (
            <Link key={feature.href} href={feature.href} className={styles.featureCard}>
              <div className={styles.featureIcon}>
                {feature.icon}
              </div>
              <div className={styles.featureContent}>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
              <svg className={styles.featureArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m9 18 6-6-6-6"/>
              </svg>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function getRankClass(rank: number | null): string {
  if (!rank) return styles.rankNone;
  if (rank <= 3) return styles.rankTop;
  if (rank <= 10) return styles.rankGood;
  if (rank <= 20) return styles.rankOk;
  return styles.rankPoor;
}
