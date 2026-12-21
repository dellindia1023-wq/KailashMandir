import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BellRing, Loader2, Save, Send, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  broadcastAdminNotification,
  DEFAULT_NOTIFICATION_RULES,
  dispatchPhoneNotification,
  fetchNotificationRules,
  formatRuleKeyLabel,
  requestPhoneNotificationPermission,
  saveNotificationRule,
  type NotificationTargetRole,
  type TempleNotificationRule,
} from "@/lib/templeNotifications";

export const AdminNotificationsManager = () => {
  const { user } = useAuth();
  const [rules, setRules] = useState<TempleNotificationRule[]>(DEFAULT_NOTIFICATION_RULES);
  const [loading, setLoading] = useState(true);
  const [savingRuleKey, setSavingRuleKey] = useState<string | null>(null);

  // Broadcast form
  const [broadcastRole, setBroadcastRole] = useState<NotificationTargetRole>("all");
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastUrl, setBroadcastUrl] = useState("/online-puja");
  const [broadcastPhonePush, setBroadcastPhonePush] = useState(true);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [permState, setPermState] = useState<NotificationPermission | "unsupported">(() =>
    typeof window !== "undefined" && "Notification" in window
      ? window.Notification.permission
      : "unsupported"
  );

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNotificationRules();
      setRules(data);
    } catch {
      toast.error("Could not load notification rules");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  const updateLocalRule = (ruleKey: string, patch: Partial<TempleNotificationRule>) => {
    setRules((prev) =>
      prev.map((r) => (r.rule_key === ruleKey ? { ...r, ...patch } : r))
    );
  };

  const handleSaveRule = async (rule: TempleNotificationRule) => {
    setSavingRuleKey(rule.rule_key);
    try {
      const updated = await saveNotificationRule(rule, user?.id);
      setRules(updated);
      toast.success(`Saved rule: ${formatRuleKeyLabel(rule.rule_key)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save notification rule");
    } finally {
      setSavingRuleKey(null);
    }
  };

  const handleSendBroadcast = async () => {
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) {
      toast.error("Please enter both notification title and message");
      return;
    }
    setSendingBroadcast(true);
    try {
      const { recipientCount } = await broadcastAdminNotification({
        targetRole: broadcastRole,
        title: broadcastTitle.trim(),
        message: broadcastMessage.trim(),
        targetUrl: broadcastUrl.trim() || "/dashboard",
        sendPhonePush: broadcastPhonePush,
      });

      if (broadcastPhonePush && permState === "granted") {
        void dispatchPhoneNotification({
          title: broadcastTitle.trim(),
          body: broadcastMessage.trim(),
          url: broadcastUrl.trim() || "/dashboard",
          tag: `admin-broadcast-${Date.now()}`,
        });
      }

      toast.success(`Sent to ${recipientCount} user(s) via App & Phone Alerts!`);
      setBroadcastTitle("");
      setBroadcastMessage("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send broadcast");
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleEnableDeviceAlerts = async () => {
    const res = await requestPhoneNotificationPermission();
    setPermState(res);
    if (res === "granted") {
      void dispatchPhoneNotification({
        title: "🔔 Kailash Mandir Alerts Active",
        body: "Admin & Temple notifications will now arrive directly on this device.",
        url: "/admin",
      });
      toast.success("Phone alerts enabled on this device!");
    } else if (res === "denied") {
      toast.error("Notifications blocked in browser settings.");
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-background to-orange-500/5">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BellRing className="w-5 h-5 text-amber-500" />
                Dynamic Phone &amp; Role-Based Notification Manager
              </CardTitle>
              <CardDescription>
                Configure automatic phone &amp; app alerts for Devotees (Daily Online Puja, Live Darshan, Puja Booked/Completed), Priests (Puja Assigned), and Admins — or send an instant announcement right now.
              </CardDescription>
            </div>
            {permState !== "granted" && permState !== "unsupported" && (
              <Button type="button" size="sm" variant="outline" onClick={handleEnableDeviceAlerts}>
                <Smartphone className="w-4 h-4 mr-1.5 text-amber-500" />
                Enable Phone Alerts Here
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* 1. Instant Admin Broadcast Sender */}
          <div className="rounded-xl border border-amber-500/30 bg-background/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-semibold text-sm flex items-center gap-1.5">
                <Send className="w-4 h-4 text-primary" />
                Send Instant Phone &amp; App Broadcast
              </h4>
              <Badge variant="outline" className="text-[11px]">
                Instant Push + Inbox
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Target Audience (Role)</Label>
                <Select
                  value={broadcastRole}
                  onValueChange={(v) => setBroadcastRole(v as NotificationTargetRole)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users (Devotees + Priests + Admins)</SelectItem>
                    <SelectItem value="devotee">Devotees Only</SelectItem>
                    <SelectItem value="priest">Temple Priests (Pandit Ji) Only</SelectItem>
                    <SelectItem value="admin">Admins Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Deep-Link Route on Tap</Label>
                <Select value={broadcastUrl} onValueChange={setBroadcastUrl}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="/online-puja">Online Puja &amp; 14-Step Sanctum</SelectItem>
                    <SelectItem value="/live-darshan">Live Darshan Stream</SelectItem>
                    <SelectItem value="/pujas">Book a Puja</SelectItem>
                    <SelectItem value="/priest">Priest Sankalp Portal</SelectItem>
                    <SelectItem value="/dashboard">Devotee Dashboard</SelectItem>
                    <SelectItem value="/notice-board">Notice Board</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 mt-auto h-10">
                <Label className="text-xs font-medium cursor-pointer">Send Phone Push</Label>
                <Switch
                  checked={broadcastPhonePush}
                  onCheckedChange={setBroadcastPhonePush}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Alert Title</Label>
                <Input
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="e.g. 🙏 Pradosh Vrat Maha Aarti Live at 7:00 PM"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Alert Message</Label>
                <Textarea
                  rows={2}
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="e.g. Har Har Mahadev! Aaj Shringar Darshan aur 14-Step Jal Abhishek online karein."
                />
              </div>
            </div>

            <Button
              type="button"
              onClick={handleSendBroadcast}
              disabled={sendingBroadcast}
              className="bg-gradient-to-r from-amber-500 to-orange-600 text-white"
            >
              {sendingBroadcast ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <Send className="w-4 h-4 mr-1.5" />
              )}
              Send Notification Now
            </Button>
          </div>

          {/* 2. Automated Database-Wired Rules Editor */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm">
              Automated Temple Notification Rules ({rules.length})
            </h4>

            {loading ? (
              <div className="py-8 flex items-center justify-center text-muted-foreground text-sm">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading rules...
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {rules.map((rule) => (
                  <div
                    key={rule.rule_key}
                    className="rounded-xl border border-border/70 bg-background/70 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm">
                          {formatRuleKeyLabel(rule.rule_key)}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            Role: {rule.target_role}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {rule.target_url}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Label className="text-[11px]">Active</Label>
                        <Switch
                          checked={rule.is_enabled}
                          onCheckedChange={(v) =>
                            updateLocalRule(rule.rule_key, { is_enabled: v })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Title Template</Label>
                      <Input
                        value={rule.title_template}
                        onChange={(e) =>
                          updateLocalRule(rule.rule_key, { title_template: e.target.value })
                        }
                        className="h-8 text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Body Template</Label>
                      <Textarea
                        rows={2}
                        value={rule.body_template}
                        onChange={(e) =>
                          updateLocalRule(rule.rule_key, { body_template: e.target.value })
                        }
                        className="text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Target URL</Label>
                        <Input
                          value={rule.target_url}
                          onChange={(e) =>
                            updateLocalRule(rule.rule_key, { target_url: e.target.value })
                          }
                          className="h-8 text-xs font-mono"
                        />
                      </div>

                      {rule.rule_key === "daily_online_puja" && (
                        <div className="space-y-1">
                          <Label className="text-[11px]">Daily IST Time</Label>
                          <Input
                            type="time"
                            value={rule.schedule_time_ist || "07:00"}
                            onChange={(e) =>
                              updateLocalRule(rule.rule_key, {
                                schedule_time_ist: e.target.value,
                              })
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 rounded-md border border-border/60 px-2.5 h-8">
                        <span className="text-[11px]">Phone Push</span>
                        <Switch
                          checked={rule.send_phone_push}
                          onCheckedChange={(v) =>
                            updateLocalRule(rule.rule_key, { send_phone_push: v })
                          }
                        />
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        className="h-8"
                        disabled={savingRuleKey === rule.rule_key}
                        onClick={() => handleSaveRule(rule)}
                      >
                        {savingRuleKey === rule.rule_key ? (
                          <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5 mr-1" />
                        )}
                        Save Rule
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminNotificationsManager;
