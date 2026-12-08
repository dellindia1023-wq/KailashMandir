import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Pencil, Mail, Phone, MapPin, Sparkles, BookOpen, Calendar, CheckCircle2 } from "lucide-react";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";
import { PushNotificationPrefsCard } from "@/components/PushNotificationPrefsCard";
import { EmailNotificationPrefsCard } from "@/components/EmailNotificationPrefsCard";
import SecuritySettingsCard from "@/components/SecuritySettingsCard";
import ProfileCompletionCard from "@/components/ProfileCompletionCard";
import { mergeProfileWithAuthDefaults, type DevoteeProfile } from "@/lib/devoteeProfile";

const GENDER_LABELS: Record<string, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};

const PriestProfile = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<DevoteeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  const fetchProfile = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    setProfile(mergeProfileWithAuthDefaults(data as Partial<DevoteeProfile> | null, user));
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) void fetchProfile();
  }, [user, fetchProfile]);

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs">
        <div>
          <h2 className="font-heading text-2xl font-bold text-foreground">
            Acharya Profile &amp; Alert Preferences
          </h2>
          <p className="text-sm text-muted-foreground">
            Keep your phone number, Vedic specialization, availability &amp; push alerts active for instant Puja Assignments.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setEditOpen(true)}
          className="border-primary/30 text-primary hover:bg-primary/5"
        >
          <Pencil className="w-4 h-4 mr-2" />
          Edit Priest Profile
        </Button>
      </div>

      {user && (
        <ProfileCompletionCard
          userId={user.id}
          mode="priest"
          profile={profile}
          fallbackSocials={user.user_metadata?.official_socials_followed}
          onEditProfileClick={() => setEditOpen(true)}
          onUpdated={(nextSocials) =>
            setProfile((curr) =>
              curr ? { ...curr, official_socials_followed: nextSocials } : curr
            )
          }
        />
      )}

      <Card className="rounded-2xl border border-border/70 shadow-sm">
        <CardHeader className="pb-4 border-b border-border/60">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="font-heading text-lg">Acharya Details</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)} className="text-primary">
              <Pencil className="w-3.5 h-3.5 mr-1.5" /> Update Details
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-gradient-saffron flex items-center justify-center text-primary-foreground text-3xl font-heading overflow-hidden ring-2 ring-gold/40 shrink-0">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                profile?.full_name?.[0]?.toUpperCase() || "A"
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-xl font-bold text-foreground">
                  {profile?.full_name || "Acharya"}
                </h3>
                <Badge
                  variant="outline"
                  className={
                    profile?.is_available !== false
                      ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                      : "border-amber-500/40 text-amber-700 dark:text-amber-300"
                  }
                >
                  {profile?.is_available !== false ? "Available for Assignments" : "On Leave"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                {user?.email}
              </p>
              {profile?.phone && (
                <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" />
                  {profile.phone}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-border/60">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Specialization</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" />
                {profile?.specialization || "Not set"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Experience</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{profile?.experience_years || "Not set"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Languages</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{profile?.languages || "Not set"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gotra</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                {profile?.gotra || "Not set"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gender &amp; DOB</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                {profile?.gender ? GENDER_LABELS[profile.gender] || profile.gender : "—"}
                {profile?.date_of_birth ? ` · ${formatDate(profile.date_of_birth)}` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">City &amp; Address</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                {[profile?.city, profile?.state, profile?.pincode].filter(Boolean).join(", ") || "Not set"}
              </p>
            </div>
            {profile?.bio && (
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Acharya Bio</p>
                <p className="text-sm text-foreground mt-0.5">{profile.bio}</p>
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Phone / WhatsApp Alerts</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <CheckCircle2 className={`w-3.5 h-3.5 ${profile?.whatsapp_opt_in !== false ? "text-emerald-600" : "text-muted-foreground"}`} />
                {profile?.whatsapp_opt_in !== false ? "Enabled" : "Off"}
              </p>
            </div>
          </div>

          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="w-4 h-4 mr-2" />
            Edit Full Acharya Profile
          </Button>
        </CardContent>
      </Card>

      {/* Phone Push & Notification Controls */}
      <div className="space-y-4">
        <PushNotificationToggle />
        <PushNotificationPrefsCard />
        <EmailNotificationPrefsCard />
        {user?.email && <SecuritySettingsCard userEmail={user.email} />}
      </div>

      {user && (
        <EditProfileDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          profile={profile}
          userId={user.id}
          isPriest={true}
          onProfileUpdate={(updated) => {
            if (updated) {
              setProfile((prev) => ({ ...(prev || {}), ...updated }));
            }
            void fetchProfile();
          }}
        />
      )}
    </div>
  );
};

export default PriestProfile;
