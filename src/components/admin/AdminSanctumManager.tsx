import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sparkles,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Music2,
  Upload,
  Loader2,
  Pencil,
  Crosshair,
  Eye,
  Volume2,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  DEFAULT_SANCTUM_SETTINGS,
  deleteTempleDeity,
  fetchSanctumSettings,
  fetchTempleDeities,
  saveSanctumSettings,
  seedDefaultDeitiesToDb,
  uploadSanctumAsset,
  upsertTempleDeity,
  type ShrineMode,
  type TempleDeity,
  type TempleSanctumSettings,
} from "@/lib/sanctumDeities";
import {
  normalizeStepDurationSeconds,
  STRICT_STEP_DURATION_SECONDS,
  VEDIC_RITUAL_STEPS,
  type VedicStepCmsOverride,
} from "@/lib/vedicRitualSteps";
import {
  fetchSriMandirOfferings,
  upsertSriMandirOffering,
  SRI_MANDIR_TABS,
  type SriMandirOfferingItem,
} from "@/lib/sriMandirOfferings";

const SHRINE_MODE_LABELS: Record<ShrineMode, string> = {
  twin_abhishek: "Twin Shivlings (2-Stream Abhishek + Aarti + Pushp)",
  single_abhishek: "Single Vigraha / Shivling (1-Stream Abhishek + Aarti)",
  darshan_puja: "Darshan Shrine (Pushp, Belpatra, Aarti, Ghanti & Damru)",
};

const toSlug = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const toNormalizedCoord = (value: number | undefined | null, fallback: number) => {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return value > 1 ? Math.round((value / 100) * 1000) / 1000 : Math.round(value * 1000) / 1000;
};

