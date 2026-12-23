import { useCallback, useEffect, useMemo, useState } from "react";
import { Award, Crown, Globe2, MapPin, Share2, Sparkles, Trophy, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  detectSilentGeoLocation,
  fetchSadhanaLeaderboard,
  filterEntriesByScope,
  getOrCreateSadhanaGuestId,
  getSavedLeaderboardProfile,
  saveLocalLeaderboardProfile,
  syncLeaderboardScore,
  type LeaderboardEntry,
  type LeaderboardProfile,
  type LeaderboardScope,
  type SadhanaGeoLocation,
} from "@/lib/sadhanaLeaderboard";
import { shareContentOrCard } from "@/lib/shareUtils";
import { useAuth } from "@/contexts/AuthContext";
import type { SadhanaStats } from "@/lib/sadhanaStreak";

interface SadhanaLeaderboardProps {
  stats: SadhanaStats;
  externalJoinPrompt?: boolean;
  onDismissJoinPrompt?: () => void;
}

const SCOPE_TABS: Array<{ id: LeaderboardScope; label: string }> = [
  { id: "agra", label: "Agra (आगरा)" },
  { id: "up", label: "Uttar Pradesh (उ.प्र.)" },
  { id: "india", label: "India (भारत)" },
  { id: "world", label: "Worldwide (विश्व)" },
];

