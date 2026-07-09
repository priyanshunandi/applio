"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import styles from "./page.module.css";

interface TrendingKeyword {
  term: string;
  growth: number;
  volume: string;
  difficulty: number;
}

interface Opportunity {
  keyword: string;
  growth: number;
  volume: string;
  difficulty: number;
  competition: string;
  opportunity_score: number;
  rationale: string;
}

interface Recommendation {
  category: string;
  opportunity: string;
  rationale: string;
  hot_keywords: string[];
  difficulty: number;
  market_size: string;
  confidence: number;
}

interface KeywordInsight {
  keyword: string;
  search_results: number;
  competition_level: string;
  difficulty_score: number;
  popularity_score: number;
  chance_to_rank: string;
  recommendation: string;
  suggested_action: string;
  estimated_daily_searches: number;
  market_gap_analysis: {
    saturated: boolean;
    opportunity_exists: boolean;
  };
  top_performers: {
    name: string;
    rating: number;
    ratings_count: number;
    developer: string;
    strength: string;
  }[];
}

interface SpyResult {
  target_app: {
    name: string;
    developer: string;
    icon_url: string;
    rating: number;
    category: string;
  };
  extracted_keywords: {
    keyword: string;
    source: string;
    confidence: number;
  }[];
  total_keywords: number;
}

interface Suggestion {
  term: string;
  type: string;
  competition: number;
  estimated_traffic: number;
}

type TabType = "trending" | "opportunities" | "recommendations" | "validate" | "spy" | "suggestions";

