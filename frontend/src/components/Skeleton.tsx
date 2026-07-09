"use client";

import styles from "./Skeleton.module.css";

interface SkeletonProps {
  variant?: "text" | "circular" | "rectangular" | "rounded";
  width?: string | number;
  height?: string | number;
  className?: string;
  animation?: "pulse" | "wave" | "none";
}

export function Skeleton({
  variant = "text",
  width,
  height,
  className = "",
  animation = "pulse",
}: SkeletonProps) {
  const style: React.CSSProperties = {
    width: typeof width === "number" ? `${width}px` : width,
    height: typeof height === "number" ? `${height}px` : height,
  };

  return (
    <div
      className={`${styles.skeleton} ${styles[variant]} ${styles[animation]} ${className}`}
      style={style}
    />
  );
}

// Table skeleton row
export function TableSkeletonRow({ columns = 8 }: { columns?: number }) {
  return (
    <tr className={styles.tableRow}>
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} className={styles.tableCell}>
          <Skeleton
            variant={i === 0 ? "text" : i === columns - 1 ? "circular" : "rounded"}
            width={i === 0 ? "120px" : i === 6 ? "180px" : i === columns - 1 ? "32px" : "80px"}
            height={i === columns - 1 ? "32px" : "20px"}
          />
        </td>
      ))}
    </tr>
  );
}

// Card skeleton
export function CardSkeleton() {
  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <Skeleton variant="circular" width={48} height={48} />
        <div className={styles.cardHeaderText}>
          <Skeleton variant="text" width="140px" height="20px" />
          <Skeleton variant="text" width="100px" height="16px" />
        </div>
      </div>
      <div className={styles.cardBody}>
        <Skeleton variant="rounded" width="100%" height="80px" />
        <div className={styles.cardStats}>
          <Skeleton variant="text" width="60px" height="24px" />
          <Skeleton variant="text" width="60px" height="24px" />
        </div>
      </div>
    </div>
  );
}

// Stats card skeleton
export function StatsCardSkeleton() {
  return (
    <div className={styles.statsCard}>
      <Skeleton variant="text" width="80px" height="14px" className={styles.statsLabel} />
      <Skeleton variant="text" width="60px" height="32px" className={styles.statsValue} />
      <Skeleton variant="rounded" width="100%" height="4px" className={styles.statsBar} />
    </div>
  );
}

// List item skeleton
export function ListItemSkeleton() {
  return (
    <div className={styles.listItem}>
      <Skeleton variant="circular" width={40} height={40} />
      <div className={styles.listItemContent}>
        <Skeleton variant="text" width="200px" height="18px" />
        <Skeleton variant="text" width="140px" height="14px" />
      </div>
      <Skeleton variant="rounded" width="60px" height="24px" />
    </div>
  );
}
