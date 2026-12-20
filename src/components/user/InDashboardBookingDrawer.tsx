import { useEffect, useState } from "react";
import { BookOpen, ArrowRight, CheckCircle2, Sparkles, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useFeaturedPujas } from "@/hooks/usePujas";
import { PujaBookingDialog } from "@/components/PujaBookingDialog";
import { cleanPujaDisplayText, getPujaCategoryLabel, getPujaImage, type NormalizedPuja } from "@/lib/pujaCms";

interface InDashboardBookingDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPujaSlug?: string | null;
}

export const InDashboardBookingDrawer = ({
  open,
  onOpenChange,
  initialPujaSlug,
}: InDashboardBookingDrawerProps) => {
  const { data: pujas = [], isLoading } = useFeaturedPujas(25);
  const [selectedPuja, setSelectedPuja] = useState<NormalizedPuja | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  useEffect(() => {
    if (open && initialPujaSlug && pujas.length > 0) {
      const match = pujas.find((p) => p.slug === initialPujaSlug);
      if (match) {
        setSelectedPuja(match);
        setBookingModalOpen(true);
      }
    }
  }, [open, initialPujaSlug, pujas]);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader className="pb-4 border-b border-border">
            <SheetTitle className="font-heading text-xl flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              In-Dashboard Puja Booking
            </SheetTitle>
            <SheetDescription>
              Pick any Vedic ritual below to choose a live Date &amp; Muhurat Slot, pre-filled automatically with your Gotra, Nakshatra, and Rashi.
            </SheetDescription>
          </SheetHeader>

          <div className="py-5 space-y-3">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : pujas.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Loading Temple Puja catalog...
              </p>
            ) : (
              pujas.map((puja) => {
                const img = getPujaImage(puja, "");
                const title = cleanPujaDisplayText(puja.name);
                return (
                  <div
                    key={puja.id}
                    className="rounded-2xl border border-border/70 bg-card hover:border-primary/40 p-3.5 transition-all flex gap-3 items-center"
                  >
                    {img ? (
                      <img
                        src={img}
                        alt={title}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-border/60"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Sparkles className="h-6 w-6" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="outline" className="text-[10px]">
                          {getPujaCategoryLabel(puja.category)}
                        </Badge>
                        {puja.featured && (
                          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[10px]">
                            Popular
                          </Badge>
                        )}
                      </div>
                      <h4 className="font-heading font-semibold text-sm text-foreground truncate mt-1">
                        {title}
                      </h4>
                      <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        <span className="font-bold text-primary">
                          ₹{Number(puja.price || 0).toLocaleString("en-IN")}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {puja.durationMinutes || 60} mins
                        </span>
                      </p>
                    </div>

                    <Button
                      size="sm"
                      className="min-h-[44px] px-3.5 bg-gradient-saffron text-primary-foreground shrink-0"
                      onClick={() => {
                        setSelectedPuja(puja);
                        setBookingModalOpen(true);
                      }}
                    >
                      Select
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          <div className="rounded-xl bg-muted/50 border border-border/60 p-3 text-xs text-muted-foreground flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Your Gotra, Nakshatra, Rashi &amp; Sankalp details from your Devotee Profile pre-fill automatically inside the booking window.
            </span>
          </div>
        </SheetContent>
      </Sheet>

      <PujaBookingDialog
        puja={selectedPuja}
        open={bookingModalOpen}
        onOpenChange={(val) => {
          setBookingModalOpen(val);
          if (!val) {
            // Keep parent dashboard fresh after booking closes
          }
        }}
      />
    </>
  );
};

export default InDashboardBookingDrawer;
