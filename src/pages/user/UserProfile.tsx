import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Pencil, CheckCircle2, MapPin, Sparkles, Phone, Mail, Calendar } from "lucide-react";
import SecuritySettingsCard from "@/components/SecuritySettingsCard";
import AartiNotificationPrefsCard from "@/components/AartiNotificationPrefsCard";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";
import { PushNotificationPrefsCard } from "@/components/PushNotificationPrefsCard";
import { EmailNotificationPrefsCard } from "@/components/EmailNotificationPrefsCard";
import ProfileCompletionCard from "@/components/ProfileCompletionCard";
import { mergeProfileWithAuthDefaults, type DevoteeProfile } from "@/lib/devoteeProfile";

const GENDER_LABELS: Record<string, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};

const UserProfile = () => {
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
    void fetchProfile();
  }, [fetchProfile]);

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs">
        <div>
          <h2 className="font-heading text-2xl font-bold text-foreground">
            Profile & Devotee Preferences
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage your personal details, Gotra & address for bookings, notifications, and account security.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setEditOpen(true)}
          className="border-primary/30 text-primary hover:bg-primary/5"
        >
          <Pencil className="w-4 h-4 mr-2" />
          Edit Profile
        </Button>
      </div>

      {user && (
        <ProfileCompletionCard
          userId={user.id}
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
            <CardTitle className="font-heading text-lg">Devotee Profile Information</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)} className="text-primary">
              <Pencil className="w-3.5 h-3.5 mr-1.5" /> Update Details
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-gradient-saffron flex items-center justify-center text-primary-foreground text-3xl font-heading overflow-hidden ring-2 ring-gold/40 shrink-0">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Profile" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                profile?.full_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "D"
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-xl font-bold text-foreground">
                  {profile?.full_name || "Devotee"}
                </h3>
                {profile?.gotra && (
                  <Badge variant="outline" className="border-primary/30 text-primary text-xs">
                    <Sparkles className="w-3 h-3 mr-1" />
                    Gotra: {profile.gotra}
                  </Badge>
                )}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-border/60">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Full Name</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{profile?.full_name || "Not set"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Mobile / WhatsApp</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{profile?.phone || "Not set"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gender</p>
              <p className="text-sm font-medium text-foreground mt-0.5">
                {profile?.gender ? GENDER_LABELS[profile.gender] || profile.gender : "Not set"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Date of Birth</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                {profile?.date_of_birth ? formatDate(profile.date_of_birth) : "Not set"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gotra</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{profile?.gotra || "Not set"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Rashi</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{profile?.rashi || "Not set"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">City & State</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                {[profile?.city, profile?.state, profile?.pincode].filter(Boolean).join(", ") || "Not set"}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Address</p>
              <p className="text-sm font-medium text-foreground mt-0.5">{profile?.address || "Not set"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">WhatsApp Updates</p>
              <p className="text-sm font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                <CheckCircle2 className={`w-3.5 h-3.5 ${profile?.whatsapp_opt_in !== false ? "text-emerald-600" : "text-muted-foreground"}`} />
                {profile?.whatsapp_opt_in !== false ? "Subscribed" : "Off"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Member Since</p>
              <p className="text-sm font-medium text-foreground mt-0.5">
                {user?.created_at ? formatDate(user.created_at) : "N/A"}
              </p>
            </div>
          </div>

          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="w-4 h-4 mr-2" />
            Edit Full Profile
          </Button>
        </CardContent>
      </Card>

      {/* Aarti Notification Preferences */}
      <AartiNotificationPrefsCard />

      {/* Push Notifications */}
      <PushNotificationToggle />

      {/* Push Notification Preferences */}
      <PushNotificationPrefsCard />

      {/* Email Notification Preferences */}
      <EmailNotificationPrefsCard />

      {/* Security & Quick Login Settings */}
      {user?.email && <SecuritySettingsCard userEmail={user.email} />}

      {user && (
        <EditProfileDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          profile={profile}
          userId={user.id}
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

export default UserProfile;
