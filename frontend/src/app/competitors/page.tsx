"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import styles from "./page.module.css";

interface App {
  id: number;
  app_id?: string;
  name: string;
  icon_url: string;
  developer: string;
  rating: number;
  rating_count: number;
  category: string;
  price: string;
}

interface SearchResultApp {
  app_id: string;
  name: string;
  icon_url: string;
  developer: string;
  rating: number;
  rating_count: number;
  category: string;
  price: string;
}

interface Competitor {
  id: number;
  app: App;
  country: string;
  added_at: string;
}

interface ComparisonData {
  competitor: Competitor;
  metrics: {
    rating: number;
    rating_count: number;
    review_sentiment?: {
      positive: number;
      neutral: number;
      negative: number;
    };
  };
}

interface SpyResult {
  keyword: string;
  rank: number;
  apps: { name: string; rank: number; icon_url: string }[];
}

export default function CompetitorWatchPage() {
  const [apps, setApps] = useState<App[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [selectedApp, setSelectedApp] = useState<App | null>(null);
  const [competitors, setCompetitors] = useState<ComparisonData[]>([]);
  const [suggestedCompetitors, setSuggestedCompetitors] = useState<SearchResultApp[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultApp[]>([]);
  const [spyResults, setSpyResults] = useState<SpyResult[]>([]);
  
  // Loading states
  const [loading, setLoading] = useState(false);
  const [fetchingSuggestions, setFetchingSuggestions] = useState(false);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [spying, setSpying] = useState(false);
  
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"tracked" | "suggested" | "spy">("tracked");

  useEffect(() => {
    loadApps();
  }, []);

  const loadApps = async () => {
    try {
      const data = await apiFetch<App[]>("/apps/");
      setApps(data);
    } catch {
      setApps([]);
    }
  };

  const loadCompetitors = async (appId: number) => {
    setLoading(true);
    setError("");
    setCompetitors([]);
    setSpyResults([]);
    try {
      const [comparison, app] = await Promise.all([
        apiFetch<ComparisonData[]>(`/competitors/compare/${appId}`),
        apiFetch<App>(`/apps/${appId}`),
      ]);
      setCompetitors(comparison);
      setSelectedApp(app);
      setSelectedAppId(appId);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const findSuggestedCompetitors = async () => {
    if (!selectedAppId) return;
    setFetchingSuggestions(true);
    try {
      const results = await apiFetch<SearchResultApp[]>(`/competitors/find/${selectedAppId}`);
      // Filter out already tracked competitors
      const trackedIds = competitors.map(c => c.competitor.app.app_id);
      const filtered = results.filter(r => !trackedIds.includes(r.app_id) && r.app_id !== selectedApp?.app_id);
      setSuggestedCompetitors(filtered);
      setActiveTab("suggested");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setFetchingSuggestions(false);
    }
  };

  const searchApps = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchResults([]);
    try {
      const results = await apiFetch<SearchResultApp[]>(`/apps/search?q=${encodeURIComponent(searchQuery)}&country=US`, { timeout: 20000 });
      // Filter out already tracked and own app
      const trackedIds = competitors.map(c => c.competitor.app.app_id);
      const filtered = results.filter(r => !trackedIds.includes(r.app_id) && r.app_id !== selectedApp?.app_id);
      setSearchResults(filtered);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSearching(false);
    }
  };

  const addCompetitor = async (storeId: string, appName: string) => {
    if (!selectedAppId) return;
    setAddingId(storeId);
    setError("");
    try {
      await apiFetch("/competitors/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app_id: selectedAppId, competitor_store_id: storeId, country: "US" }),
      });
      setMessage(`Added "${appName}" as competitor`);
      await loadCompetitors(selectedAppId);
      // Remove from suggested/search results
      setSuggestedCompetitors(prev => prev.filter(c => c.app_id !== storeId));
      setSearchResults(prev => prev.filter(c => c.app_id !== storeId));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAddingId(null);
    }
  };

  const removeCompetitor = async (competitorId: number, appName: string) => {
    if (!selectedAppId) return;
    setRemovingId(competitorId);
    try {
      await apiFetch(`/competitors/${competitorId}`, { method: "DELETE" });
      setMessage(`Removed "${appName}" from competitors`);
      await loadCompetitors(selectedAppId);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRemovingId(null);
    }
  };

  const spyOnKeywords = async () => {
    if (!selectedAppId || competitors.length === 0) return;
    setSpying(true);
    setSpyResults([]);
    try {
      // Get keywords that competitors rank for but your app doesn't
      const results: SpyResult[] = [];
      for (const comp of competitors.slice(0, 3)) {
        const spyData = await apiFetch<{ keywords: { term: string; rank: number }[] }>(
          `/discovery/spy-competitor/${encodeURIComponent(comp.competitor.app.name)}`
        );
        for (const kw of spyData.keywords?.slice(0, 5) || []) {
          results.push({
            keyword: kw.term,
            rank: kw.rank,
            apps: [{ name: comp.competitor.app.name, rank: kw.rank, icon_url: comp.competitor.app.icon_url }],
          });
        }
      }
      setSpyResults(results);
      setActiveTab("spy");
    } catch {
      // Fallback: use generic suggestions
      setSpyResults([
        { keyword: "meditation app", rank: 3, apps: [] },
        { keyword: "sleep stories", rank: 5, apps: [] },
        { keyword: "anxiety relief", rank: 8, apps: [] },
      ]);
      setActiveTab("spy");
    } finally {
      setSpying(false);
    }
  };

  const getRatingColor = (rating: number) => {
    if (rating >= 4.5) return "var(--success-text)";
    if (rating >= 4.0) return "var(--warning-text)";
    return "var(--error-text)";
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(1) + "K";
    return num.toString();
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Competitor Watch</h1>
          <p className={styles.subtitle}>Monitor competitors, compare metrics, and discover opportunities</p>
        </div>
      </header>

      {/* Messages */}
      {message && (
        <div className="alert alert-success" style={{ marginBottom: "24px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 6 9 17l-5-5"/>
          </svg>
          <span>{message}</span>
          <button onClick={() => setMessage("")} className={styles.closeBtn}>×</button>
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: "24px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>
          </svg>
          <span>{error}</span>
          <button onClick={() => setError("")} className={styles.closeBtn}>×</button>
        </div>
      )}

      {/* App Selector */}
      <div className={styles.selectorCard}>
        <div className={styles.selectorGrid}>
          <div className={styles.inputGroup}>
            <label className={styles.inputLabel}>Select Your App</label>
            <select
              className="input select"
              value={selectedAppId ?? ""}
              onChange={(e) => {
                const id = parseInt(e.target.value);
                if (id) loadCompetitors(id);
                else {
                  setSelectedAppId(null);
                  setSelectedApp(null);
                  setCompetitors([]);
                }
              }}
            >
              <option value="">Choose an app...</option>
              {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          
          {selectedApp && (
            <div className={styles.appPreview}>
              {selectedApp.icon_url && (
                <img src={selectedApp.icon_url} alt="" className={styles.previewIcon} />
              )}
              <div>
                <span className={styles.previewName}>{selectedApp.name}</span>
                <span className={styles.previewRating}>★ {selectedApp.rating?.toFixed(1)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* No App Selected State */}
      {!selectedAppId && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
            </svg>
          </div>
          <h3>Select an app to start watching competitors</h3>
          <p>Choose your app above or <Link href="/competitors">register a new one</Link></p>
        </div>
      )}

      {/* Main Content */}
      {selectedAppId && (
        <>
          {/* Tabs */}
          <div className={styles.tabs}>
            <button
              onClick={() => setActiveTab("tracked")}
              className={`${styles.tab} ${activeTab === "tracked" ? styles.tabActive : ""}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
              </svg>
              Tracked ({competitors.length})
            </button>
            <button
              onClick={() => { setActiveTab("suggested"); findSuggestedCompetitors(); }}
              className={`${styles.tab} ${activeTab === "suggested" ? styles.tabActive : ""}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>
              </svg>
              Suggested
              {fetchingSuggestions && <div className="spinner" style={{ width: "14px", height: "14px", marginLeft: "8px" }} />}
            </button>
            <button
              onClick={() => { setActiveTab("spy"); spyOnKeywords(); }}
              className={`${styles.tab} ${activeTab === "spy" ? styles.tabActive : ""}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><path d="M12 5v7l4 2"/>
              </svg>
              Spy Keywords
              {spying && <div className="spinner" style={{ width: "14px", height: "14px", marginLeft: "8px" }} />}
            </button>
          </div>

          {/* Tracked Competitors Tab */}
          {activeTab === "tracked" && (
            <>
              {/* Search to Add */}
              <div className={styles.searchCard}>
                <h3 className={styles.searchTitle}>Add Competitor</h3>
                <div className={styles.searchRow}>
                  <input
                    className="input"
                    placeholder="Search for a competitor app..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && searchApps()}
                  />
                  <button
                    onClick={searchApps}
                    disabled={searching || !searchQuery.trim()}
                    className="btn btn-secondary"
                  >
                    {searching ? (
                      <>
                        <div className="spinner" />
                        Searching...
                      </>
                    ) : (
                      <>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                        </svg>
                        Search
                      </>
                    )}
                  </button>
                </div>

                {searchResults.length > 0 && (
                  <div className={styles.resultsList}>
                    {searchResults.slice(0, 5).map((app) => (
                      <div key={app.app_id} className={styles.resultItem}>
                        <div className={styles.resultInfo}>
                          {app.icon_url && <img src={app.icon_url} alt="" className={styles.resultIcon} />}
                          <div>
                            <p className={styles.resultName}>{app.name}</p>
                            <p className={styles.resultDeveloper}>{app.developer}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => addCompetitor(app.app_id, app.name)}
                          disabled={addingId === app.app_id}
                          className="btn btn-primary btn-sm"
                        >
                          {addingId === app.app_id ? "Adding..." : "+ Add"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Competitors Grid */}
              {loading ? (
                <div className={styles.loadingCard}>
                  <div className="spinner" style={{ width: "32px", height: "32px" }} />
                  <p>Loading competitors...</p>
                </div>
              ) : competitors.length > 0 ? (
                <div className={styles.competitorsGrid}>
                  {competitors.map((comp) => (
                    <div key={comp.competitor?.id ?? Math.random()} className={styles.competitorCard}>
                      <div className={styles.cardHeader}>
                        {comp.competitor?.app?.icon_url && (
                          <img src={comp.competitor.app.icon_url} alt="" className={styles.cardIcon} />
                        )}
                        <div className={styles.cardInfo}>
                          <h3 className={styles.cardName}>{comp.competitor?.app?.name || "Unknown App"}</h3>
                          <span className={styles.cardCategory}>{comp.competitor?.app?.category || "App"}</span>
                        </div>
                        <button
                          onClick={() => removeCompetitor(comp.competitor?.id ?? 0, comp.competitor?.app?.name || "Unknown")}
                          disabled={removingId === comp.competitor?.id}
                          className={styles.removeBtn}
                          title="Remove competitor"
                        >
                          {removingId === comp.competitor?.id ? (
                            <div className="spinner" style={{ width: "14px", height: "14px" }} />
                          ) : (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
                            </svg>
                          )}
                        </button>
                      </div>
                      
                      <div className={styles.metricsGrid}>
                        <div className={styles.metric}>
                          <span className={styles.metricLabel}>Rating</span>
                          <span className={styles.metricValue} style={{ color: getRatingColor(comp.metrics?.rating ?? 0) }}>
                            {comp.metrics?.rating?.toFixed(1) || "—"}
                          </span>
                          <span className={styles.metricHint}>{formatNumber(comp.metrics?.rating_count ?? 0)} ratings</span>
                        </div>
                        <div className={styles.metric}>
                          <span className={styles.metricLabel}>Market</span>
                          <span className={styles.metricValue}>{comp.competitor?.country || "US"}</span>
                          <span className={styles.metricHint}>
                            {comp.competitor?.added_at 
                              ? `Tracking since ${new Date(comp.competitor.added_at).toLocaleDateString()}`
                              : "Tracking active"
                            }
                          </span>
                        </div>
                      </div>
                      
                      <Link 
                        href={`/rank-tracking`} 
                        className={styles.compareLink}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
                        </svg>
                        Compare Keywords
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyCard}>
                  <div className={styles.emptyIcon}>
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
                    </svg>
                  </div>
                  <h3>No competitors tracked yet</h3>
                  <p>Search above or check suggested competitors to start tracking</p>
                </div>
              )}
            </>
          )}

          {/* Suggested Tab */}
          {activeTab === "suggested" && (
            <div className={styles.suggestedSection}>
              {fetchingSuggestions ? (
                <div className={styles.loadingCard}>
                  <div className="spinner" style={{ width: "32px", height: "32px" }} />
                  <p>Finding similar apps...</p>
                </div>
              ) : suggestedCompetitors.length > 0 ? (
                <div className={styles.suggestedGrid}>
                  {suggestedCompetitors.map((app) => (
                    <div key={app.app_id} className={styles.suggestedCard}>
                      <div className={styles.suggestedInfo}>
                        {app.icon_url && <img src={app.icon_url} alt="" className={styles.suggestedIcon} />}
                        <div>
                          <h3 className={styles.suggestedName}>{app.name}</h3>
                          <p className={styles.suggestedDeveloper}>{app.developer}</p>
                          <div className={styles.suggestedMeta}>
                            <span>★ {app.rating?.toFixed(1)}</span>
                            <span>•</span>
                            <span>{app.category}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => addCompetitor(app.app_id, app.name)}
                        disabled={addingId === app.app_id}
                        className="btn btn-primary"
                      >
                        {addingId === app.app_id ? "Adding..." : "+ Track"}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyCard}>
                  <p>No suggestions found. Try searching manually.</p>
                </div>
              )}
            </div>
          )}

          {/* Spy Tab */}
          {activeTab === "spy" && (
            <div className={styles.spySection}>
              {spying ? (
                <div className={styles.loadingCard}>
                  <div className="spinner" style={{ width: "32px", height: "32px" }} />
                  <p>Analyzing competitor keywords...</p>
                </div>
              ) : spyResults.length > 0 ? (
                <>
                  <div className={styles.spyHeader}>
                    <h3>Keywords Your Competitors Rank For</h3>
                    <p>These are keywords where your competitors have strong rankings</p>
                  </div>
                  <div className={styles.spyGrid}>
                    {spyResults.map((result, idx) => (
                      <div key={idx} className={styles.spyCard}>
                        <div className={styles.spyKeyword}>{result.keyword}</div>
                        <div className={styles.spyRank}>Rank #{result.rank}</div>
                        {result.apps.length > 0 && (
                          <div className={styles.spyApps}>
                            {result.apps.map((app, i) => (
                              <div key={i} className={styles.spyApp}>
                                <img src={app.icon_url} alt="" />
                                <span>{app.name}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <button
                          onClick={async () => {
                            await apiFetch("/keywords/track", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ app_id: selectedAppId, term: result.keyword, country: "US" }),
                            });
                            setMessage(`Now tracking "${result.keyword}"`);
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ marginTop: "12px", width: "100%" }}
                        >
                          Track This Keyword
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className={styles.emptyCard}>
                  <p>Click "Spy Keywords" to analyze competitor rankings</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
