import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import styles from "./layout.module.css";

export const metadata: Metadata = {
  title: "SimpleASO — App Store Intelligence",
  description: "Keyword research, rank tracking, review insights, and competitor watch",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className={styles.appLayout}>
          <Sidebar />
          <main className={styles.mainContent}>{children}</main>
        </div>
      </body>
    </html>
  );
}
