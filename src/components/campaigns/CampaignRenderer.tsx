import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink, Phone, MessageCircle, Mail, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { incrementCampaignImpression, incrementCampaignClick } from "@/hooks/useCampaigns";
import type { Campaign } from "@/lib/campaigns";

interface CampaignRendererProps {
  campaign: Campaign;
}

const iconForType = (type: string) => {
  switch (type) {
    case "phone":
      return <Phone className="h-4 w-4" />;
    case "whatsapp":
      return <MessageCircle className="h-4 w-4" />;
    case "email":
      return <Mail className="h-4 w-4" />;
    case "payment":
      return <CreditCard className="h-4 w-4" />;
    default:
      return <ArrowRight className="h-4 w-4" />;
  }
};

const CampaignRenderer = ({ campaign }: CampaignRendererProps) => {
  useEffect(() => {
    if (!campaign?.id || campaign.id === "preview" || campaign.id === "draft") return;
    incrementCampaignImpression(campaign.id);
  }, [campaign?.id]);

  const donationAmount = campaign.content?.default_full_amount;
  const targetAmount = campaign.content?.target_amount;
  const isDonationCampaign = (campaign.type || "").toLowerCase() === "donation" || Boolean(donationAmount) || Boolean(targetAmount);
  const customAmountUrl = "/donate";
  const fullAmountUrl = donationAmount ? `/donate?amount=${donationAmount}` : "/donate";

  const backgroundStyle = campaign.content?.background_color || undefined;
  const desktopImg = campaign.content?.image_url?.trim();
  const mobileImg = campaign.content?.mobile_image_url?.trim() || desktopImg;

  const handleClick = () => {
    if (!campaign.id || campaign.id === "preview" || campaign.id === "draft") return;
    incrementCampaignClick(campaign.id);
  };

  return (
    <section
      className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border/70 bg-card text-card-foreground shadow-lg"
      style={backgroundStyle && !desktopImg ? { backgroundColor: backgroundStyle } : undefined}
    >
      {desktopImg || mobileImg ? (
        <div className="relative w-full overflow-hidden bg-muted">
          {mobileImg && (
            <img
              src={mobileImg}
              alt={campaign.content?.headline || campaign.name}
              className="w-full h-48 object-cover md:hidden"
              loading="lazy"
            />
          )}
          {desktopImg && (
            <img
              src={desktopImg}
              alt={campaign.content?.headline || campaign.name}
              className="hidden md:block w-full h-56 lg:h-64 object-cover"
              loading="lazy"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
        </div>
      ) : null}

      <div className="p-5 sm:p-6 md:p-8 space-y-4">
        <div className="space-y-2">
          {campaign.content?.badge && (
            <Badge className="bg-primary/15 text-primary border-primary/25 font-medium">
              {campaign.content.badge}
            </Badge>
          )}
          <h2 className="font-heading text-xl sm:text-2xl md:text-3xl font-bold text-foreground leading-tight">
            {campaign.content?.headline || campaign.name}
          </h2>
          {campaign.description && (
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
              {campaign.description}
            </p>
          )}
        </div>

        {campaign.content?.message && (
          <p className="text-sm sm:text-base text-foreground/90 max-w-3xl leading-relaxed">
            {campaign.content.message}
          </p>
        )}

        {/* Donation Campaign Progress */}
        {isDonationCampaign && typeof targetAmount === "number" && targetAmount > 0 && (
          <div className="rounded-xl border border-border/60 bg-muted/30 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-medium text-foreground">
                Raised: ₹{Number(campaign.analytics?.donation_amount ?? 0).toLocaleString("en-IN")}
              </span>
              <span className="text-muted-foreground">
                Goal: ₹{targetAmount.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full bg-gradient-saffron transition-all duration-500"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(4, Math.round(((campaign.analytics?.donation_amount || 0) / targetAmount) * 100))
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {Array.isArray(campaign.content?.gallery) && campaign.content.gallery.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {campaign.content.gallery.slice(0, 5).map((src, i) => (
              <img key={i} src={src} alt={`Campaign media ${i + 1}`} className="h-16 w-24 object-cover rounded-lg border border-border/50 shrink-0" loading="lazy" />
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-1">
          {isDonationCampaign ? (
            <>
              <Link to={fullAmountUrl} onClick={handleClick} className="w-full sm:w-auto">
                <Button
                  className="w-full sm:w-auto bg-gradient-saffron text-primary-foreground font-semibold"
                  style={campaign.content?.button_color ? { background: campaign.content.button_color } : undefined}
                >
                  <span className="inline-flex items-center gap-2">
                    {iconForType("payment")}
                    {donationAmount
                      ? `Donate ₹${Number(donationAmount).toLocaleString("en-IN")}`
                      : "Donate Now"}
                  </span>
                </Button>
              </Link>

              <Link to={customAmountUrl} onClick={handleClick} className="w-full sm:w-auto">
                <Button variant="outline" className="w-full sm:w-auto">
                  <span className="inline-flex items-center gap-2">
                    {iconForType("payment")}
                    Custom Amount
                  </span>
                </Button>
              </Link>
            </>
          ) : (
            (campaign.ctas || []).map((cta) => {
              const url = (cta.url || "/").trim();
              const isExternal = /^https?:\/\//i.test(url) || url.startsWith("tel:") || url.startsWith("mailto:");
              const variant = cta.type === "payment" ? "default" : "default";
              const buttonContent = (
                <span className="inline-flex items-center gap-2">
                  {iconForType(cta.type)}
                  {cta.label}
                  {cta.open_new_tab && <ExternalLink className="h-3.5 w-3.5 opacity-80" />}
                </span>
              );

              if (isExternal) {
                return (
                  <a
                    key={cta.id}
                    href={url}
                    target={cta.open_new_tab ? "_blank" : "_self"}
                    rel={cta.open_new_tab ? "noreferrer noopener" : undefined}
                    onClick={handleClick}
                    className="w-full sm:w-auto"
                  >
                    <Button variant={variant} className="w-full sm:w-auto bg-gradient-saffron text-primary-foreground">
                      {buttonContent}
                    </Button>
                  </a>
                );
              }

              return (
                <Link key={cta.id} to={url} onClick={handleClick} className="w-full sm:w-auto">
                  <Button variant={variant} className="w-full sm:w-auto bg-gradient-saffron text-primary-foreground">
                    {buttonContent}
                  </Button>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
};

export default CampaignRenderer;
