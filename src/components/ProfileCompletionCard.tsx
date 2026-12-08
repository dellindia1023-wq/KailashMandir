import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { SOCIAL_LINKS } from "@/constants/seo";
import {
  CheckCircle2,
  ExternalLink,
  Facebook,
  Instagram,
  Loader2,
  ShieldCheck,
  Twitter,
  UserCheck,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import {
  getSocialFollowCount,
  saveUserFollowedSocials,
  type OfficialSocialFollowState,
} from "@/lib/socialFeed";

interface ProfileCompletionCardProps {
  userId: string;
  mode?: "devotee" | "priest";
  profile: {
    full_name?: string | null;
    phone?: string | null;
    avatar_url?: string | null;
    gotra?: string | null;
    city?: string | null;
    address?: string | null;
    date_of_birth?: string | null;
    specialization?: string | null;
    languages?: string | null;
    official_socials_followed?: OfficialSocialFollowState | null;
  } | null;
  fallbackSocials?: OfficialSocialFollowState | null;
  onEditProfileClick?: () => void;
  onUpdated?: (nextSocials: OfficialSocialFollowState) => void;
}

const CHANNELS: Array<{
  key: keyof OfficialSocialFollowState;
  label: string;
  actionLabel: string;
  href: string;
  icon: typeof Facebook;
}> = [
  {
    key: "facebook",
    label: "Facebook",
    actionLabel: "Follow Page",
    href: SOCIAL_LINKS.facebook,
    icon: Facebook,
  },
  {
    key: "instagram",
    label: "Instagram",
    actionLabel: "Follow @kailashmahadev.in",
    href: SOCIAL_LINKS.instagram,
    icon: Instagram,
  },
  {
    key: "youtube",
    label: "YouTube",
    actionLabel: "Subscribe Channel",
    href: SOCIAL_LINKS.youtube,
    icon: Youtube,
  },
  {
    key: "x",
    label: "X (Twitter)",
    actionLabel: "Follow @agra_mahadev",
    href: SOCIAL_LINKS.twitter,
    icon: Twitter,
  },
];

export default function ProfileCompletionCard({
  userId,
  mode = "devotee",
  profile,
  fallbackSocials,
  onEditProfileClick,
  onUpdated,
}: ProfileCompletionCardProps) {
  const initialSocials: OfficialSocialFollowState =
    profile?.official_socials_followed && Object.keys(profile.official_socials_followed).length > 0
      ? profile.official_socials_followed
      : fallbackSocials || {};

  const [socials, setSocials] = useState<OfficialSocialFollowState>(initialSocials);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    const nextSocials: OfficialSocialFollowState =
      profile?.official_socials_followed && Object.keys(profile.official_socials_followed).length > 0
        ? profile.official_socials_followed
        : fallbackSocials || {};
    setSocials(nextSocials);
  }, [profile?.official_socials_followed, fallbackSocials]);

  const hasName = Boolean(profile?.full_name?.trim());
  const hasPhone = Boolean(profile?.phone?.trim());
  const hasPhoto = Boolean(profile?.avatar_url?.trim());
  const hasSpecialization = Boolean(profile?.specialization?.trim());
  const socialCount = getSocialFollowCount(socials);

  const isPriestMode = mode === "priest";
  const totalSteps = isPriestMode ? 8 : 7; // devotee: 3 details + 4 socials; priest: 4 details + 4 socials
  const completedSteps =
    Number(hasName) +
    Number(hasPhone) +
    Number(hasPhoto) +
    (isPriestMode ? Number(hasSpecialization) : 0) +
    socialCount;
  const percent = Math.round((completedSteps / totalSteps) * 100);
  const isComplete = completedSteps === totalSteps;

  const missingItems = [
    !hasName && "Full Name",
    !hasPhone && "Mobile / WhatsApp Number (for Alerts)",
    !hasPhoto && "Profile Photo",
    isPriestMode && !hasSpecialization && "Vedic Specialization",
    socialCount < 4 && `Follow / Subscribe all 4 official temple channels (${socialCount}/4 done)`,
  ].filter(Boolean) as string[];

  const handleFollowChannel = async (
    key: keyof OfficialSocialFollowState,
    href: string,
    label: string
  ) => {
    window.open(href, "_blank", "noopener,noreferrer");
    const nextState: OfficialSocialFollowState = { ...socials, [key]: true };
    setSavingKey(key);
    try {
      await saveUserFollowedSocials(userId, nextState);
      setSocials(nextState);
      onUpdated?.(nextState);
      toast.success(`Verified ${label} follow/subscription!`);
    } catch (err: any) {
      toast.error(err?.message || `Could not save ${label} follow status`);
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <Card
      className={`rounded-2xl border-2 transition-all ${
        isComplete
          ? "border-emerald-500/30 bg-emerald-500/5"
          : "border-primary/40 bg-gradient-to-br from-primary/10 via-amber-50/40 to-background dark:via-primary/5 shadow-md"
      }`}
    >
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                isComplete
                  ? "bg-emerald-500/15 text-emerald-600"
                  : "bg-gradient-saffron text-primary-foreground"
              }`}
            >
              {isComplete ? <UserCheck className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div>
              <CardTitle className="font-heading text-lg">
                {isComplete
                  ? isPriestMode
                    ? "Acharya Profile & Social Verification Complete"
                    : "Devotee Profile & Social Verification Complete"
                  : isPriestMode
                    ? "Complete Your Priest Profile & Official Channels"
                    : "Complete Your Devotee Profile & Follow Official Channels"}
              </CardTitle>
              <CardDescription className="text-xs">
                {isComplete
                  ? "All profile fields and official temple social channels are verified."
                  : isPriestMode
                    ? "Keep your phone number, Vedic specialization & photo updated to receive Puja Assignment notifications."
                    : "Profile details and following/subscribing to all official Kailash Mahadev social pages are required to complete your profile."}
              </CardDescription>
            </div>
          </div>

          <Badge variant={isComplete ? "default" : "destructive"} className="text-xs">
            {percent}% Complete
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <Progress value={percent} className="h-2.5" />

        {!isComplete && missingItems.length > 0 && (
          <div className="rounded-xl border border-amber-500/30 bg-background/80 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">
              <strong className="text-foreground">Recommended Pending:</strong>{" "}
              {missingItems.join(" · ")}
            </div>
            {onEditProfileClick && (
              <Button size="sm" onClick={onEditProfileClick} className="bg-gradient-saffron text-primary-foreground">
                {!hasName || !hasPhone || !hasPhoto ? "Complete Profile Now" : "Update Profile Details"}
              </Button>
            )}
          </div>
        )}

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
            Official Kailash Mahadev Social Channels ({socialCount}/4 Followed &amp; Subscribed)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {CHANNELS.map((ch) => {
              const Icon = ch.icon;
              const followed = Boolean(socials[ch.key]);
              const isSaving = savingKey === ch.key;

              return (
                <button
                  key={ch.key}
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleFollowChannel(ch.key, ch.href, ch.label)}
                  className={`rounded-xl border p-3 text-left transition-all flex items-center justify-between gap-2 ${
                    followed
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                      : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold truncate">{ch.label}</span>
                      <span className="block text-[10px] opacity-80 truncate">
                        {followed ? "Followed ✓" : ch.actionLabel}
                      </span>
                    </div>
                  </div>
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  ) : followed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5 opacity-60 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
