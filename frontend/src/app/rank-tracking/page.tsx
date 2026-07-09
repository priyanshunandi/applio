"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { apiFetch, checkHealth, isBackendOutdated, HealthInfo } from "@/lib/api";
import { KeywordWorkspaceTable, KeywordRow } from "@/components/KeywordWorkspaceTable";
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

function needsLiveData(keywords: KeywordRow[]) {
  return keywords.some(
    (k) => !k.last_refreshed_at || (k.popularity === 0 && (k.rankings?.length ?? 0) === 0)
  );
}

export default function KeywordWorkspace() {
  const [apps, setApps] = useState<any[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [keywords, setKeywords] = useState<KeywordRow[]>([]);
  const [country, setCountry] = useState("US");
  const [newKeyword, setNewKeyword] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [selectedTk, setSelectedTk] = useState<number | null>(null);
  const [history, setHistory] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const autoRefreshKey = useRef<string | null>(null);

  useEffect(() => {
    checkHealth().then(setHealth);
    apiFetch<any[]>("/apps/")
      .then((data) => {
        setApps(data);
        if (data.length > 0 && !selectedAppId) {
          selectApp(data[0].id);
        }
      })
      .catch(() => setError("Cannot load apps. Is the backend running on port 8000?"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadWorkspace = useCallback(async (appId: number, market = country) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ country: market });
      const data = await apiFetch<{ app: any; keywords: KeywordRow[] }>(
        `/keywords/workspace/${appId}?${params}`,
        { timeout: 30000 }
      );
      setSelectedApp(data.app);
      setKeywords(data.keywords || []);
      return data.keywords || [];
    } catch (e: any) {
      setError(e.message);
      setKeywords([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [country]);

  const loadHistory = async (tkId: number) => {
    setSelectedTk(tkId);
    const data = await apiFetch<{ history: any[] }>(`/keywords/history/${tkId}?days=30`);
    setHistory(data.history);
  };

  const refreshAll = useCallback(async (appId = selectedAppId) => {
    if (!appId) return;
    setRefreshing(true);
    setMessage("");
    setError("");
    try {
      const data = await apiFetch<{ keywords: KeywordRow[]; app: any }>(
        `/keywords/workspace/${appId}/refresh`,
        { method: "POST", timeout: 120000 }
      );
      const refreshed = (data.keywords || []).filter((k) => (k.country || "US") === country);
      setKeywords(refreshed.length ? refreshed : data.keywords || []);
      setSelectedApp(data.app);
      setMessage(`Refreshed ${data.keywords?.length || 0} keywords from App Store`);
      if (selectedTk) loadHistory(selectedTk);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRefreshing(false);
    }
  }, [selectedAppId, country, selectedTk]);

  useEffect(() => {
    if (!selectedAppId || loading || refreshing) return;
    if (!needsLiveData(keywords)) return;

    const key = `${selectedAppId}:${country}`;
    if (autoRefreshKey.current === key) return;
    autoRefreshKey.current = key;

    refreshAll(selectedAppId);
  }, [selectedAppId, country, keywords, loading, refreshing, refreshAll]);

  useEffect(() => {
    if (selectedAppId) {
      autoRefreshKey.current = null;
      loadWorkspace(selectedAppId, country);
    }
  }, [country, selectedAppId, loadWorkspace]);

  const selectApp = (appId: number) => {
    setSelectedAppId(appId);
    setSelectedTk(null);
    setHistory(null);
    setMessage("");
    autoRefreshKey.current = null;
    loadWorkspace(appId, country);
  };

  const addKeyword = async () => {
    if (!selectedAppId || !newKeyword.trim()) return;
    const term = newKeyword.trim();
    setLoading(true);
    setError("");
    try {
      const row = await apiFetch<KeywordRow>("/keywords/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app_id: selectedAppId, term, country }),
        timeout: 60000,
      });
      setNewKeyword("");
      setShowAdd(false);
      setMessage(`Added "${term}" — rank ${row.position ? `#${row.position}` : "not in top 25 yet"}`);
      autoRefreshKey.current = null;
      await loadWorkspace(selectedAppId, country);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const saveNotes = async (id: number, notes: string) => {
    try {
      await apiFetch(`/keywords/track/${id}/notes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
    } catch {
      /* ignore note save errors */
    }
  };

  const removeKeyword = async (id: number) => {
    await apiFetch(`/keywords/track/${id}`, { method: "DELETE" });
    if (selectedAppId) loadWorkspace(selectedAppId, country);
    if (selectedTk === id) { setSelectedTk(null); setHistory(null); }
  };

  const staleBanner = needsLiveData(keywords) && keywords.length > 0 && !refreshing;
  const outdated = health && isBackendOutdated(health);

  return (
    <div className={styles.container}>
      {/* App Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h3>Your Apps</h3>
        </div>
        <div className={styles.appList}>
          {apps.length === 0 ? (
            <div className={styles.emptyApps}>
              <p>No apps yet</p>
              <Link href="/competitors">Register one →</Link>
            </div>
          ) : (
            apps.map((app) => (
              <button
                key={app.id}
                onClick={() => selectApp(app.id)}
                className={`${styles.appItem} ${selectedAppId === app.id ? styles.active : ""}`}
              >
                {app.icon_url && (
                  <img src={app.icon_url} alt="" className={styles.appThumb} />
                )}
                <span className={styles.appName}>{app.name}</span>
                {selectedAppId === app.id && <span className={styles.activeIndicator} />}
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className={styles.main}>
        {!selectedAppId ? (
          <div className={styles.emptyState}>
            {loading ? (
              <>
                <div className="spinner" style={{ width: "32px", height: "32px" }} />
                <p>Loading workspace...</p>
              </>
            ) : (
              <>
                <div className={styles.emptyIcon}>
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
                  </svg>
                </div>
                <p>Select an app from the sidebar to view keywords</p>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Header */}
            <header className={styles.header}>
              <div className={styles.headerMain}>
                {selectedApp?.icon_url && (
                  <img src={selectedApp.icon_url} alt="" className={styles.headerIcon} />
                )}
                <div className={styles.headerInfo}>
                  <h1>{selectedApp?.name}</h1>
                  <div className={styles.headerMeta}>
                    <span className={styles.metaItem}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M12 20h9"/><path d="M12 4v16"/><path d="M3 12h9"/>
                      </svg>
                      {keywords.length} keyword{keywords.length !== 1 ? "s" : ""}
                    </span>
                    <span className={styles.metaSeparator} />
                    <span className={styles.metaItem}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <circle cx="12" cy="12" r="10"/><path d="m15 10-4 4-2-2"/>
                      </svg>
                      {country}
                    </span>
                  </div>
                </div>
              </div>
              <div className={styles.headerActions}>
                <div className={styles.selectWrapper}>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={`input select ${styles.countrySelect}`}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <button onClick={() => setShowAdd(true)} className="btn btn-primary">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M5 12h14"/>
                  </svg>
                  Add Keyword
                </button>
                <button
                  onClick={() => refreshAll()}
                  disabled={refreshing || keywords.length === 0}
                  className="btn btn-secondary"
                >
                  {refreshing ? (
                    <>
                      <div className="spinner" />
                      Refreshing...
                    </>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 21h5v-5"/>
                      </svg>
                      Refresh All
                    </>
                  )}
                </button>
              </div>
            </header>

            {/* Alerts */}
            {outdated && (
              <div className="alert alert-warning" style={{ marginBottom: "20px" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 9v4"/><path d="M12 17h.01"/><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                </svg>
                <span>Backend update required. Run <code style={{ fontFamily: "var(--font-mono)", fontSize: "12px", padding: "2px 6px", background: "rgba(0,0,0,0.05)", borderRadius: "4px" }}>start-backend.bat</code> to get the latest features.</span>
              </div>
            )}

            {staleBanner && (
              <div className="alert alert-info" style={{ marginBottom: "20px" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
                </svg>
                <span>Fetching live App Store data automatically...</span>
              </div>
            )}

            {message && (
              <div className="alert alert-success" style={{ marginBottom: "20px" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 6 9 17l-5-5"/>
                </svg>
                <span>{message}</span>
              </div>
            )}

            {error && (
              <div className="alert alert-error" style={{ marginBottom: "20px" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>
                </svg>
                <span>{error}</span>
              </div>
            )}

            {/* Add Keyword Form */}
            {showAdd && (
              <div className={styles.addForm}>
                <input
                  autoFocus
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addKeyword()}
                  placeholder={`Enter keyword for ${country}...`}
                  className="input"
                  style={{ flex: 1 }}
                />
                <button onClick={addKeyword} disabled={loading} className="btn btn-primary">
                  {loading ? "Adding..." : "Add"}
                </button>
                <button onClick={() => setShowAdd(false)} className="btn btn-ghost">
                  Cancel
                </button>
              </div>
            )}

            {/* Table */}
            <div className="table-container" style={{ marginBottom: "24px" }}>
              <KeywordWorkspaceTable
                rows={keywords}
                loading={loading && keywords.length === 0}
                loadingRows={6}
                editableNotes
                onNotesChange={saveNotes}
                onRemove={removeKeyword}
                onSelect={loadHistory}
                selectedId={selectedTk}
              />
            </div>

            {/* History Chart */}
            {selectedTk && (
              <div className={styles.historySection}>
                <h3>Rank History (30 days)</h3>
                <div className={styles.chartContainer}>
                  {history && history.length > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <LineChart data={history}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" vertical={false} />
                        <XAxis 
                          dataKey="date" 
                          tick={{ fontSize: 11, fill: '#737373' }} 
                          tickFormatter={(v) => v?.slice(5, 10) || ""}
                          axisLine={{ stroke: '#e5e5e5' }}
                          tickLine={false}
                        />
                        <YAxis 
                          reversed 
                          tick={{ fontSize: 11, fill: '#737373' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            background: 'white', 
                            border: '1px solid #e5e5e5', 
                            borderRadius: '8px',
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                          }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="rank" 
                          stroke="#171717" 
                          strokeWidth={2}
                          dot={{ r: 3, fill: '#171717', strokeWidth: 0 }}
                          activeDot={{ r: 5, fill: '#000' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="empty-state">
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: "12px", opacity: 0.5 }}>
                        <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
                      </svg>
                      <p>No history yet — refresh ranks to start tracking</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