export const AdminSanctumManager = () => {
  const { user } = useAuth();

  // Global Sanctum Settings State
  const [settings, setSettings] = useState<TempleSanctumSettings>(DEFAULT_SANCTUM_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingGlobalAudio, setUploadingGlobalAudio] = useState(false);

  // Deities CRUD State
  const [deities, setDeities] = useState<TempleDeity[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingDeity, setSavingDeity] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [hindiName, setHindiName] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [iconEmoji, setIconEmoji] = useState("🕉️");
  const [shrineMode, setShrineMode] = useState<ShrineMode>("darshan_puja");
  const [abhishekImageUrl, setAbhishekImageUrl] = useState("");
  const [shringarImageUrl, setShringarImageUrl] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [mantraTitle, setMantraTitle] = useState("");
  const [mantraText, setMantraText] = useState("");
  const [deityAudioTitle, setDeityAudioTitle] = useState("");
  const [deityAudioUrl, setDeityAudioUrl] = useState("");
  const [leftTargetX, setLeftTargetX] = useState(0.275);
  const [leftTargetY, setLeftTargetY] = useState(0.305);
  const [rightTargetX, setRightTargetX] = useState(0.685);
  const [rightTargetY, setRightTargetY] = useState(0.335);
  const [isActive, setIsActive] = useState(true);

  const [activeCrosshairMode, setActiveCrosshairMode] = useState<"left" | "right">("left");
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadingStepAudioKey, setUploadingStepAudioKey] = useState<string | null>(null);
  const [showStepAudioPanel, setShowStepAudioPanel] = useState(false);
  const [offeringItems, setOfferingItems] = useState<SriMandirOfferingItem[]>([]);
  const [showOfferingsCms, setShowOfferingsCms] = useState(false);
  const [savingOfferingKey, setSavingOfferingKey] = useState<string | null>(null);

  const handleUploadStepAudio = async (stepKey: string, file: File) => {
    setUploadingStepAudioKey(stepKey);
    try {
      const url = await uploadSanctumAsset(file, "audio");
      setSettings((prev) => ({
        ...prev,
        step_audio_urls: {
          ...(prev.step_audio_urls || {}),
          [stepKey]: url,
        },
      }));
      toast.success(`Mantra audio uploaded for Step ${stepKey}. Click Save Settings to publish.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload step mantra audio");
    } finally {
      setUploadingStepAudioKey(null);
    }
  };

  const updateStepOverride = (
    stepKey: string,
    patch: Partial<VedicStepCmsOverride>
  ) => {
    setSettings((prev) => {
      const prevMap = prev.step_overrides || {};
      const existing = prevMap[stepKey] || {};
      return {
        ...prev,
        step_overrides: {
          ...prevMap,
          [stepKey]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  };

  const resetStepOverride = (stepKey: string) => {
    setSettings((prev) => {
      const nextOverrides = { ...(prev.step_overrides || {}) };
      delete nextOverrides[stepKey];
      const nextUrls = { ...(prev.step_audio_urls || {}) };
      delete nextUrls[stepKey];
      return {
        ...prev,
        step_overrides: nextOverrides,
        step_audio_urls: nextUrls,
      };
    });
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [deityRows, sanctumCfg, offeringsList] = await Promise.all([
        fetchTempleDeities(true),
        fetchSanctumSettings(),
        fetchSriMandirOfferings(true),
      ]);
      setDeities(deityRows);
      setSettings(sanctumCfg);
      setOfferingItems(offeringsList);
    } catch {
      toast.error("Could not load Virtual Sanctum configuration");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetDeityForm = () => {
    setEditingId(null);
    setName("");
    setHindiName("");
    setSlug("");
    setSubtitle("");
    setIconEmoji("🕉️");
    setShrineMode("darshan_puja");
    setAbhishekImageUrl("");
    setShringarImageUrl("");
    setAvatarUrl("");
    setMantraTitle("");
    setMantraText("");
    setDeityAudioTitle("");
    setDeityAudioUrl("");
    setLeftTargetX(0.5);
    setLeftTargetY(0.36);
    setRightTargetX(0.685);
    setRightTargetY(0.335);
    setIsActive(true);
    setActiveCrosshairMode("left");
  };

  const handleEditDeity = (deity: TempleDeity) => {
    setEditingId(deity.id);
    setName(deity.name);
    setHindiName(deity.hindi_name || "");
    setSlug(deity.slug);
    setSubtitle(deity.subtitle || "");
    setIconEmoji(deity.icon_emoji || "🕉️");
    setShrineMode(deity.shrine_mode || "darshan_puja");
    setAbhishekImageUrl(deity.abhishek_image_url || "");
    setShringarImageUrl(deity.shringar_image_url || "");
    setAvatarUrl(deity.avatar_url || "");
    setMantraTitle(deity.mantra_title || "");
    setMantraText(deity.mantra_text || "");
    setDeityAudioTitle(deity.audio_title || "");
    setDeityAudioUrl(deity.audio_url || "");
    setLeftTargetX(toNormalizedCoord(deity.left_target_x, 0.275));
    setLeftTargetY(toNormalizedCoord(deity.left_target_y, 0.305));
    setRightTargetX(toNormalizedCoord(deity.right_target_x, 0.685));
    setRightTargetY(toNormalizedCoord(deity.right_target_y, 0.335));
    setIsActive(deity.is_active);
    setActiveCrosshairMode("left");
  };

  const handleUploadAsset = async (
    file: File | undefined,
    folder: "deities" | "audio",
    fieldKey: string,
    onDone: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingField(fieldKey);
    try {
      const publicUrl = await uploadSanctumAsset(file, folder);
      onDone(publicUrl);
      toast.success("Uploaded cleanly to temple media storage");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveGlobalSettings = async () => {
    setSavingSettings(true);
    try {
      const saved = await saveSanctumSettings(settings, user?.id);
      setSettings(saved);
      toast.success("Daily Sanctum heading & background audio settings saved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Sanctum audio settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveDeity = async () => {
    const cleanName = name.trim();
    const cleanSlug = (slug.trim() || toSlug(cleanName)).slice(0, 64);
    if (!cleanName || !cleanSlug) {
      toast.error("Please enter a Deity Name");
      return;
    }

    setSavingDeity(true);
    try {
      const existingOrder = editingId
        ? deities.find((d) => d.id === editingId)?.sort_order ?? deities.length + 1
        : deities.length + 1;

      await upsertTempleDeity({
        id: editingId || undefined,
        name: cleanName,
        slug: cleanSlug,
        hindi_name: hindiName.trim() || null,
        subtitle: subtitle.trim() || null,
        icon_emoji: iconEmoji.trim() || "🕉️",
        shrine_mode: shrineMode,
        abhishek_image_url: abhishekImageUrl.trim() || null,
        shringar_image_url: shringarImageUrl.trim() || null,
        avatar_url: avatarUrl.trim() || null,
        mantra_title: mantraTitle.trim() || null,
        mantra_text: mantraText.trim() || null,
        audio_title: deityAudioTitle.trim() || null,
        audio_url: deityAudioUrl.trim() || null,
        left_target_x: leftTargetX,
        left_target_y: leftTargetY,
        right_target_x: rightTargetX,
        right_target_y: rightTargetY,
        sort_order: existingOrder,
        is_active: isActive,
      });

      toast.success(editingId ? "Deity shrine updated!" : "New Deity shrine added!");
      resetDeityForm();
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save deity shrine");
    } finally {
      setSavingDeity(false);
    }
  };

  const handleSeedDeities = async () => {
    setSeeding(true);
    try {
      const seeded = await seedDefaultDeitiesToDb();
      setDeities(seeded);
      toast.success("All Kailash Mandir default deities synced to database!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to seed deities");
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleDeityActive = async (deity: TempleDeity) => {
    try {
      await upsertTempleDeity({ ...deity, is_active: !deity.is_active });
      await loadData();
      toast.success(!deity.is_active ? "Deity shown in Virtual Sanctum" : "Deity hidden from Virtual Sanctum");
    } catch {
      toast.error("Failed to toggle deity visibility");
    }
  };

  const handleMoveDeity = async (index: number, direction: -1 | 1) => {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= deities.length) return;
    const current = deities[index];
    const target = deities[swapIdx];
    try {
      await Promise.all([
        upsertTempleDeity({ ...current, sort_order: target.sort_order }),
        upsertTempleDeity({ ...target, sort_order: current.sort_order }),
      ]);
      await loadData();
    } catch {
      toast.error("Could not reorder deities");
    }
  };

  const handleDeleteDeity = async (id: string) => {
    try {
      await deleteTempleDeity(id);
      if (editingId === id) resetDeityForm();
      await loadData();
      toast.success("Deity removed");
    } catch {
      toast.error("Failed to delete deity");
    }
  };

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xRatio = (e.clientX - rect.left) / rect.width;
    const yRatio = (e.clientY - rect.top) / rect.height;
    const clampedX = Math.round(Math.max(0.08, Math.min(0.92, xRatio)) * 1000) / 1000;
    const clampedY = Math.round(Math.max(0.1, Math.min(0.88, yRatio)) * 1000) / 1000;
    if (activeCrosshairMode === "left") {
      setLeftTargetX(clampedX);
      setLeftTargetY(clampedY);
    } else {
      setRightTargetX(clampedX);
      setRightTargetY(clampedY);
    }
  };

  const previewImageSrc = abhishekImageUrl.trim() || shringarImageUrl.trim();

  return (
    <div className="space-y-6">
      {/* 1. Global Sanctum Audio & Daily Heading CMS */}
      <Card className="border-amber-500/30 bg-gradient-to-br from-amber-500/5 to-transparent">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Music2 className="w-5 h-5 text-amber-500" />
                Virtual Sanctum Daily Heading & Background Audio CMS
              </CardTitle>
              <CardDescription>
                Configure the auto-playing background Bhajan / Om Namah Shivaya mantra MP3 and today&apos;s Sanctum Darshan header.
              </CardDescription>
            </div>
            <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30">
              Auto-Plays During Puja &amp; Abhishek
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="daily-sanctum-heading">Daily Darshan Header Title</Label>
              <Input
                id="daily-sanctum-heading"
                value={settings.daily_darshan_heading}
                onChange={(e) => setSettings({ ...settings, daily_darshan_heading: e.target.value })}
                placeholder="e.g. Aaj Ke Shringar & Sanctum Darshan"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="global-audio-title">Background Mantra / Bhajan Title</Label>
              <Input
                id="global-audio-title"
                value={settings.background_audio_title}
                onChange={(e) => setSettings({ ...settings, background_audio_title: e.target.value })}
                placeholder="e.g. ॐ नमः शिवाय · Akhand Mantra"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-8 space-y-1.5">
              <Label htmlFor="global-audio-url">Background MP3 / Audio URL (or Upload Below)</Label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  id="global-audio-url"
                  value={settings.background_audio_url || ""}
                  onChange={(e) => setSettings({ ...settings, background_audio_url: e.target.value })}
                  placeholder="https://.../om-namah-shivaya.mp3 (leave empty for built-in Om Tanpura)"
                />
                <label className="inline-flex">
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      setUploadingGlobalAudio(true);
                      void handleUploadAsset(file, "audio", "global-audio", (url) =>
                        setSettings((prev) => ({ ...prev, background_audio_url: url }))
                      ).finally(() => setUploadingGlobalAudio(false));
                    }}
                  />
                  <Button type="button" variant="outline" asChild disabled={uploadingGlobalAudio}>
                    <span className="cursor-pointer whitespace-nowrap">
                      {uploadingGlobalAudio ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4 mr-1.5" />
                      )}
                      Upload MP3
                    </span>
                  </Button>
                </label>
              </div>
              {settings.background_audio_url && (
                <div className="pt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <Volume2 className="w-3.5 h-3.5 text-amber-500" />
                  <audio controls src={settings.background_audio_url} className="h-8 max-w-full" />
                </div>
              )}
            </div>

            <div className="md:col-span-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/60 px-4 py-2.5">
                <div>
                  <Label className="text-sm font-semibold">Auto-Play on Puja / Darshan</Label>
                  <p className="text-[11px] text-muted-foreground">Plays only while on Online Puja page</p>
                </div>
                <Switch
                  checked={settings.auto_play_audio}
                  onCheckedChange={(checked) => setSettings({ ...settings, auto_play_audio: checked })}
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/60 px-4 py-2.5">
                <div>
                  <Label className="text-sm font-semibold">Show Pouring Kalash in Abhishek</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Turn OFF to pour sacred streams cleanly without the floating Kalash
                  </p>
                </div>
                <Switch
                  checked={settings.show_abhishek_kalash !== false}
                  onCheckedChange={(checked) =>
                    setSettings({ ...settings, show_abhishek_kalash: checked })
                  }
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="daily-sanctum-note">Today&apos;s Special Note (Optional)</Label>
              <Input
                id="daily-sanctum-note"
                value={settings.daily_note || ""}
                onChange={(e) => setSettings({ ...settings, daily_note: e.target.value })}
                placeholder="e.g. Aaj Pradosh Vrat Vishesh Shringar Darshan — Sikandra, Agra"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="default-step-duration">Normal Timer per Vedic Step (Seconds)</Label>
              <Input
                id="default-step-duration"
                type="number"
                min={5}
                max={300}
                value={settings.default_step_duration_seconds ?? STRICT_STEP_DURATION_SECONDS}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    default_step_duration_seconds: normalizeStepDurationSeconds(
                      e.target.value,
                      STRICT_STEP_DURATION_SECONDS
                    ),
                  })
                }
                placeholder="15 (default normal timer)"
              />
              <p className="text-[11px] text-muted-foreground">
                Default is <strong>15 sec</strong>. Used for every step unless customized per step below.
              </p>
            </div>
          </div>

          {/* Per-Step 14 Vedic Mantras, Custom Timers & Pandit Audio Recordings (CMS) */}
          <div className="rounded-xl border border-amber-500/30 bg-background/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-amber-500" />
                  14-Step Vedic Mantras, Timers &amp; Audio (CMS)
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Customize each step&apos;s Sanskrit mantra, chanting text, duration timer (15s normal default), and MP3 audio. Leave any field empty to automatically use the built-in Vedic defaults.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowStepAudioPanel((v) => !v)}
              >
                {showStepAudioPanel ? "Hide 14 Steps" : "Manage 14 Step Mantras & Timers"}
              </Button>
            </div>

            {showStepAudioPanel && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {VEDIC_RITUAL_STEPS.map((step) => {
                  const key = String(step.stepNumber);
                  const stepUrl = settings.step_audio_urls?.[key] || "";
                  const stepOv = settings.step_overrides?.[key] || {};
                  const effectiveNormalSec =
                    settings.default_step_duration_seconds ?? STRICT_STEP_DURATION_SECONDS;
                  const hasCustom =
                    Boolean(stepUrl) ||
                    Boolean(stepOv.sanskritMantra?.trim()) ||
                    Boolean(stepOv.chantSpeechText?.trim()) ||
                    Boolean(stepOv.hindiTitle?.trim()) ||
                    Boolean(stepOv.meaning?.trim()) ||
                    Boolean(stepOv.durationSeconds);

                  return (
                    <div
                      key={step.id}
                      className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          {step.stepNumber}. {step.emoji} {step.shortLabel} ({step.hindiTitle})
                        </span>
                        {hasCustom && (
                          <button
                            type="button"
                            onClick={() => resetStepOverride(key)}
                            className="text-[11px] text-destructive hover:underline shrink-0"
                          >
                            Reset Default
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-8 space-y-1">
                          <Label className="text-[10px] text-muted-foreground">Custom Step Title / Hindi Subtitle</Label>
                          <Input
                            value={stepOv.hindiTitle || ""}
                            onChange={(e) =>
                              updateStepOverride(key, { hindiTitle: e.target.value })
                            }
                            placeholder={step.hindiTitle}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-4 space-y-1">
                          <Label className="text-[10px] text-muted-foreground">Timer (sec)</Label>
                          <Input
                            type="number"
                            min={5}
                            max={300}
                            value={stepOv.durationSeconds ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateStepOverride(key, {
                                durationSeconds:
                                  raw === ""
                                    ? null
                                    : normalizeStepDurationSeconds(raw, effectiveNormalSec),
                              });
                            }}
                            placeholder={`${effectiveNormalSec}s (normal)`}
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">
                          Sanskrit Mantra (Leave blank to use default Vedic shloka)
                        </Label>
                        <Textarea
                          rows={2}
                          value={stepOv.sanskritMantra || ""}
                          onChange={(e) =>
                            updateStepOverride(key, { sanskritMantra: e.target.value })
                          }
                          placeholder={step.sanskritMantra}
                          className="text-xs font-serif min-h-[54px]"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-1.5">
                        <Input
                          value={stepOv.chantSpeechText || ""}
                          onChange={(e) =>
                            updateStepOverride(key, { chantSpeechText: e.target.value })
                          }
                          placeholder={`Transliteration: ${step.chantSpeechText}`}
                          className="h-8 text-xs"
                        />
                        <Input
                          value={stepOv.meaning || ""}
                          onChange={(e) =>
                            updateStepOverride(key, { meaning: e.target.value })
                          }
                          placeholder={`Meaning: ${step.meaning}`}
                          className="h-8 text-xs"
                        />
                      </div>

                      <div className="flex gap-2">
                        <Input
                          value={stepUrl}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              step_audio_urls: {
                                ...(prev.step_audio_urls || {}),
                                [key]: e.target.value,
                              },
                            }))
                          }
                          placeholder={`MP3 URL for Step ${step.stepNumber} (${step.shortLabel})`}
                          className="h-8 text-xs"
                        />
                        <label className="cursor-pointer shrink-0">
                          <input
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void handleUploadStepAudio(key, file);
                              e.target.value = "";
                            }}
                          />
                          <Button type="button" variant="outline" size="sm" className="h-8 px-2.5 text-xs" asChild>
                            <span>
                              {uploadingStepAudioKey === key ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5 mr-1" />
                              )}
                              MP3
                            </span>
                          </Button>
                        </label>
                      </div>
                      {stepUrl && (
                        <audio controls src={stepUrl} className="w-full h-7" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            onClick={handleSaveGlobalSettings}
            disabled={savingSettings}
            className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
          >
            {savingSettings ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
            Save Sanctum Audio &amp; Header Settings
          </Button>
        </CardContent>
      </Card>

      {/* 2. Daily Deity Photos & Multi-Shrine Manager */}
      <Card className="border-primary/20">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="w-5 h-5 text-primary" />
                Daily Deity Photos &amp; Multi-Shrine Sanctum CMS
              </CardTitle>
              <CardDescription>
                Upload daily Shringar &amp; Abhishek darshan photos for Baba Kailash Mahadev (Twin Shivlings), Maa Laxmi, Shri Ganesh Ji, Shri Hanuman Ji, or add more temple vigrahas. Any photo size fits naturally inside the canvas without cropping!
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSeedDeities}
              disabled={seeding}
            >
              {seeding ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Plus className="w-4 h-4 mr-1.5" />}
              Sync Default Shrines to DB
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Deity Editor Form */}
            <div className="lg:col-span-7 space-y-4 rounded-2xl border border-border/60 bg-muted/20 p-4">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-sm flex items-center gap-1.5">
                  {editingId ? <Pencil className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
                  {editingId ? "Edit Deity Shrine & Daily Photo" : "Add New Deity Shrine"}
                </h4>
                {editingId && (
                  <Button type="button" size="sm" variant="ghost" onClick={resetDeityForm}>
                    Cancel Edit
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 space-y-1">
                  <Label className="text-xs">Deity Name *</Label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!editingId) setSlug(toSlug(e.target.value));
                    }}
                    placeholder="e.g. Maa Laxmi & Parvati"
                  />
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <Label className="text-xs">Hindi Name</Label>
                  <Input
                    value={hindiName}
                    onChange={(e) => setHindiName(e.target.value)}
                    placeholder="e.g. माँ लक्ष्मी दर्शन"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label className="text-xs">Icon Emoji</Label>
                  <Input
                    value={iconEmoji}
                    onChange={(e) => setIconEmoji(e.target.value)}
                    placeholder="🔱 / 🪷 / 🐘"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">URL Slug</Label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(toSlug(e.target.value))}
                    placeholder="e.g. maa-laxmi"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Sanctum Ritual Mode</Label>
                  <Select value={shrineMode} onValueChange={(v) => setShrineMode(v as ShrineMode)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="twin_abhishek">Twin Shivlings (2-Stream Abhishek)</SelectItem>
                      <SelectItem value="single_abhishek">Single Abhishek (1-Stream)</SelectItem>
                      <SelectItem value="darshan_puja">Darshan Puja (Pushp, Aarti, Ghanti, Damru)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Shrine Subtitle</Label>
                <Input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Swagatam · Aaj Ka Divya Shringar Darshan"
                />
              </div>

              {/* Photo Uploaders */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-amber-500/20 bg-background/60 p-3">
                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
                    Daily Abhishek / Main Puja Photo URL
                  </Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={abhishekImageUrl}
                      onChange={(e) => setAbhishekImageUrl(e.target.value)}
                      placeholder="/images/sanctum/twin-shivling-abhishek.jpg or uploaded URL"
                    />
                    <label className="inline-flex">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          void handleUploadAsset(e.target.files?.[0], "deities", "abhishek-img", setAbhishekImageUrl)
                        }
                      />
                      <Button type="button" variant="outline" size="sm" asChild disabled={uploadingField === "abhishek-img"}>
                        <span className="cursor-pointer whitespace-nowrap h-10 px-3">
                          {uploadingField === "abhishek-img" ? (
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                          ) : (
                            <Upload className="w-4 h-4 mr-1.5" />
                          )}
                          Upload Daily Photo
                        </span>
                      </Button>
                    </label>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                    Daily Shringar Darshan Photo URL (Optional Separate Photo)
                  </Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={shringarImageUrl}
                      onChange={(e) => setShringarImageUrl(e.target.value)}
                      placeholder="/images/sanctum/twin-shivling-shringar.jpg or uploaded URL"
                    />
                    <label className="inline-flex">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          void handleUploadAsset(e.target.files?.[0], "deities", "shringar-img", setShringarImageUrl)
                        }
                      />
                      <Button type="button" variant="outline" size="sm" asChild disabled={uploadingField === "shringar-img"}>
                        <span className="cursor-pointer whitespace-nowrap h-10 px-3">
                          {uploadingField === "shringar-img" ? (
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                          ) : (
                            <Upload className="w-4 h-4 mr-1.5" />
                          )}
                          Upload Shringar
                        </span>
                      </Button>
                    </label>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Deity Icon Avatar Image (Optional Thumbnail)</Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="Optional thumbnail URL for deity selector icon"
                    />
                    <label className="inline-flex">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          void handleUploadAsset(e.target.files?.[0], "deities", "avatar-img", setAvatarUrl)
                        }
                      />
                      <Button type="button" variant="outline" size="sm" asChild disabled={uploadingField === "avatar-img"}>
                        <span className="cursor-pointer whitespace-nowrap h-10 px-3">
                          <Upload className="w-4 h-4 mr-1.5" />
                          Upload Icon
                        </span>
                      </Button>
                    </label>
                  </div>
                </div>
              </div>

              {/* Per-Deity Mantra & Dedicated Audio (Laxmi Ji, Ganesh Ji, or Custom Deities) */}
              <div className="rounded-xl border border-amber-500/25 bg-background/70 p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Music2 className="w-3.5 h-3.5 text-amber-500" />
                    Deity Specific Mantra &amp; Bhajan Audio (Optional per Bhagwan)
                  </Label>
                  {deityAudioUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeityAudioUrl("");
                        setDeityAudioTitle("");
                      }}
                      className="text-[11px] text-destructive hover:underline"
                    >
                      Clear Audio
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Sanskrit / Hindi Mantra Title</Label>
                    <Input
                      value={mantraTitle}
                      onChange={(e) => setMantraTitle(e.target.value)}
                      placeholder="e.g. श्री महालक्ष्मी मंत्र"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Deity Audio / Bhajan Title</Label>
                    <Input
                      value={deityAudioTitle}
                      onChange={(e) => setDeityAudioTitle(e.target.value)}
                      placeholder="e.g. ॐ श्रीं महालक्ष्म्यै नमः · Laxmi Aarti"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Deity Specific MP3 / Audio URL</Label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={deityAudioUrl}
                      onChange={(e) => setDeityAudioUrl(e.target.value)}
                      placeholder="Leave empty to use Global Sanctum Bhajan above"
                    />
                    <label className="inline-flex">
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) =>
                          void handleUploadAsset(e.target.files?.[0], "audio", "deity-audio", setDeityAudioUrl)
                        }
                      />
                      <Button type="button" variant="outline" size="sm" asChild disabled={uploadingField === "deity-audio"}>
                        <span className="cursor-pointer whitespace-nowrap h-10 px-3">
                          {uploadingField === "deity-audio" ? (
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                          ) : (
                            <Upload className="w-4 h-4 mr-1.5" />
                          )}
                          Upload Deity MP3
                        </span>
                      </Button>
                    </label>
                  </div>
                  {deityAudioUrl && (
                    <div className="pt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <Volume2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <audio controls src={deityAudioUrl} className="h-8 w-full max-w-sm" />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Mantra Text (Displayed During Puja &amp; Abhishek)</Label>
                <Textarea
                  rows={2}
                  value={mantraText}
                  onChange={(e) => setMantraText(e.target.value)}
                  placeholder="ॐ नमः शिवाय। हर हर महादेव..."
                />
              </div>

              {/* Interactive Kalash Target Calibrator (especially useful when daily photo changes angle) */}
              <div className="rounded-xl border border-border/60 bg-background/70 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-amber-500" />
                    Kalash Pouring Target Points (Click Image to Position)
                  </Label>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={activeCrosshairMode === "left" ? "default" : "outline"}
                      className="h-7 text-xs"
                      onClick={() => setActiveCrosshairMode("left")}
                    >
                      {shrineMode === "twin_abhishek" ? "Left Shivling" : "Primary Target"} ({Math.round(leftTargetX * 100)}%, {Math.round(leftTargetY * 100)}%)
                    </Button>
                    {shrineMode === "twin_abhishek" && (
                      <Button
                        type="button"
                        size="sm"
                        variant={activeCrosshairMode === "right" ? "default" : "outline"}
                        className="h-7 text-xs"
                        onClick={() => setActiveCrosshairMode("right")}
                      >
                        Right Shivling ({Math.round(rightTargetX * 100)}%, {Math.round(rightTargetY * 100)}%)
                      </Button>
                    )}
                  </div>
                </div>

                {previewImageSrc ? (
                  <div
                    onClick={handlePreviewClick}
                    className="relative mx-auto max-w-xs rounded-xl overflow-hidden border border-amber-500/40 bg-black cursor-crosshair select-none"
                    title="Click directly on the deity/Shivling where the sacred Jal & Belpatra should land"
                  >
                    <img
                      src={previewImageSrc}
                      alt="Sanctum Target Preview"
                      className="w-full h-auto max-h-64 object-contain block"
                    />
                    <div
                      className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-amber-300 bg-amber-500/50 shadow-lg pointer-events-none"
                      style={{ left: `${leftTargetX * 100}%`, top: `${leftTargetY * 100}%` }}
                    />
                    {shrineMode === "twin_abhishek" && (
                      <div
                        className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-emerald-300 bg-emerald-500/50 shadow-lg pointer-events-none"
                        style={{ left: `${rightTargetX * 100}%`, top: `${rightTargetY * 100}%` }}
                      />
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Upload or paste a daily Abhishek / Shringar photo above to visually click and calibrate Kalash pouring coordinates.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                  <Label className="text-xs">Visible to Devotees</Label>
                </div>
                <Button onClick={handleSaveDeity} disabled={savingDeity}>
                  {savingDeity ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
                  {editingId ? "Update Deity Shrine" : "Add Deity Shrine"}
                </Button>
              </div>
            </div>

            {/* Right: Existing Deity Shrines List */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-sm">Configured Temple Deities ({deities.length})</h4>
                <Badge variant="outline" className="text-[11px]">
                  Live DB Synced
                </Badge>
              </div>

              {loading ? (
                <div className="py-10 text-center text-muted-foreground text-sm">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                  Loading temple shrines...
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
                  {deities.map((deity, idx) => (
                    <div
                      key={deity.id}
                      className="rounded-xl border border-border/60 bg-background/70 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-amber-950/50 border border-amber-500/30 flex items-center justify-center shrink-0">
                          {deity.avatar_url || deity.shringar_image_url || deity.abhishek_image_url ? (
                            <img
                              src={deity.avatar_url || deity.shringar_image_url || deity.abhishek_image_url || ""}
                              alt={deity.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xl">{deity.icon_emoji || "🕉️"}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-semibold text-sm truncate">{deity.name}</p>
                            {!deity.is_active && (
                              <Badge variant="secondary" className="text-[10px]">
                                Hidden
                              </Badge>
                            )}
                          </div>
                          {deity.hindi_name && (
                            <p className="text-xs text-amber-500 font-medium truncate">{deity.hindi_name}</p>
                          )}
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {SHRINE_MODE_LABELS[deity.shrine_mode] || deity.shrine_mode}
                          </p>
                          {deity.audio_url && (
                            <Badge variant="outline" className="mt-1 text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-300">
                              🎵 {deity.audio_title || "Custom Deity Audio"}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() => void handleMoveDeity(idx, -1)}
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === deities.length - 1}
                            onClick={() => void handleMoveDeity(idx, 1)}
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => handleEditDeity(deity)}
                            title="Edit Daily Photo & Settings"
                          >
                            <Pencil className="w-3.5 h-3.5 text-primary" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => void handleDeleteDeity(deity.id)}
                            title="Delete Deity"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        </div>
                        <Switch
                          checked={deity.is_active}
                          onCheckedChange={() => void handleToggleDeityActive(deity)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Dynamic Sri Mandir 6-Tab Offerings & Punya Mudra Economy CMS */}
      <Card className="border-amber-500/25">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                Sri Mandir 6-Tab Offerings &amp; Punya Mudra Catalog (CMS)
              </CardTitle>
              <CardDescription>
                Manage flowers, instruments, garlands, thalis, dhoop-deep, samagri &amp; Chhappan Bhog items, unlock costs (卐), rewards, and visibility dynamically in Supabase.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowOfferingsCms((v) => !v)}
            >
              {showOfferingsCms ? "Hide Offerings Catalog" : `Manage Offerings (${offeringItems.length})`}
            </Button>
          </div>
        </CardHeader>
        {showOfferingsCms && (
          <CardContent className="space-y-4">
            {SRI_MANDIR_TABS.map((tab) => {
              const itemsInTab = offeringItems.filter((o) => o.tab_key === tab.key);
              return (
                <div key={tab.key} className="rounded-xl border border-border/60 p-3 space-y-2.5">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                    {tab.labelHi} ({tab.labelEn}) · {itemsInTab.length} items
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {itemsInTab.map((item) => (
                      <div
                        key={item.item_key}
                        className="rounded-lg border border-border/50 bg-muted/20 p-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={item.title_hi}
                              onChange={(e) =>
                                setOfferingItems((prev) =>
                                  prev.map((x) =>
                                    x.item_key === item.item_key ? { ...x, title_hi: e.target.value } : x
                                  )
                                )
                              }
                              className="h-7 text-xs font-semibold"
                            />
                            <Input
                              type="number"
                              min={0}
                              value={item.mudra_cost}
                              onChange={(e) =>
                                setOfferingItems((prev) =>
                                  prev.map((x) =>
                                    x.item_key === item.item_key
                                      ? { ...x, mudra_cost: Math.max(0, Number(e.target.value) || 0) }
                                      : x
                                  )
                                )
                              }
                              className="h-7 w-16 text-xs"
                              title="Unlock Cost (Punya Mudras)"
                            />
                          </div>
                          <p className="text-[10px] text-muted-foreground">
                            Key: {item.item_key} · Reward: +{item.mudra_reward} 卐
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Switch
                            checked={item.is_active}
                            onCheckedChange={(checked) =>
                              setOfferingItems((prev) =>
                                prev.map((x) =>
                                  x.item_key === item.item_key ? { ...x, is_active: checked } : x
                                )
                              )
                            }
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            disabled={savingOfferingKey === item.item_key}
                            onClick={() => {
                              setSavingOfferingKey(item.item_key);
                              void upsertSriMandirOffering(item)
                                .then(() => toast.success(`Saved "${item.title_hi}"`))
                                .catch((err: any) =>
                                  toast.error(err?.message || "Failed to save offering item")
                                )
                                .finally(() => setSavingOfferingKey(null));
                            }}
                          >
                            {savingOfferingKey === item.item_key ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Save className="w-3 h-3" />
                            )}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </CardContent>
        )}
      </Card>
    </div>
  );
};

export default AdminSanctumManager;
