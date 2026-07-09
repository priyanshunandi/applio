"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { checkHealth, isBackendOutdated, HealthInfo } from "@/lib/api";
import styles from "./Sidebar.module.css";

const navItems = [
  { 
    href: "/", 
    label: "Dashboard", 
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5"/>
        <rect x="14" y="3" width="7" height="7" rx="1.5"/>
        <rect x="14" y="14" width="7" height="7" rx="1.5"/>
        <rect x="3" y="14" width="7" height="7" rx="1.5"/>
      </svg>
    )
  },
  { 
    href: "/discovery", 
    label: "Market Intelligence", 
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <path d="M12 16v-4"/>
        <path d="M12 8h.01"/>
      </svg>
    )
  },
  { 
    href: "/keywords", 
    label: "Keyword Research", 
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8"/>
        <path d="m21 21-4.35-4.35"/>
      </svg>
    )
  },
  { 
    href: "/rank-tracking", 
    label: "Keyword Workspace", 
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18"/>
        <path d="m19 9-5 5-4-4-3 3"/>
      </svg>
    )
  },
  { 
    href: "/reviews", 
    label: "Review Insights", 
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
    )
  },
  { 
    href: "/competitors", 
    label: "Competitor Watch", 
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
        <circle cx="12" cy="12" r="3"/>
      </svg>
    )
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkStatus = async () => {
      const h = await checkHealth();
      setHealth(h);
      setIsLoading(false);
    };
    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, [pathname]);

  const getStatus = () => {
    if (isLoading) return { color: "var(--text-tertiary)", label: "Checking...", pulse: true };
    if (!health) return { color: "var(--error-text)", label: "Offline", pulse: false };
    if (isBackendOutdated(health)) return { color: "var(--warning-text)", label: "Update needed", pulse: false };
    return { color: "var(--success-text)", label: "Connected", pulse: false };
  };

  const status = getStatus();

  return (
    <aside className={styles.sidebar}>
      {/* Logo */}
      <div className={styles.header}>
        <div className={styles.logo}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="2" width="20" height="20" rx="6" fill="#171717"/>
            <path d="M7 12l3 3 7-7" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div className={styles.brand}>
          <h1>SimpleASO</h1>
          <p>App Intelligence</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className={styles.nav}>
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.link} ${isActive ? styles.active : ""}`}
            >
              <span className={styles.icon}>{item.icon}</span>
              <span className={styles.label}>{item.label}</span>
              {isActive && <span className={styles.indicator} />}
            </Link>
          );
        })}
      </nav>

      {/* Status Footer */}
      <div className={styles.footer}>
        <div className={`${styles.status} ${status.pulse ? styles.pulse : ""}`}>
          <span className={styles.statusDot} style={{ background: status.color }} />
          <span className={styles.statusLabel}>{status.label}</span>
        </div>
      </div>
    </aside>
  );
}
