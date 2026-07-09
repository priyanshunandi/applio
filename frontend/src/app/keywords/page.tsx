"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { KeywordWorkspaceTable, KeywordRow, RankingApp } from "@/components/KeywordWorkspaceTable";
import { AppDetailModal } from "@/components/AppDetailModal";
import styles from "./page.module.css";

const COUNTRIES = [
  { code: "US", label: "🇺🇸 US" },
  { code: "GB", label: "🇬🇧 UK" },
  { code: "DE", label: "🇩🇪 DE" },
  { code: "JP", label: "🇯🇵 JP" },
  { code: "FR", label: "🇫🇷 FR" },
  { code: "CA", label: "🇨🇦 CA" },
  { code: "AU", label: "🇦🇺 AU" },
];

export default function KeywordResearchPage() {
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("US");
  const [apps, setApps] = useState<any[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [preview, setPreview] = useState<KeywordRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  
  // Modal state for app details
  const [selectedAppForModal, setSelectedAppForModal] = useState<RankingApp | null>(null);
  const [modalKeyword, setModalKeyword] = useState("");
  const [modalCountry, setModalCountry] = useState("US");

  useEffect(() => {
    apiFetch<any[]>("/apps/").then(setApps).catch(() => {});
  }, []);

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError("");
    setPreview(null);
    setMessage("");
    try {
      const params = new URLSearchParams({ q: query.trim(), country });
      if (selectedAppId) params.set("app_id", String(selectedAppId));
      const data = await apiFetch<KeywordRow>(`/keywords/preview?${params}`, { timeout: 25000 });
      setPreview(data);
    } catch (e: any) {
      setError(e.message || "Search failed. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  const addToWorkspace = async () => {
    if (!selectedAppId || !preview) return;
    setTracking(true);
    try {
      await apiFetch("/keywords/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app_id: selectedAppId, term: preview.term, country }),
      });
      setMessage(`"${preview.term}" added to your keyword workspace`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTracking(false);
    }
  };

  const getDifficultyColor = (label?: string) => {
    if (!label) return { bg: "var(--bg-tertiary)", text: "var(--text-tertiary)" };
    if (label.includes("Very Easy") || label.includes("Easy")) return { bg: "var(--success-bg)", text: "var(--success-text)" };
    if (label.includes("Moderate")) return { bg: "var(--warning-bg)", text: "var(--warning-text)" };
    return { bg: "var(--error-bg)", text: "var(--error-text)" };
  };

  const getChanceColor = (chance?: string) => {
    if (!chance) return { bg: "var(--bg-tertiary)", text: "var(--text-tertiary)" };
    if (chance === "high") return { bg: "var(--success-bg)", text: "var(--success-text)" };
    if (chance === "medium") return { bg: "var(--warning-bg)", text: "var(--warning-text)" };
    return { bg: "var(--error-bg)", text: "var(--error-text)" };
  };

  const handleAppClick = (app: RankingApp, keyword: string, currentCountry: string) => {
    setSelectedAppForModal(app);
    setModalKeyword(keyword);
    setModalCountry(currentCountry);
  };

  const closeModal = () => {
    setSelectedAppForModal(null);
    setModalKeyword("");
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Keyword Research</h1>
          <p className={styles.subtitle}>Discover keyword opportunities with live App Store data</p>
        </div>
      </header>

      {/* Search Card */}
      <div className={styles.searchCard}>
        <div className={styles.searchGrid}>
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>Keyword</label>
            <input
              className="input"
              placeholder="Enter keyword (e.g. habit tracker, meditation)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && search()}
            />
          </div>
          <div className={styles.inputGroup} style={{ maxWidth: "140px" }}>
            <label className={styles.inputLabel}>Market</label>
            <select
              className="input select"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            >
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </div>
          <div className={styles.inputGroup} style={{ maxWidth: "200px" }}>
            <label className={styles.inputLabel}>Your App</label>
            <select
              className="input select"
              value={selectedAppId ?? ""}
              onChange={(e) => setSelectedAppId(e.target.value ? parseInt(e.target.value) : null)}
            >
              <option value="">Optional</option>
              {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div className={styles.buttonWrapper}>
            <button
              onClick={search}
              disabled={loading || !query.trim()}
              className="btn btn-primary"
              style={{ height: "40px" }}
            >
              {loading ? (
                <>
                  <div className="spinner" />
                  Analyzing...
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                  </svg>
                  Analyze
                </>
              )}
            </button>
          </div>
        </div>
        <p className={styles.hint}>
          Select your app to see your position (#rank). Without an app, you still get popularity, difficulty, and top 5 rankings.
        </p>
      </div>

      {/* Alerts */}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: "20px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>
          </svg>
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="alert alert-success" style={{ marginBottom: "20px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 6 9 17l-5-5"/>
          </svg>
          <span>{message} — view in <a href="/rank-tracking" style={{ fontWeight: 600, textDecoration: "underline" }}>Keyword Workspace</a></span>
        </div>
      )}

      {/* Loading State */}
      {loading && !preview && (
        <div className={styles.loadingCard}>
          <div className="spinner" style={{ width: "32px", height: "32px" }} />
          <p>Fetching live App Store data...</p>
        </div>
      )}

      {/* Results */}
      {preview && !loading && (
        <>
          <div className={styles.resultsHeader}>
            <h2>Analysis Results</h2>
            {selectedAppId && (
              <button
                onClick={addToWorkspace}
                disabled={tracking}
                className="btn btn-primary"
              >
                {tracking ? (
                  <>
                    <div className="spinner" />
                    Adding...
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                    Track This Keyword
                  </>
                )}
              </button>
            )}
          </div>

          {/* Keyword Table */}
          <div className="table-container" style={{ marginBottom: "24px" }}>
            <KeywordWorkspaceTable 
              rows={[preview]} 
              showActions={false}
              onAppClick={handleAppClick}
              currentKeyword={preview.term}
              currentCountry={country}
            />
          </div>

          {/* Metric Cards */}
          <div className={styles.metricsGrid}>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Search Results</span>
              <span className={styles.metricValue}>{preview.total_results ?? preview.rankings?.length ?? 0}</span>
              <span className={styles.metricHint}>apps found</span>
            </div>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Difficulty</span>
              <span className={styles.metricValue} style={{ color: getDifficultyColor(preview.difficulty_label).text }}>
                {preview.difficulty_label || "—"}
              </span>
              <span 
                className={styles.badge}
                style={{ 
                  background: getDifficultyColor(preview.difficulty_label).bg, 
                  color: getDifficultyColor(preview.difficulty_label).text 
                }}
              >
                {preview.difficulty || 0}/100
              </span>
            </div>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Chance to Rank</span>
              <span className={styles.metricValue} style={{ color: getChanceColor(preview.chance_to_rank).text }}>
                {preview.chance_to_rank || "—"}
              </span>
              <span 
                className={styles.badge}
                style={{ 
                  background: getChanceColor(preview.chance_to_rank).bg, 
                  color: getChanceColor(preview.chance_to_rank).text 
                }}
              >
                {preview.chance_to_rank === "high" ? "Good opportunity" : preview.chance_to_rank === "medium" ? "Moderate" : "Challenging"}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Empty State */}
      {!loading && !preview && !error && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
          </div>
          <h3>Enter a keyword to analyze</h3>
          <p>Get popularity, difficulty, and competitor rankings from the App Store</p>
        </div>
      )}

      {/* App Detail Modal */}
      <AppDetailModal
        app={selectedAppForModal}
        keyword={modalKeyword}
        country={modalCountry}
        onClose={closeModal}
      />
    </div>
  );
}
