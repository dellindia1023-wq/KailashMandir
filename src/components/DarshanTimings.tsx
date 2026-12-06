import { Clock, Sun, Moon, Sunrise, Sunset, Loader2, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAartiTimings, formatTime, timeToMinutes } from "@/hooks/useAartiTimings";

function getIstMinutesNow(): number {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 5.5 * 3600000);
  return ist.getHours() * 60 + ist.getMinutes();
}

const DarshanTimings = () => {
  const { t } = useLanguage();
  const { data: aartiTimings, isLoading } = useAartiTimings(true);
  const nowMinutes = getIstMinutesNow();

  const getIconForAarti = (name: string) => {
    const nameLower = name.toLowerCase();
    if (nameLower.includes("mangla") || nameLower.includes("shayan")) return Moon;
    if (nameLower.includes("shringar")) return Sunrise;
    if (nameLower.includes("evening") || nameLower.includes("sandhya")) return Sunset;
    return Sun;
  };

  const timings = (aartiTimings || []).map((aarti) => {
    const startMin = timeToMinutes(aarti.start_time);
    const endMin = timeToMinutes(aarti.end_time);
    const status =
      nowMinutes >= startMin && nowMinutes < endMin
        ? "Live Now"
        : nowMinutes < startMin
          ? "Upcoming"
          : "Completed";

    return {
      id: aarti.id,
      name: aarti.name,
      time: `${formatTime(aarti.start_time)} – ${formatTime(aarti.end_time)}`,
      icon: getIconForAarti(aarti.name),
      description: aarti.description,
      isSpecial: aarti.is_special,
      status,
    };
  });

  return (
    <section id="timings" className="py-10 md:py-20 bg-muted temple-pattern">
      <div className="container mx-auto px-4">
        <div className="text-center mb-8 md:mb-12">
          <Badge className="mb-3 md:mb-4 bg-primary/10 text-primary border-primary/20">
            <Clock className="h-3 w-3 mr-1" />
            {t("darshan.badge")}
          </Badge>
          <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-3 md:mb-4">
            {t("darshan.title")} <span className="text-gradient-sacred">{t("darshan.titleHighlight")}</span>
          </h2>
          <p className="text-muted-foreground text-sm md:text-base max-w-2xl mx-auto">{t("darshan.subtitle")}</p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : timings.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Daily darshan &amp; aarti timings will appear here once published from Temple Administration.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 max-w-6xl mx-auto">
            {timings.map((timing) => {
              const isLive = timing.status === "Live Now";
              const isUpcoming = timing.status === "Upcoming";
              return (
                <Card
                  key={timing.id}
                  className={`group relative overflow-hidden rounded-2xl transition-all duration-300 hover:shadow-xl hover:-translate-y-1 flex flex-col justify-between ${
                    isLive
                      ? "border-2 border-red-500/60 bg-gradient-to-br from-red-500/10 via-card to-card shadow-md"
                      : timing.isSpecial
                        ? "border-2 border-gold/60 bg-gradient-to-br from-gold/10 via-card to-saffron/5 shadow-sm"
                        : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <CardContent className="p-5 flex flex-col gap-3.5 h-full justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          isLive
                            ? "bg-red-500/15 text-red-600 dark:text-red-400"
                            : timing.isSpecial
                              ? "bg-gold/20 text-gold"
                              : "bg-primary/10 text-primary"
                        }`}
                      >
                        <timing.icon className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {timing.isSpecial && (
                          <Badge className="bg-gold/20 text-gold-dark dark:text-gold-light border-gold/40 text-[10px]">
                            <Sparkles className="h-2.5 w-2.5 mr-1" />
                            {t("common.special")}
                          </Badge>
                        )}
                        <Badge
                          className={`text-[10px] font-semibold ${
                            isLive
                              ? "bg-red-500 text-white"
                              : isUpcoming
                                ? "bg-primary/15 text-primary border border-primary/30"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {isLive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white mr-1.5 inline-block animate-ping" />
                          )}
                          {timing.status}
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-heading font-bold text-base md:text-lg text-foreground leading-snug">
                        {timing.name}
                      </h3>
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1 text-xs md:text-sm font-semibold text-primary">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{timing.time}</span>
                      </div>
                      <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                        {timing.description || "Daily sanctum darshan & Vedic aarti ceremony."}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <div className="mt-6 md:mt-8 text-center">
          <p className="text-xs md:text-sm text-muted-foreground">{t("darshan.note")}</p>
        </div>
      </div>
    </section>
  );
};

export default DarshanTimings;
