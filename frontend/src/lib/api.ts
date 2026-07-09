export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export type HealthInfo = {
  status: string;
  api_version?: number;
  features?: { workspace?: boolean; discovery?: boolean; keyword_preview?: boolean };
  apps?: number;
};

export async function apiFetch<T>(
  path: string,
  options?: RequestInit & { timeout?: number }
): Promise<T> {
  const timeout = options?.timeout ?? 20000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const detail = err.detail;
      let message = typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(", ")
          : `Request failed (${res.status})`;
      if (res.status === 404 && path.includes("/keywords/workspace")) {
        message = "Keyword Workspace API not found. Close old backend terminals and run start-backend.bat (or python run.py in the backend folder).";
      }
      if (res.status === 404 && path.includes("/keywords/preview")) {
        message = "Keyword preview API not found. Restart the backend with start-backend.bat.";
      }
      throw new Error(message || `Request failed (${res.status})`);
    }
    return res.json();
  } catch (e: unknown) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new Error("Request timed out. Is the backend running on port 8000?");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth(): Promise<HealthInfo | null> {
  try {
    return await apiFetch<HealthInfo>("/health", { timeout: 5000 });
  } catch {
    return null;
  }
}

export function isBackendOutdated(health: HealthInfo | null): boolean {
  if (!health) return false;
  return !health.features?.workspace || (health.api_version ?? 0) < 2;
}
