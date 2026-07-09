"use client";

import styles from "./KeywordWorkspaceTable.module.css";
import { TableSkeletonRow } from "./Skeleton";

export type RankingApp = {
  rank: number;
  app_id: string;
  name: string;
  icon_url: string;
  developer?: string;
};

export type KeywordRow = {
  id?: number;
  term: string;
  country?: string;
  notes?: string;
  last_refreshed_at?: string | null;
  popularity: number;
  difficulty: number;
  difficulty_label?: string;
  position?: number | null;
  chance_to_rank?: string;
  competition_strength?: string;
  total_results?: number;
  rankings: RankingApp[];
};

function getScoreColor(score: number, invert = false) {
  const s = invert ? 100 - score : score;
  if (s >= 65) return "var(--success-text)";
  if (s >= 40) return "var(--warning-text)";
  return "var(--text-tertiary)";
}

function ScoreBar({ value, invert = false }: { value: number; invert?: boolean }) {
  const color = getScoreColor(value, invert);
  return (
    <div className={styles.scoreBar}>
      <span className={styles.scoreValue} style={{ color }}>{Math.round(value)}</span>
      <div className={styles.scoreTrack}>
        <div 
          className={styles.scoreFill}
          style={{ 
            width: `${Math.min(100, value)}%`, 
            background: color 
          }} 
        />
      </div>
    </div>
  );
}

function getPositionBadge(position: number | null | undefined) {
  if (!position) return { text: "—", className: styles.positionNone };
  if (position <= 3) return { text: `#${position}`, className: styles.positionTop };
  if (position <= 10) return { text: `#${position}`, className: styles.positionGood };
  if (position <= 20) return { text: `#${position}`, className: styles.positionOk };
  return { text: `#${position}`, className: styles.positionPoor };
}

function getChanceBadge(chance: string | undefined) {
  switch (chance) {
    case "high": return { text: "High", className: styles.chanceHigh };
    case "medium": return { text: "Medium", className: styles.chanceMedium };
    case "low": return { text: "Low", className: styles.chanceLow };
    default: return { text: "—", className: styles.chanceNone };
  }
}

function timeAgo(iso: string | null | undefined) {
  if (!iso) return "Never";
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "Just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function KeywordWorkspaceTable({
  rows,
  loading = false,
  loadingRows = 5,
  editableNotes = false,
  onNotesChange,
  onRemove,
  onSelect,
  onAppClick,
  selectedId,
  showActions = true,
  currentKeyword,
  currentCountry = "US",
}: {
  rows: KeywordRow[];
  loading?: boolean;
  loadingRows?: number;
  editableNotes?: boolean;
  onNotesChange?: (id: number, notes: string) => void;
  onRemove?: (id: number) => void;
  onSelect?: (id: number) => void;
  onAppClick?: (app: RankingApp, keyword: string, country: string) => void;
  selectedId?: number | null;
  showActions?: boolean;
  currentKeyword?: string;
  currentCountry?: string;
}) {
  if (loading) {
    return (
      <div className={styles.wrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.colKeyword}>Keyword</th>
              <th className={styles.colNotes}>Notes</th>
              <th className={styles.colTime}>Updated</th>
              <th className={styles.colScore}>Popularity</th>
              <th className={styles.colScore}>Difficulty</th>
              <th className={styles.colPosition}>Position</th>
              <th className={styles.colRankings}>Top Rankings</th>
              <th className={styles.colChance}>Chance</th>
              {showActions && <th className={styles.colActions} />}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: loadingRows }).map((_, i) => (
              <TableSkeletonRow key={i} columns={showActions ? 9 : 8} />
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className={styles.empty}>
        <div className={styles.emptyIcon}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
          </svg>
        </div>
        <p>No keywords yet</p>
        <span>Add your first keyword to see rankings and metrics</span>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.colKeyword}>Keyword</th>
            <th className={styles.colNotes}>Notes</th>
            <th className={styles.colTime}>Updated</th>
            <th className={styles.colScore}>Popularity</th>
            <th className={styles.colScore}>Difficulty</th>
            <th className={styles.colPosition}>Position</th>
            <th className={styles.colRankings}>Top Rankings</th>
            <th className={styles.colChance}>Chance</th>
            {showActions && <th className={styles.colActions} />}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isSelected = selectedId != null && row.id === selectedId;
            const positionBadge = getPositionBadge(row.position);
            const chanceBadge = getChanceBadge(row.chance_to_rank);

            return (
              <tr
                key={row.id ?? row.term}
                className={`${isSelected ? styles.selected : ""} ${onSelect ? styles.selectable : ""}`}
                onClick={() => row.id && onSelect?.(row.id)}
              >
                <td className={styles.cellKeyword}>
                  <span className={styles.keywordText}>{row.term}</span>
                </td>

                <td className={styles.cellNotes} onClick={(e) => e.stopPropagation()}>
                  {editableNotes && row.id ? (
                    <input
                      defaultValue={row.notes || ""}
                      placeholder="Add note..."
                      onBlur={(e) => onNotesChange?.(row.id!, e.target.value)}
                      className={styles.notesInput}
                    />
                  ) : (
                    <span className={styles.notesText}>{row.notes || "—"}</span>
                  )}
                </td>

                <td className={styles.cellTime}>
                  <span className={styles.timeText}>{timeAgo(row.last_refreshed_at)}</span>
                </td>

                <td className={styles.cellScore}>
                  <ScoreBar value={row.popularity} />
                </td>

                <td className={styles.cellScore}>
                  <ScoreBar value={row.difficulty} invert />
                </td>

                <td className={styles.cellPosition}>
                  <span className={`${styles.positionBadge} ${positionBadge.className}`}>
                    {positionBadge.text}
                  </span>
                </td>

                <td className={styles.cellRankings}>
                  <div className={styles.rankingsRow}>
                    {row.rankings?.slice(0, 5).map((app, idx) => (
                      <div 
                        key={app.app_id} 
                        className={`${styles.rankApp} ${onAppClick ? styles.clickable : ""}`}
                        title={`#${app.rank} ${app.name}${onAppClick ? " - Click for details" : ""}`}
                        style={{ zIndex: 5 - idx }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onAppClick) {
                            onAppClick(app, currentKeyword || row.term, currentCountry);
                          }
                        }}
                      >
                        {app.icon_url ? (
                          <img src={app.icon_url} alt="" />
                        ) : (
                          <div className={styles.rankAppPlaceholder} />
                        )}
                        <span className={styles.rankNumber}>{app.rank}</span>
                      </div>
                    ))}
                  </div>
                </td>

                <td className={styles.cellChance}>
                  <span className={`${styles.chanceBadge} ${chanceBadge.className}`}>
                    {chanceBadge.text}
                  </span>
                </td>

                {showActions && row.id && (
                  <td className={styles.cellActions} onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onRemove?.(row.id!)}
                      className={styles.removeBtn}
                      title="Remove keyword"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
                      </svg>
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