export default function MarketIntelligencePage() {
  const [activeTab, setActiveTab] = useState<TabType>("trending");
  
  // Data states
  const [trendingKeywords, setTrendingKeywords] = useState<TrendingKeyword[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  
  // Tool states
  const [insightQuery, setInsightQuery] = useState("");
  const [keywordInsight, setKeywordInsight] = useState<KeywordInsight | null>(null);
  
  const [spyQuery, setSpyQuery] = useState("");
  const [spyResults, setSpyResults] = useState<SpyResult | null>(null);
  
  const [suggestionSeed, setSuggestionSeed] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  
  // Loading states
  const [loading, setLoading] = useState<Record<TabType, boolean>>({
    trending: false,
    opportunities: false,
    recommendations: false,
    validate: false,
    spy: false,
    suggestions: false,
  });
  
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Initial load
  useEffect(() => {
    loadTrending();
    loadOpportunities();
    loadRecommendations();
  }, []);

  const setTabLoading = (tab: TabType, isLoading: boolean) => {
    setLoading(prev => ({ ...prev, [tab]: isLoading }));
  };

  const loadTrending = async () => {
    setTabLoading("trending", true);
    try {
      const data = await apiFetch<TrendingKeyword[]>("/discovery/trending-keywords");
      setTrendingKeywords(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTabLoading("trending", false);
    }
  };

  const loadOpportunities = async () => {
    setTabLoading("opportunities", true);
    try {
      const data = await apiFetch<Opportunity[]>("/discovery/opportunities");
      setOpportunities(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTabLoading("opportunities", false);
    }
  };

  const loadRecommendations = async () => {
    setTabLoading("recommendations", true);
    try {
      const data = await apiFetch<Recommendation[]>("/discovery/what-to-build");
      setRecommendations(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTabLoading("recommendations", false);
    }
  };

  const loadKeywordInsight = async () => {
    if (!insightQuery.trim()) return;
    setTabLoading("validate", true);
    setError("");
    try {
      const data = await apiFetch<KeywordInsight>(`/discovery/keyword-insights/${encodeURIComponent(insightQuery)}`);
      setKeywordInsight(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTabLoading("validate", false);
    }
  };

  const spyOnCompetitor = async () => {
    if (!spyQuery.trim()) return;
    setTabLoading("spy", true);
    setError("");
    try {
      const data = await apiFetch<SpyResult>(`/discovery/spy-competitor/${encodeURIComponent(spyQuery)}`);
      setSpyResults(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTabLoading("spy", false);
    }
  };

  const getSuggestions = async () => {
    if (!suggestionSeed.trim()) return;
    setTabLoading("suggestions", true);
    setError("");
    try {
      const data = await apiFetch<{ suggestions: Suggestion[] }>(`/discovery/keyword-suggestions?seed=${encodeURIComponent(suggestionSeed)}`);
      setSuggestions(data.suggestions || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTabLoading("suggestions", false);
    }
  };

  const getDifficultyColor = (difficulty: number) => {
    if (difficulty < 30) return "var(--success-text)";
    if (difficulty < 50) return "var(--warning-text)";
    return "var(--error-text)";
  };

  const getVolumeBadge = (volume: string) => {
    switch (volume) {
      case "high": return { bg: "var(--success-bg)", text: "var(--success-text)" };
      case "medium": return { bg: "var(--warning-bg)", text: "var(--warning-text)" };
      default: return { bg: "var(--bg-tertiary)", text: "var(--text-tertiary)" };
    }
  };

  const getChanceBadge = (chance: string) => {
    switch (chance) {
      case "high": return { bg: "var(--success-bg)", text: "var(--success-text)", label: "High" };
      case "medium": return { bg: "var(--warning-bg)", text: "var(--warning-text)", label: "Medium" };
      case "low": return { bg: "var(--error-bg)", text: "var(--error-text)", label: "Low" };
      default: return { bg: "var(--bg-tertiary)", text: "var(--text-tertiary)", label: "Unknown" };
    }
  };

  const tabs = [
    { id: "trending" as TabType, label: "Trending", count: trendingKeywords.length },
    { id: "opportunities" as TabType, label: "Opportunities", count: opportunities.length },
    { id: "recommendations" as TabType, label: "What to Build", count: recommendations.length },
    { id: "validate" as TabType, label: "Validate Idea" },
    { id: "spy" as TabType, label: "Spy" },
    { id: "suggestions" as TabType, label: "Suggestions" },
  ];

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Market Intelligence</h1>
          <p className={styles.subtitle}>Discover trends, find opportunities, validate ideas, and spy on competitors</p>
        </div>
      </header>

      {/* Messages */}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: "24px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>
          </svg>
          <span>{error}</span>
          <button onClick={() => setError("")} className={styles.closeBtn}>×</button>
        </div>
      )}

      {message && (
        <div className="alert alert-success" style={{ marginBottom: "24px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 6 9 17l-5-5"/>
          </svg>
          <span>{message}</span>
          <button onClick={() => setMessage("")} className={styles.closeBtn}>×</button>
        </div>
      )}

      {/* Tabs */}
      <div className={styles.tabs}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`${styles.tab} ${activeTab === tab.id ? styles.tabActive : ""}`}
          >
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className={styles.tabCount}>{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className={styles.content}>
        {/* Trending Tab */}
        {activeTab === "trending" && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>🔥 Trending Keywords</h2>
              <span className={styles.hint}>Growth vs last month</span>
            </div>
            {loading.trending ? (
              <div className={styles.loadingState}>
                <div className="spinner" style={{ width: "32px", height: "32px" }} />
                <p>Loading trending data...</p>
              </div>
            ) : trendingKeywords.length > 0 ? (
              <div className={styles.list}>
                {trendingKeywords.map((kw, idx) => {
                  const volumeColors = getVolumeBadge(kw.volume);
                  return (
                    <div key={kw.term} className={styles.listItem}>
                      <div className={styles.rank}>#{idx + 1}</div>
                      <div className={styles.itemContent}>
                        <div className={styles.itemTitle}>{kw.term}</div>
                        <div className={styles.itemMeta}>
                          <span 
                            className={styles.badge}
                            style={{ background: volumeColors.bg, color: volumeColors.text }}
                          >
                            {kw.volume}
                          </span>
                          <span style={{ color: "var(--text-tertiary)" }}>
                            Difficulty: {kw.difficulty}/100
                          </span>
                        </div>
                      </div>
                      <div className={styles.growth}>+{kw.growth}%</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptyState}>
                <p>No trending data available</p>
              </div>
            )}
          </div>
        )}

        {/* Opportunities Tab */}
        {activeTab === "opportunities" && (
          <div className={styles.grid2}>
            {loading.opportunities ? (
              <div className={`${styles.card} ${styles.loadingState}`}>
                <div className="spinner" style={{ width: "32px", height: "32px" }} />
                <p>Finding opportunities...</p>
              </div>
            ) : opportunities.length > 0 ? (
              opportunities.map((opp) => (
                <div key={opp.keyword} className={styles.opportunityCard}>
                  <div className={styles.opportunityHeader}>
                    <h3>{opp.keyword}</h3>
                    <span 
                      className={styles.badge}
                      style={{ 
                        background: opp.competition === "low" ? "var(--success-bg)" : "var(--warning-bg)",
                        color: opp.competition === "low" ? "var(--success-text)" : "var(--warning-text)"
                      }}
                    >
                      {opp.competition} competition
                    </span>
                  </div>
                  <p className={styles.rationale}>{opp.rationale}</p>
                  <div className={styles.opportunityMetrics}>
                    <div className={styles.metric}>
                      <span className={styles.metricLabel}>Opportunity Score</span>
                      <div className={styles.progressBar}>
                        <div 
                          className={styles.progressFill}
                          style={{ 
                            width: `${opp.opportunity_score}%`,
                            background: opp.opportunity_score > 70 ? "var(--success-text)" : 
                                       opp.opportunity_score > 40 ? "var(--warning-text)" : "var(--text-tertiary)"
                          }}
                        />
                      </div>
                      <span className={styles.metricValue}>{opp.opportunity_score}/100</span>
                    </div>
                    <div className={styles.growthBadge}>+{opp.growth}%</div>
                  </div>
                </div>
              ))
            ) : (
              <div className={`${styles.card} ${styles.emptyState}`}>
                <p>No opportunities found</p>
              </div>
            )}
          </div>
        )}

        {/* Recommendations Tab */}
        {activeTab === "recommendations" && (
          <div className={styles.listLayout}>
            {loading.recommendations ? (
              <div className={`${styles.card} ${styles.loadingState}`}>
                <div className="spinner" style={{ width: "32px", height: "32px" }} />
                <p>Loading recommendations...</p>
              </div>
            ) : recommendations.length > 0 ? (
              recommendations.map((rec, idx) => (
                <div key={idx} className={styles.recommendationCard}>
                  <div className={styles.recommendationHeader}>
                    <div>
                      <span className={styles.categoryTag}>{rec.category}</span>
                      <h3>{rec.opportunity}</h3>
                    </div>
                    <div className={styles.confidenceBadge}>{rec.confidence}% confidence</div>
                  </div>
                  <p className={styles.rationale}>{rec.rationale}</p>
                  <div className={styles.keywordsRow}>
                    {rec.hot_keywords.map((kw) => (
                      <span key={kw} className={styles.keywordTag}>{kw}</span>
                    ))}
                  </div>
                  <div className={styles.recommendationFooter}>
                    <div className={styles.footerMetric}>
                      <span className={styles.footerLabel}>Difficulty</span>
                      <span 
                        className={styles.footerValue}
                        style={{ color: getDifficultyColor(rec.difficulty) }}
                      >
                        {rec.difficulty}/100
                      </span>
                    </div>
                    <div className={styles.footerMetric}>
                      <span className={styles.footerLabel}>Market Size</span>
                      <span className={styles.footerValue}>{rec.market_size}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className={`${styles.card} ${styles.emptyState}`}>
                <p>No recommendations available</p>
              </div>
            )}
          </div>
        )}

        {/* Validate Idea Tab */}
        {activeTab === "validate" && (
          <div className={styles.toolLayout}>
            <div className={styles.searchCard}>
              <h2>Validate Your App Idea</h2>
              <p className={styles.toolHint}>Enter a keyword to analyze competition, difficulty, and opportunity</p>
              <div className={styles.searchRow}>
                <input
                  className="input"
                  placeholder="e.g., habit tracker, AI workout, budget planner..."
                  value={insightQuery}
                  onChange={(e) => setInsightQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadKeywordInsight()}
                />
                <button
                  onClick={loadKeywordInsight}
                  disabled={loading.validate || !insightQuery.trim()}
                  className="btn btn-primary"
                >
                  {loading.validate ? (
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

            {keywordInsight && (
              <div className={styles.insightCard}>
                <div className={styles.insightHeader}>
                  <div>
                    <h3>{keywordInsight.keyword}</h3>
                    <p className={styles.insightSubtitle}>
                      {keywordInsight.estimated_daily_searches.toLocaleString()} estimated daily searches
                    </p>
                  </div>
                  <span 
                    className={styles.recommendationBadge}
                    style={{
                      background: keywordInsight.market_gap_analysis.opportunity_exists 
                        ? "var(--success-bg)" : "var(--error-bg)",
                      color: keywordInsight.market_gap_analysis.opportunity_exists 
                        ? "var(--success-text)" : "var(--error-text)"
                    }}
                  >
                    {keywordInsight.recommendation}
                  </span>
                </div>

                <div className={styles.metricsGrid}>
                  <div className={styles.metricBox}>
                    <span className={styles.metricBoxLabel}>Difficulty</span>
                    <span 
                      className={styles.metricBoxValue}
                      style={{ color: getDifficultyColor(keywordInsight.difficulty_score) }}
                    >
                      {keywordInsight.competition_level}
                    </span>
                    <span className={styles.metricBoxHint}>{keywordInsight.difficulty_score}/100</span>
                  </div>
                  <div className={styles.metricBox}>
                    <span className={styles.metricBoxLabel}>Popularity</span>
                    <span className={styles.metricBoxValue}>{keywordInsight.popularity_score}/100</span>
                  </div>
                  <div className={styles.metricBox}>
                    <span className={styles.metricBoxLabel}>Chance to Rank</span>
                    {(() => {
                      const chance = getChanceBadge(keywordInsight.chance_to_rank);
                      return (
                        <span 
                          className={styles.badge}
                          style={{ background: chance.bg, color: chance.text }}
                        >
                          {chance.label}
                        </span>
                      );
                    })()}
                  </div>
                  <div className={styles.metricBox}>
                    <span className={styles.metricBoxLabel}>Competitors</span>
                    <span className={styles.metricBoxValue}>{keywordInsight.search_results}</span>
                  </div>
                </div>

                <div className={styles.suggestionBox}>
                  <span className={styles.suggestionLabel}>💡 Suggested Action</span>
                  <p className={styles.suggestionText}>{keywordInsight.suggested_action}</p>
                </div>

                {keywordInsight.top_performers.length > 0 && (
                  <div className={styles.performersSection}>
                    <span className={styles.sectionLabel}>🏆 Top Performers</span>
                    <div className={styles.performersList}>
                      {keywordInsight.top_performers.map((app, i) => (
                        <div key={i} className={styles.performerItem}>
                          <span className={styles.performerName}>{app.name}</span>
                          <span className={styles.performerMeta}>
                            ★ {app.rating} • {app.strength}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Spy Tab */}
        {activeTab === "spy" && (
          <div className={styles.toolLayout}>
            <div className={styles.searchCard}>
              <h2>Spy on Competitor</h2>
              <p className={styles.toolHint}>Extract keywords your competitors are ranking for</p>
              <div className={styles.searchRow}>
                <input
                  className="input"
                  placeholder="Enter competitor app name (e.g., Headspace, Calm, YNAB)..."
                  value={spyQuery}
                  onChange={(e) => setSpyQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && spyOnCompetitor()}
                />
                <button
                  onClick={spyOnCompetitor}
                  disabled={loading.spy || !spyQuery.trim()}
                  className="btn btn-secondary"
                >
                  {loading.spy ? (
                    <>
                      <div className="spinner" />
                      Spying...
                    </>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
                      </svg>
                      Spy
                    </>
                  )}
                </button>
              </div>
            </div>

            {spyResults && spyResults.target_app && (
              <div className={styles.spyResultCard}>
                <div className={styles.spyHeader}>
                  {spyResults.target_app.icon_url && (
                    <img src={spyResults.target_app.icon_url} alt="" className={styles.spyIcon} />
                  )}
                  <div>
                    <h3>{spyResults.target_app.name}</h3>
                    <p className={styles.spyMeta}>
                      {spyResults.target_app.developer} • ★ {spyResults.target_app.rating}
                    </p>
                  </div>
                </div>
                <p className={styles.spyExtractedCount}>
                  Extracted {spyResults.total_keywords} Keywords:
                </p>
                <div className={styles.keywordsCloud}>
                  {spyResults.extracted_keywords.map((kw, i) => (
                    <div key={i} className={styles.keywordChip}>
                      <span className={styles.keywordChipText}>{kw.keyword}</span>
                      <span 
                        className={styles.confidenceChip}
                        style={{
                          background: kw.confidence > 80 ? "var(--success-bg)" : 
                                     kw.confidence > 60 ? "var(--warning-bg)" : "var(--bg-tertiary)",
                          color: kw.confidence > 80 ? "var(--success-text)" : 
                                 kw.confidence > 60 ? "var(--warning-text)" : "var(--text-tertiary)"
                        }}
                      >
                        {kw.confidence}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Suggestions Tab */}
        {activeTab === "suggestions" && (
          <div className={styles.toolLayout}>
            <div className={styles.searchCard}>
              <h2>Keyword Suggestions</h2>
              <p className={styles.toolHint}>Get AI-powered keyword suggestions based on a seed term</p>
              <div className={styles.searchRow}>
                <input
                  className="input"
                  placeholder="Enter seed keyword (e.g., meditation, workout, budget)..."
                  value={suggestionSeed}
                  onChange={(e) => setSuggestionSeed(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && getSuggestions()}
                />
                <button
                  onClick={getSuggestions}
                  disabled={loading.suggestions || !suggestionSeed.trim()}
                  className="btn btn-secondary"
                >
                  {loading.suggestions ? (
                    <>
                      <div className="spinner" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 5v14M5 12h14"/>
                      </svg>
                      Get Suggestions
                    </>
                  )}
                </button>
              </div>
            </div>

            {suggestions.length > 0 && (
              <div className={styles.suggestionsList}>
                {suggestions.map((s, i) => (
                  <div key={i} className={styles.suggestionItem}>
                    <div className={styles.suggestionLeft}>
                      <span 
                        className={styles.typeBadge}
                        style={{
                          background: s.type === "exact" ? "var(--info-bg)" : 
                                     s.type === "modifier" ? "var(--warning-bg)" : "var(--bg-tertiary)",
                          color: s.type === "exact" ? "var(--info-text)" : 
                                 s.type === "modifier" ? "var(--warning-text)" : "var(--text-secondary)"
                        }}
                      >
                        {s.type}
                      </span>
                      <span className={styles.suggestionTerm}>{s.term}</span>
                    </div>
                    <div className={styles.suggestionRight}>
                      <span className={styles.competitionText}>Competition: {s.competition}</span>
                      <span className={styles.trafficText}>~{s.estimated_traffic.toLocaleString()} monthly</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
