import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { X, ArrowRight, ExternalLink, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { fetchCampaigns, incrementCampaignClick, incrementCampaignImpression } from "@/hooks/useCampaigns";
import { getEffectiveCampaignStatus, normalizeCampaignLocation, type Campaign } from "@/lib/campaigns";

const SESSION_PREFIX = "km_popup_seen_";

function getPathPageType(pathname: string): string {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/pujas") || pathname.startsWith("/puja/")) return "pujas";
  if (pathname.startsWith("/donate")) return "donate";
  if (pathname.startsWith("/events")) return "events";
  if (pathname.startsWith("/blogs") || pathname.startsWith("/blog/")) return "blog";
  if (pathname.startsWith("/knowledge")) return "knowledge";
  if (pathname.startsWith("/live-darshan")) return "live-darshan";
  return "public";
}

function isPopupEligible(campaign: Campaign, pathname: string, isLoggedIn: boolean): boolean {
  const internalType = (campaign.type || "").toLowerCase();
  if (internalType === "coupon_code" || internalType === "puja_slot_config" || internalType === "puja_slot_lock") {
    return false;
  }
  if (getEffectiveCampaignStatus(campaign) !== "running") return false;

  const isGlobalPopup = (campaign.locations || []).some((l) => normalizeCampaignLocation(l) === "global.popup");
  const isPopupMode = campaign.content?.display_mode === "popup";
  if (!isGlobalPopup && !isPopupMode) return false;

  const rules = (campaign.targeting_rules || {}) as Record<string, unknown>;
  if (rules.logged_in === "logged_in" && !isLoggedIn) return false;
  if (rules.logged_in === "guest" && isLoggedIn) return false;

  if (typeof rules.url_contains === "string" && rules.url_contains.trim()) {
    if (!pathname.toLowerCase().includes(rules.url_contains.trim().toLowerCase())) return false;
  }

  // If NOT global.popup and page_types are configured, match the current pageType
  if (!isGlobalPopup && Array.isArray(rules.page_types) && rules.page_types.length > 0) {
    const currentType = getPathPageType(pathname);
    const allowed = rules.page_types.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
    if (allowed.length > 0 && !allowed.includes("*") && !allowed.includes(currentType)) {
      return false;
    }
  }

  return true;
}

const CampaignPopupModal = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const isRestrictedRoute =
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/priest") ||
    location.pathname.startsWith("/auth") ||
    location.pathname.startsWith("/reset-password");

  const { data: allCampaigns = [] } = useQuery({
    queryKey: ["campaigns", "popup-list"],
    queryFn: fetchCampaigns,
    enabled: !isRestrictedRoute,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });

  const activePopup = useMemo(() => {
    if (isRestrictedRoute) return null;
    const candidates = (allCampaigns as Campaign[])
      .filter((c) => isPopupEligible(c, location.pathname, Boolean(user)))
      .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));

    for (const candidate of candidates) {
      if (typeof window !== "undefined" && typeof window.sessionStorage !== "undefined") {
        if (window.sessionStorage.getItem(`${SESSION_PREFIX}${candidate.id}`) === "1") {
          continue;
        }
      }
      return candidate;
    }
    return null;
  }, [allCampaigns, isRestrictedRoute, location.pathname, user]);

  const totalDuration = Math.max(5, Number(activePopup?.content?.popup_duration_seconds ?? 15));
  const dismissAfter = Math.max(0, Math.min(totalDuration, Number(activePopup?.content?.popup_dismiss_after_seconds ?? 5)));
  const delayMs = Math.max(0, Number(activePopup?.content?.popup_delay_seconds ?? 1)) * 1000;

  useEffect(() => {
    if (!activePopup || isRestrictedRoute) {
      setOpen(false);
      return;
    }

    setElapsedSeconds(0);
    if (delayMs === 0) {
      setOpen(true);
      incrementCampaignImpression(activePopup.id);
      return;
    }

    const openTimer = window.setTimeout(() => {
      setOpen(true);
      incrementCampaignImpression(activePopup.id);
    }, delayMs);

    return () => window.clearTimeout(openTimer);
  }, [activePopup?.id, isRestrictedRoute, delayMs]);

  useEffect(() => {
    if (!open || !activePopup) return;

    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= totalDuration) {
          window.clearInterval(interval);
          if (typeof window !== "undefined" && typeof window.sessionStorage !== "undefined") {
            window.sessionStorage.setItem(`${SESSION_PREFIX}${activePopup.id}`, "1");
          }
          setOpen(false);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [open, activePopup?.id, totalDuration]);

  const canDismiss = elapsedSeconds >= dismissAfter;
  const remainingDismiss = Math.max(0, dismissAfter - elapsedSeconds);
  const remainingTotal = Math.max(0, totalDuration - elapsedSeconds);

  const handleDismiss = () => {
    if (!canDismiss || !activePopup) return;
    if (typeof window !== "undefined" && typeof window.sessionStorage !== "undefined") {
      window.sessionStorage.setItem(`${SESSION_PREFIX}${activePopup.id}`, "1");
    }
    setOpen(false);
  };

  if (!activePopup || isRestrictedRoute) return null;

  const isDonation = (activePopup.type || "").toLowerCase() === "donation" || Boolean(activePopup.content?.default_full_amount);
  const fullDonateAmount = activePopup.content?.default_full_amount;
  const imgUrl = activePopup.content?.image_url?.trim() || activePopup.content?.mobile_image_url?.trim();
  const progressPct = Math.min(100, Math.round((elapsedSeconds / totalDuration) * 100));

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && canDismiss) {
          handleDismiss();
        }
      }}
    >
      <DialogContent
        hideCloseButton
        className="sm:max-w-lg p-0 overflow-hidden border-gold/40 bg-card"
        onPointerDownOutside={(e) => {
          if (!canDismiss) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (!canDismiss) e.preventDefault();
        }}
      >
        {/* Top Auto-Close Progress Bar */}
        <div className="h-1 w-full bg-muted overflow-hidden">
          <div
            className="h-full bg-gradient-saffron transition-all duration-1000 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Dismiss / Countdown Floating Controls */}
        <div className="flex items-center justify-between px-4 pt-3 pb-1 text-xs">
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock className="h-3.5 w-3.5 text-primary" />
            Auto-closes in {remainingTotal}s
          </span>

          {canDismiss ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleDismiss}
              aria-label="Close popup"
              className="h-7 px-2.5 text-xs gap-1 rounded-full"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              Skip in {remainingDismiss}s
            </span>
          )}
        </div>

        {imgUrl && (
          <div className="mx-4 mt-1 rounded-xl overflow-hidden bg-muted max-h-52">
            <img
              src={imgUrl}
              alt={activePopup.content?.headline || activePopup.name}
              className="w-full h-48 object-cover"
            />
          </div>
        )}

        <div className="p-5 pt-3 space-y-3">
          {activePopup.content?.badge && (
            <Badge className="bg-primary/15 text-primary border-primary/25">{activePopup.content.badge}</Badge>
          )}
          <DialogTitle className="font-heading text-xl sm:text-2xl font-bold text-foreground">
            {activePopup.content?.headline || activePopup.name}
          </DialogTitle>
          {(activePopup.content?.message || activePopup.description) && (
            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              {activePopup.content?.message || activePopup.description}
            </DialogDescription>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            {isDonation ? (
              <Link
                to={fullDonateAmount ? `/donate?amount=${fullDonateAmount}` : "/donate"}
                onClick={() => {
                  incrementCampaignClick(activePopup.id);
                  if (typeof window !== "undefined" && typeof window.sessionStorage !== "undefined") {
                    window.sessionStorage.setItem(`${SESSION_PREFIX}${activePopup.id}`, "1");
                  }
                  setOpen(false);
                }}
                className="flex-1"
              >
                <Button className="w-full bg-gradient-saffron text-primary-foreground font-semibold">
                  {fullDonateAmount ? `Donate ₹${Number(fullDonateAmount).toLocaleString("en-IN")}` : "Donate Now"}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </Link>
            ) : (
              (activePopup.ctas || []).slice(0, 2).map((cta) => {
                const url = (cta.url || "/").trim();
                const isExternal = /^https?:\/\//i.test(url);
                const onCtaClick = () => {
                  incrementCampaignClick(activePopup.id);
                  if (typeof window !== "undefined" && typeof window.sessionStorage !== "undefined") {
                    window.sessionStorage.setItem(`${SESSION_PREFIX}${activePopup.id}`, "1");
                  }
                  setOpen(false);
                };

                if (isExternal) {
                  return (
                    <a
                      key={cta.id}
                      href={url}
                      target={cta.open_new_tab ? "_blank" : "_self"}
                      rel={cta.open_new_tab ? "noreferrer noopener" : undefined}
                      onClick={onCtaClick}
                      className="flex-1"
                    >
                      <Button className="w-full bg-gradient-saffron text-primary-foreground font-semibold">
                        {cta.label}
                        <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                      </Button>
                    </a>
                  );
                }

                return (
                  <Link key={cta.id} to={url} onClick={onCtaClick} className="flex-1">
                    <Button className="w-full bg-gradient-saffron text-primary-foreground font-semibold">
                      {cta.label}
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CampaignPopupModal;