export const SadhanaLeaderboard = ({
  stats,
  externalJoinPrompt = false,
  onDismissJoinPrompt,
}: SadhanaLeaderboardProps) => {
  const { user } = useAuth();
  const [scope, setScope] = useState<LeaderboardScope>("agra");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [geo, setGeo] = useState<SadhanaGeoLocation>({
    city: "Agra",
    state: "Uttar Pradesh",
    country: "India",
  });
  const [profile, setProfile] = useState<LeaderboardProfile | null>(() =>
    getSavedLeaderboardProfile()
  );
  const [joinOpen, setJoinOpen] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [cityInput, setCityInput] = useState("Agra");
  const [saving, setSaving] = useState(false);

  const guestId = useMemo(() => getOrCreateSadhanaGuestId(), []);

  useEffect(() => {
    let active = true;
    void Promise.all([detectSilentGeoLocation(), fetchSadhanaLeaderboard()]).then(
      ([detectedGeo, rows]) => {
        if (!active) return;
        setGeo(detectedGeo);
        if (!getSavedLeaderboardProfile()) {
          setCityInput(detectedGeo.city);
        } else {
          setCityInput(getSavedLeaderboardProfile()?.city || detectedGeo.city);
        }
        setEntries(rows);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (externalJoinPrompt && !profile) {
      setJoinOpen(true);
    }
  }, [externalJoinPrompt, profile]);

  const handleSaveProfile = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const cleanName = nameInput.trim();
      if (!cleanName) return;
      const cleanCity = cityInput.trim() || geo.city || "Agra";
      const nextProfile: LeaderboardProfile = {
        guestId,
        name: cleanName,
        city: cleanCity,
        state: geo.state,
        country: geo.country,
      };
      setSaving(true);
      try {
        saveLocalLeaderboardProfile(nextProfile);
        setProfile(nextProfile);
        const updated = await syncLeaderboardScore({
          guestId,
          userId: user?.id || null,
          name: cleanName,
          city: cleanCity,
          state: geo.state,
          country: geo.country,
          malasCompleted: stats.completedJapaMalas,
          totalChants: stats.totalJapaAllTime || 0,
          streakDays: stats.streakDays,
        });
        setEntries(updated);
        setJoinOpen(false);
        onDismissJoinPrompt?.();
      } finally {
        setSaving(false);
      }
    },
    [cityInput, geo.country, geo.state, geo.city, guestId, nameInput, onDismissJoinPrompt, stats.completedJapaMalas, stats.streakDays, stats.totalJapaAllTime, user?.id]
  );

  // Merge local guest's live score into the sorted list immediately
  const combinedEntries = useMemo(() => {
    const activeGeo = profile
      ? { city: profile.city, state: profile.state, country: profile.country }
      : geo;
    const base = filterEntriesByScope(entries, scope, activeGeo);
    const liveChants = Math.max(stats.totalJapaAllTime || 0, stats.completedJapaMalas * 108 + stats.japaCount);
    const hasSelf = base.some((r) => r.guest_id === guestId);
    const selfRow: LeaderboardEntry = {
      id: guestId,
      guest_id: guestId,
      name: profile?.name || "Aap (Guest Sadhak)",
      city: profile?.city || geo.city,
      state: profile?.state || geo.state,
      country: profile?.country || geo.country,
      malas_completed: stats.completedJapaMalas,
      total_chants: liveChants,
      streak_days: stats.streakDays,
      last_chant_at: new Date().toISOString(),
    };
    const merged = hasSelf
      ? base.map((r) => (r.guest_id === guestId ? { ...r, ...selfRow, total_chants: Math.max(r.total_chants, liveChants) } : r))
      : [...base, selfRow];
    return merged.sort((a, b) => b.total_chants - a.total_chants || b.malas_completed - a.malas_completed);
  }, [entries, geo, guestId, profile, scope, stats.completedJapaMalas, stats.japaCount, stats.streakDays, stats.totalJapaAllTime]);

  const userRankIndex = combinedEntries.findIndex((e) => e.guest_id === guestId);
  const userRank = userRankIndex >= 0 ? userRankIndex + 1 : combinedEntries.length;
  const userSelfEntry = combinedEntries[userRankIndex >= 0 ? userRankIndex : combinedEntries.length - 1];

  const handleShareRank = async () => {
    const label = `${profile?.name || "Shiva Bhakt"} (${profile?.city || geo.city})`;
    await shareContentOrCard({
      title: "Kailash Mahadev Sadhana Mandal Rank",
      text: `🔱 ${label} — Rank #${userRank} in Sadhana Mandal with ${stats.completedJapaMalas} माला (${stats.totalJapaAllTime || 0} जाप)! Join Baba Kailash Mahadev Japa:`,
      url: "https://kailashmahadev.in/online-puja",
    });
  };

  return (
    <div className="w-full rounded-3xl border border-amber-400/30 bg-gradient-to-b from-[#2b0910]/95 via-[#1c060a]/95 to-[#120306] text-white shadow-2xl overflow-hidden flex flex-col">
      {/* Leaderboard Header */}
      <div className="px-4 py-3.5 border-b border-amber-400/20 flex flex-wrap items-center justify-between gap-2 bg-black/35">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-300 to-orange-600 flex items-center justify-center text-slate-950 shadow">
            <Trophy className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-amber-300 font-semibold">
              साधना मंडल · Top Sadhaks
            </p>
            <h3 className="font-heading text-sm sm:text-base font-bold">
              Shri Kailash Mahadev Naam-Japa Leaderboard
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!profile ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setJoinOpen(true)}
              className="h-8 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-xs px-3"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1" /> Join Sadhana Mandal
            </Button>
          ) : (
            <Badge
              onClick={() => {
                setNameInput(profile.name);
                setCityInput(profile.city);
                setJoinOpen(true);
              }}
              className="cursor-pointer rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-3 py-1 text-[11px]"
            >
              <UserCheck className="h-3 w-3 mr-1" /> {profile.name} ({profile.city})
            </Badge>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleShareRank()}
            className="h-8 rounded-full border-amber-300/40 bg-white/5 hover:bg-white/15 text-amber-100 text-xs"
          >
            <Share2 className="h-3.5 w-3.5 mr-1" /> Share
          </Button>
        </div>
      </div>

      {/* 4 Geographic Scope Pill Tabs */}
      <div className="px-3 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
        {SCOPE_TABS.map((tab) => {
          const active = scope === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 border-amber-200 shadow"
                  : "bg-white/5 hover:bg-white/15 text-amber-100/85 border-white/10"
              }`}
            >
              {tab.id === "world" && <Globe2 className="h-3 w-3 inline mr-1" />}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Zero-Friction Shubh Naam Modal/Card Prompt */}
      {joinOpen && (
        <form
          onSubmit={handleSaveProfile}
          className="mx-3 my-2 rounded-2xl border border-amber-300/55 bg-amber-950/80 p-3.5 space-y-2.5 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
              <Users className="h-4 w-4 text-amber-300" />
              Join Sadhana Mandal Leaderboard
            </p>
            <button
              type="button"
              onClick={() => {
                setJoinOpen(false);
                onDismissJoinPrompt?.();
              }}
              className="text-[11px] text-white/70 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Input
              required
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Aapka Shubh Naam (e.g. Rajesh Ji)"
              className="h-9 bg-black/50 border-amber-400/40 text-white placeholder:text-white/50 text-xs"
            />
            <Input
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="City (auto-detected)"
              className="h-9 bg-black/50 border-amber-400/40 text-white placeholder:text-white/50 text-xs"
            />
          </div>
          <Button
            type="submit"
            disabled={saving || !nameInput.trim()}
            className="w-full h-9 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-bold text-xs"
          >
            {saving ? "Syncing Rank..." : "Save Shubh Naam & Show My Rank"}
          </Button>
        </form>
      )}

      {/* Top Sadhaks List */}
      <div className="px-3 py-2 space-y-2 max-h-64 overflow-y-auto">
        {combinedEntries.slice(0, 15).map((entry, idx) => {
          const rank = idx + 1;
          const isSelf = entry.guest_id === guestId;
          const badgeStyle =
            rank === 1
              ? "bg-gradient-to-br from-yellow-300 to-amber-500 text-slate-950 ring-2 ring-yellow-200"
              : rank === 2
              ? "bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950 ring-2 ring-white/70"
              : rank === 3
              ? "bg-gradient-to-br from-amber-600 to-orange-800 text-amber-100 ring-2 ring-amber-400/60"
              : "bg-white/10 text-amber-100";

          return (
            <div
              key={entry.guest_id}
              className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 border transition-colors ${
                isSelf
                  ? "bg-amber-500/20 border-amber-300/60"
                  : "bg-black/30 border-white/10"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${badgeStyle}`}>
                  {rank <= 3 ? <Crown className="h-3.5 w-3.5" /> : rank}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate flex items-center gap-1">
                    {rank <= 3 && <span>🔱</span>}
                    {entry.name}
                    {isSelf && <span className="text-[10px] text-amber-300">(You)</span>}
                  </p>
                  <p className="text-[10.5px] text-amber-200/75 flex items-center gap-1 truncate">
                    <MapPin className="h-2.5 w-2.5 shrink-0" />
                    {entry.city}, {entry.state}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-xs font-bold text-amber-300">
                  {entry.malas_completed} माला
                </p>
                <p className="text-[10.5px] text-white/80 tabular-nums">
                  {entry.total_chants.toLocaleString("en-IN")} जाप
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pinned Current User Rank Footer Bar */}
      <div className="mt-1 px-4 py-2.5 bg-gradient-to-r from-amber-500/25 via-orange-600/25 to-rose-700/25 border-t border-amber-400/40 flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-amber-100 flex items-center gap-1.5">
          <Award className="h-4 w-4 text-amber-300 shrink-0" />
          आपका स्थान: <strong className="text-white">#{userRank}</strong> ({userSelfEntry?.city || geo.city}) •{" "}
          <strong className="text-amber-300">{(userSelfEntry?.total_chants || 0).toLocaleString("en-IN")} जाप</strong>
        </span>
        {!profile && (
          <button
            type="button"
            onClick={() => setJoinOpen(true)}
            className="text-[11px] font-bold text-amber-200 underline underline-offset-2 shrink-0"
          >
            Add Name
          </button>
        )}
      </div>
    </div>
  );
};

export default SadhanaLeaderboard;
