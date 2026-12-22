export interface SadhanaStats {
  streakDays: number;
  totalRituals: number;
  japaCount: number; // 0..108
  completedJapaMalas: number;
  totalJapaAllTime: number;
  selectedMantraId?: string;
  lastCompletedIstDate: string | null;
}

const SADHANA_KEY = "km_sadhana_streak_v1";

function getIstDateIso(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86400000);
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 3600000).toISOString().split("T")[0];
}

export function getSadhanaStats(): SadhanaStats {
  const fallback: SadhanaStats = {
    streakDays: 0,
    totalRituals: 0,
    japaCount: 0,
    completedJapaMalas: 0,
    totalJapaAllTime: 0,
    selectedMantraId: "om-namah-shivaya",
    lastCompletedIstDate: null,
  };
  if (typeof window === "undefined" || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(SADHANA_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SadhanaStats>;
    const todayIst = getIstDateIso(0);
    const yesterdayIst = getIstDateIso(-1);
    const last = parsed.lastCompletedIstDate || null;
    const isStreakAlive = last === todayIst || last === yesterdayIst;
    const malas = Math.max(0, Number(parsed.completedJapaMalas) || 0);
    const beads = Math.max(0, Math.min(108, Number(parsed.japaCount) || 0));

    return {
      streakDays: isStreakAlive ? Math.max(0, Number(parsed.streakDays) || 0) : 0,
      totalRituals: Math.max(0, Number(parsed.totalRituals) || 0),
      japaCount: beads,
      completedJapaMalas: malas,
      totalJapaAllTime: Math.max(malas * 108 + beads, Number(parsed.totalJapaAllTime) || 0),
      selectedMantraId: parsed.selectedMantraId || "om-namah-shivaya",
      lastCompletedIstDate: last,
    };
  } catch {
    return fallback;
  }
}

function saveSadhanaStats(stats: SadhanaStats): SadhanaStats {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(SADHANA_KEY, JSON.stringify(stats));
    } catch {
      // ignore storage quota errors
    }
  }
  return stats;
}

export function recordDailySadhanaCompletion(): SadhanaStats {
  const current = getSadhanaStats();
  const todayIst = getIstDateIso(0);
  const yesterdayIst = getIstDateIso(-1);

  let nextStreak = current.streakDays;
  if (current.lastCompletedIstDate !== todayIst) {
    nextStreak = current.lastCompletedIstDate === yesterdayIst ? current.streakDays + 1 : 1;
  } else if (nextStreak === 0) {
    nextStreak = 1;
  }

  return saveSadhanaStats({
    ...current,
    streakDays: nextStreak,
    totalRituals: current.totalRituals + 1,
    lastCompletedIstDate: todayIst,
  });
}

export function incrementJapaBead(): { stats: SadhanaStats; malaCompleted: boolean } {
  const current = getSadhanaStats();
  const rawNext = current.japaCount + 1;
  const nextLifetime = (current.totalJapaAllTime || 0) + 1;

  if (rawNext >= 108) {
    const completed = recordDailySadhanaCompletion();
    const updated = saveSadhanaStats({
      ...completed,
      japaCount: 0,
      completedJapaMalas: current.completedJapaMalas + 1,
      totalJapaAllTime: nextLifetime,
    });
    return { stats: updated, malaCompleted: true };
  }

  const updated = saveSadhanaStats({
    ...current,
    japaCount: rawNext,
    totalJapaAllTime: nextLifetime,
  });
  return { stats: updated, malaCompleted: false };
}

export function setPreferredJapaMantra(mantraId: string): SadhanaStats {
  const current = getSadhanaStats();
  return saveSadhanaStats({ ...current, selectedMantraId: mantraId });
}

export function resetJapaCount(): SadhanaStats {
  const current = getSadhanaStats();
  return saveSadhanaStats({ ...current, japaCount: 0 });
}
