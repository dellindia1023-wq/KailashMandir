import { useEffect, useState } from "react";
import {
  MapPin,
  Navigation,
  Car,
  ShieldCheck,
  Compass,
  ExternalLink,
  Loader2,
  Train,
  Bus,
  Landmark,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchYatraGuideItems, type YatraGuideItem } from "@/lib/yatraGuide";

interface AgraYatraGuideCardProps {
  compact?: boolean;
}

const getCategoryIcon = (iconName?: string | null) => {
  switch (iconName) {
    case "Train":
      return Train;
    case "Bus":
      return Bus;
    case "Landmark":
      return Landmark;
    case "Car":
      return Car;
    case "ShieldCheck":
      return ShieldCheck;
    case "Compass":
      return Compass;
    case "Navigation":
      return Navigation;
    default:
      return MapPin;
  }
};

export const AgraYatraGuideCard = ({ compact = false }: AgraYatraGuideCardProps) => {
  const [items, setItems] = useState<YatraGuideItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchYatraGuideItems(false).then((rows) => {
      if (active) {
        setItems(rows);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const routeItems = items.filter((i) => i.category === "Route & Distance");
  const infoItems = items.filter((i) => i.category !== "Route & Distance");

  return (
    <Card className="rounded-2xl border border-gold/30 bg-gradient-to-br from-amber-50/50 via-card to-card dark:from-amber-950/20 shadow-sm overflow-hidden">
      <CardHeader className="pb-3 border-b border-border/60 bg-amber-500/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Navigation className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="font-heading text-base sm:text-lg text-foreground">
                Agra Yatra &amp; Temple Visitor Guide
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Shri Kailash Mahadev Mandir · Yamuna Bank, Sikandra, Agra — 282007
              </p>
            </div>
          </div>
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px]">
            Live DB Guide
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading Agra Yatra guide...
          </div>
        ) : (
          <>
            {/* Distance & Route Cards */}
            {routeItems.length > 0 && (
              <div
                className={`grid gap-2.5 ${
                  compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                }`}
              >
                {routeItems.map((item) => {
                  const Icon = getCategoryIcon(item.icon);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/70 bg-background/85 p-3 space-y-1.5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                            {item.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-semibold text-primary">
                        <span>
                          {item.distance_km || ""}
                          {item.travel_time ? ` · ${item.travel_time}` : ""}
                        </span>
                        {item.map_url && (
                          <a
                            href={item.map_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 hover:underline"
                          >
                            Map <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Transport, Etiquette & Nearby Temples */}
            {infoItems.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
                {infoItems.map((item) => {
                  const Icon = getCategoryIcon(item.icon);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-heading font-semibold text-foreground flex items-center gap-1.5 text-xs uppercase tracking-wider text-primary">
                          <Icon className="h-3.5 w-3.5" /> {item.title}
                        </p>
                        <Badge variant="outline" className="text-[10px]">
                          {item.category}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                Managed dynamically by Temple Administration via Yatra Guide CMS.
              </p>
              <a
                href="https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto"
              >
                <Button className="w-full sm:w-auto min-h-[44px] bg-gradient-saffron text-primary-foreground font-semibold">
                  <Navigation className="h-4 w-4 mr-2" />
                  Open Google Maps Directions
                  <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
                </Button>
              </a>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default AgraYatraGuideCard;
