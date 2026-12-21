const STORAGE_KEY = "km_missing_supabase_endpoints_v1";
const MISSING_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const memoryMissing = new Map<string, number>();

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function loadPersistedMap(): Record<string, number> {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function isOptionalEndpointMissing(endpointKey: string): boolean {
  const now = Date.now();
  const memTs = memoryMissing.get(endpointKey);
  if (typeof memTs === "number") {
    if (now - memTs < MISSING_TTL_MS) return true;
    memoryMissing.delete(endpointKey);
  }
  const persisted = loadPersistedMap();
  const ts = persisted[endpointKey];
  if (typeof ts === "number" && now - ts < MISSING_TTL_MS) {
    memoryMissing.set(endpointKey, ts);
    return true;
  }
  return false;
}

export function isNotFoundOrMissingError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; status?: number; message?: string; details?: string };
  const code = String(err.code || "");
  const msg = String(err.message || "").toLowerCase();
  return (
    err.status === 404 ||
    code === "42P01" ||
    code === "PGRST205" ||
    code === "PGRST202" ||
    code === "PGRST204" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("could not find the function") ||
    msg.includes("not found")
  );
}

export function markOptionalEndpointMissingIf404(endpointKey: string, error: unknown): boolean {
  if (!isNotFoundOrMissingError(error)) return false;
  const now = Date.now();
  memoryMissing.set(endpointKey, now);
  if (isBrowser()) {
    try {
      const current = loadPersistedMap();
      current[endpointKey] = now;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // ignore storage quota errors
    }
  }
  return true;
}

export function clearOptionalEndpointMissing(endpointKey: string): void {
  memoryMissing.delete(endpointKey);
  if (isBrowser()) {
    try {
      const current = loadPersistedMap();
      delete current[endpointKey];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // ignore
    }
  }
}

export function isLocalViteOrigin(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname || "";
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}
