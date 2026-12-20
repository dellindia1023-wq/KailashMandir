import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Camera, Loader2, User as UserIcon, Trash2, ShieldCheck, Sparkles, MapPin, BookOpen } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  COMMON_GOTRAS,
  GENDER_OPTIONS,
  INDIAN_STATES,
  PRIEST_SPECIALIZATIONS,
  RASHI_OPTIONS,
  mergeProfileWithAuthDefaults,
  upsertDevoteeProfile,
  type DevoteeProfile,
} from "@/lib/devoteeProfile";
import { NAKSHATRA_OPTIONS } from "@/lib/panchang";

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters"),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^[+]?[\d\s-]{8,16}$/.test(val), {
      message: "Enter a valid mobile number (e.g. +91 9876543210)",
    }),
  gender: z.string().optional(),
  date_of_birth: z.string().optional(),
  gotra: z.string().trim().optional(),
  rashi: z.string().optional(),
  nakshatra: z.string().optional(),
  family_members: z.string().trim().optional(),
  sankalp_wish: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().optional(),
  pincode: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^\d{5,10}$/.test(val), {
      message: "Enter a valid 6-digit PIN code",
    }),
  address: z.string().trim().optional(),
  whatsapp_opt_in: z.boolean().default(true),
  specialization: z.string().trim().optional(),
  experience_years: z.string().trim().optional(),
  languages: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  is_available: z.boolean().default(true),
});

type ProfileFormData = z.infer<typeof profileSchema>;

interface EditProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: Partial<DevoteeProfile> | null;
  userId: string;
  isPriest?: boolean;
  onProfileUpdate: (updated?: DevoteeProfile) => void;
}

