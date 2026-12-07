import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Crown, Eye, Loader2, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import {
  fetchAllAdminsWithDonationPermission,
  setAdminDonationViewPermission,
  type AdminDonationPermissionUser,
} from "@/lib/adminPermissions";

export default function AdminDonationPermissionsPanel() {
  const { user } = useAuth();
  const { isSuperAdmin } = useAdminCheck();
  const [admins, setAdmins] = useState<AdminDonationPermissionUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadAdmins = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchAllAdminsWithDonationPermission();
      setAdmins(list);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load admin donation permissions");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  if (!isSuperAdmin) {
    return null;
  }

  const handleToggle = async (target: AdminDonationPermissionUser, nextVal: boolean) => {
    setTogglingId(target.user_id);
    try {
      await setAdminDonationViewPermission(target.user_id, nextVal, user?.id || null);
      setAdmins((curr) =>
        curr.map((a) => (a.user_id === target.user_id ? { ...a, can_view_donations: nextVal } : a))
      );
      toast.success(
        nextVal
          ? `${target.full_name || "Admin"} can now view Donations & Donation Analytics (Read-Only).`
          : `Revoked Donations & Analytics access from ${target.full_name || "Admin"}.`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to update permission");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <Card className="border-gold/30">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="font-heading flex items-center gap-2 text-lg">
            <Crown className="h-5 w-5 text-gold" />
            Donation &amp; Analytics View Permissions
          </CardTitle>
          <CardDescription className="mt-1">
            By default, Donations and Donation Analytics are hidden from all Admins, Priests, and Users. Choose which Admins may view them in strict <strong>read-only</strong> mode (editing or deleting remains Super Admin only).
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadAdmins()} disabled={loading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3.5 py-2.5 text-xs text-muted-foreground flex items-center gap-2">
          <Lock className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            Super Admin always retains full access. Permitted Admins can inspect donation records and donation analytics charts, but <strong>cannot edit, mark paid, or delete any donation</strong>.
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : admins.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            No secondary Admin accounts found. Only Super Admin exists right now.
          </p>
        ) : (
          <div className="space-y-2.5">
            {admins.map((admin) => (
              <div
                key={admin.user_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5 bg-card"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                    <span className="font-medium text-sm text-foreground truncate">
                      {admin.full_name || "Admin User"}
                    </span>
                    <Badge variant="outline" className="text-[10px] uppercase">
                      Admin
                    </Badge>
                    {admin.can_view_donations ? (
                      <Badge className="bg-emerald-600/15 text-emerald-700 border-emerald-500/30 text-[10px] gap-1">
                        <Eye className="h-3 w-3" /> View Allowed (Read-Only)
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px] gap-1">
                        <Lock className="h-3 w-3" /> Hidden
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground pl-6">
                    {admin.phone ? `${admin.phone} · ` : ""}ID: {admin.user_id.slice(0, 8)}…
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-muted-foreground">
                    Allow View Donations &amp; Analytics
                  </span>
                  <Switch
                    aria-label={`Allow view donations for ${admin.full_name || admin.user_id}`}
                    checked={admin.can_view_donations}
                    disabled={togglingId === admin.user_id}
                    onCheckedChange={(checked) => void handleToggle(admin, checked)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