export const EditProfileDialog = ({
  open,
  onOpenChange,
  profile,
  userId,
  isPriest: isPriestProp,
  onProfileUpdate,
}: EditProfileDialogProps) => {
  const { user } = useAuth();
  const { isPriest: roleIsPriest } = useUserRole();
  const showPriestFields = isPriestProp ?? roleIsPriest;
  const [uploading, setUploading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mergedInitial = mergeProfileWithAuthDefaults(profile, user);

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: mergedInitial.full_name || "",
      phone: mergedInitial.phone || "",
      gender: mergedInitial.gender || "",
      date_of_birth: mergedInitial.date_of_birth || "",
      gotra: mergedInitial.gotra || "",
      rashi: mergedInitial.rashi || "",
      nakshatra: mergedInitial.nakshatra || "",
      family_members: mergedInitial.family_members || "",
      sankalp_wish: mergedInitial.sankalp_wish || "",
      city: mergedInitial.city || "",
      state: mergedInitial.state || "",
      pincode: mergedInitial.pincode || "",
      address: mergedInitial.address || "",
      whatsapp_opt_in: mergedInitial.whatsapp_opt_in !== false,
      specialization: mergedInitial.specialization || "",
      experience_years: mergedInitial.experience_years || "",
      languages: mergedInitial.languages || "",
      bio: mergedInitial.bio || "",
      is_available: mergedInitial.is_available !== false,
    },
  });

  useEffect(() => {
    if (!open) return;
    const merged = mergeProfileWithAuthDefaults(profile, user);
    form.reset({
      full_name: merged.full_name || "",
      phone: merged.phone || "",
      gender: merged.gender || "",
      date_of_birth: merged.date_of_birth || "",
      gotra: merged.gotra || "",
      rashi: merged.rashi || "",
      nakshatra: merged.nakshatra || "",
      family_members: merged.family_members || "",
      sankalp_wish: merged.sankalp_wish || "",
      city: merged.city || "",
      state: merged.state || "",
      pincode: merged.pincode || "",
      address: merged.address || "",
      whatsapp_opt_in: merged.whatsapp_opt_in !== false,
      specialization: merged.specialization || "",
      experience_years: merged.experience_years || "",
      languages: merged.languages || "",
      bio: merged.bio || "",
      is_available: merged.is_available !== false,
    });
    setAvatarUrl(merged.avatar_url || "");
  }, [open, profile, user, form]);

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (JPG, PNG, WebP)");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split(".").pop() || "jpg";
      const filePath = `${userId}/${Date.now()}.${fileExt}`;

      if (avatarUrl && avatarUrl.includes("/avatars/")) {
        const oldPath = avatarUrl.split("/avatars/")[1];
        if (oldPath) {
          await supabase.storage.from("avatars").remove([oldPath]);
        }
      }

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      setAvatarUrl(data.publicUrl);
      toast.success("Photo uploaded — click Save Changes to apply");
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error?.message || "Failed to upload photo");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (data: ProfileFormData) => {
    try {
      const saved = await upsertDevoteeProfile(
        userId,
        {
          full_name: data.full_name,
          phone: data.phone,
          avatar_url: avatarUrl || null,
          email: user?.email || mergedInitial.email || null,
          gender: data.gender || null,
          date_of_birth: data.date_of_birth || null,
          gotra: data.gotra || null,
          rashi: data.rashi || null,
          nakshatra: data.nakshatra || null,
          family_members: data.family_members || null,
          sankalp_wish: data.sankalp_wish || null,
          city: data.city || null,
          state: data.state || null,
          pincode: data.pincode || null,
          address: data.address || null,
          whatsapp_opt_in: data.whatsapp_opt_in,
          specialization: data.specialization || null,
          experience_years: data.experience_years || null,
          languages: data.languages || null,
          bio: data.bio || null,
          is_available: data.is_available,
        },
        profile
      );

      toast.success(showPriestFields ? "Priest profile saved successfully" : "Devotee profile saved successfully");
      onProfileUpdate(saved);
      onOpenChange(false);
    } catch (error: any) {
      console.error("Update error:", error);
      toast.error(error?.message || "Failed to update profile. Please try again.");
    }
  };

  const displayEmail = user?.email || mergedInitial.email;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {showPriestFields ? "Complete & Edit Acharya / Priest Profile" : "Complete & Edit Devotee Profile"}
          </DialogTitle>
          <DialogDescription>
            {showPriestFields
              ? "Keep your phone number, Vedic specialization, languages & availability updated to receive instant Puja Assignment alerts."
              : "Your name, email, and photo are synced automatically from login when available. Saved details automatically pre-fill puja, prasad & tour bookings."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-1">
          {/* Avatar Upload & Email Badge */}
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-border/70 bg-muted/25 p-4">
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-full bg-gradient-saffron flex items-center justify-center overflow-hidden ring-2 ring-gold/40">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserIcon className="w-9 h-9 text-primary-foreground" />
                )}
              </div>
              <button
                type="button"
                aria-label="Upload profile photo"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground shadow-md hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <div className="flex-1 text-center sm:text-left space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <p className="font-heading font-semibold text-sm text-foreground">
                  Devotee Profile Photo
                </p>
                {displayEmail && (
                  <Badge variant="outline" className="text-[11px] border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="w-3 h-3 mr-1" />
                    {displayEmail}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Upload a clear photo (up to 5MB) for your Devotee Portal & Seva ID Card.
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Camera className="w-3.5 h-3.5 mr-1" />
                  {avatarUrl ? "Change Photo" : "Upload Photo"}
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-destructive hover:bg-destructive/10"
                    onClick={() => setAvatarUrl("")}
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              {/* Personal & Contact Details */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Personal & Contact Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="full_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter your full name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Mobile / WhatsApp Number</FormLabel>
                        <FormControl>
                          <Input placeholder="+91 9876543210" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="gender"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Gender</FormLabel>
                        <Select
                          value={field.value || ""}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select gender" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {GENDER_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="date_of_birth"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date of Birth</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Spiritual / Sankalp Details */}
              <div className="space-y-3 pt-1 border-t border-border/60">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pt-2">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  {showPriestFields ? "Acharya Lineage & Vedic Details" : "Spiritual & Puja Sankalp Details"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="gotra"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Gotra (for Puja Sankalp)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Bharadwaj, Kashyap..." {...field} />
                        </FormControl>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {COMMON_GOTRAS.slice(0, 6).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => form.setValue("gotra", g, { shouldDirty: true })}
                              className={`px-2 py-0.5 rounded-full text-[11px] border transition-colors ${
                                field.value === g
                                  ? "bg-primary/15 border-primary text-primary font-medium"
                                  : "bg-muted/40 border-border text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="rashi"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Rashi (Optional)</FormLabel>
                        <Select
                          value={field.value || ""}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select Rashi" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {RASHI_OPTIONS.map((rashi) => (
                              <SelectItem key={rashi} value={rashi}>
                                {rashi}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="nakshatra"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nakshatra (Optional)</FormLabel>
                        <Select
                          value={field.value || ""}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select Nakshatra" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {NAKSHATRA_OPTIONS.map((nak) => (
                              <SelectItem key={nak} value={nak}>
                                {nak}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="family_members"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Family Members (for Sankalp)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Father, Mother, Spouse, Children" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sankalp_wish"
                    render={({ field }) => (
                      <FormItem className="sm:col-span-2">
                        <FormLabel>Default Sankalp Wish / Prayer (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Family health, peace & prosperity" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Priest / Acharya Vedic Credentials (Shown for Priest Role) */}
              {showPriestFields && (
                <div className="space-y-3 pt-1 border-t border-border/60">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pt-2">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                    Vedic Specialization &amp; Temple Duty
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="specialization"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Vedic Specialization</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Rudrabhishek & Laghu Rudra, Mahamrityunjaya Jaap" {...field} />
                          </FormControl>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {PRIEST_SPECIALIZATIONS.map((spec) => (
                              <button
                                key={spec}
                                type="button"
                                onClick={() => form.setValue("specialization", spec, { shouldDirty: true })}
                                className={`px-2 py-0.5 rounded-full text-[11px] border transition-colors ${
                                  field.value === spec
                                    ? "bg-primary/15 border-primary text-primary font-medium"
                                    : "bg-muted/40 border-border text-muted-foreground hover:text-foreground"
                                }`}
                              >
                                {spec}
                              </button>
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="experience_years"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Experience (Years)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. 12 Years" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="languages"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Languages Spoken</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Sanskrit, Hindi, English" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Acharya Bio &amp; Shiksha</FormLabel>
                        <FormControl>
                          <Textarea rows={2} placeholder="Gurukul / Vedic lineage, ritual expertise..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="is_available"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/20 p-3.5">
                        <div>
                          <FormLabel className="text-sm font-medium cursor-pointer">
                            Available for Puja Assignments
                          </FormLabel>
                          <p className="text-xs text-muted-foreground">
                            Temple admins see this availability status when assigning rituals.
                          </p>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              )}

              {/* Location & Prasad Delivery Address */}
              <div className="space-y-3 pt-1 border-t border-border/60">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 pt-2">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  Location & Prasad Delivery Address
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City / Town</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Agra" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="state"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>State</FormLabel>
                        <Select
                          value={field.value || ""}
                          onValueChange={field.onChange}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select state" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {INDIAN_STATES.map((st) => (
                              <SelectItem key={st} value={st}>
                                {st}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="pincode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>PIN Code</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. 282007" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Address (for Prasad Delivery & Seva)</FormLabel>
                      <FormControl>
                        <Textarea
                          rows={2}
                          placeholder="House/Flat No., Street, Locality, Landmark..."
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="whatsapp_opt_in"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/20 p-3.5">
                    <div>
                      <FormLabel className="text-sm font-medium cursor-pointer">
                        WhatsApp & Temple Festival Alerts
                      </FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Receive puja booking reminders, prasad dispatch tracking & festival updates.
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1 bg-gradient-saffron hover:opacity-90 text-primary-foreground"
                  disabled={form.formState.isSubmitting || uploading}
                >
                  {form.formState.isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : null}
                  Save Changes
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
};
