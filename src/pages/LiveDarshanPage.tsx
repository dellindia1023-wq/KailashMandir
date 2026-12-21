import Header from "@/components/Header";
import SEOHead from "@/components/SEOHead";
import Footer from "@/components/Footer";
import CampaignSlot from "@/components/campaigns/CampaignSlot";
import LiveDarshan from "@/components/LiveDarshan";
import useScrollReveal from "@/hooks/useScrollReveal";
import shivaLingam from "@/assets/gallery/shivling-chandan.jpg";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PageHeroBanner from "@/components/PageHeroBanner";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

const LiveDarshanPage = ({ embedded = false }: { embedded?: boolean }) => {
  const revealContent = useScrollReveal();
  const revealCta = useScrollReveal();

  return (
    <div className={embedded ? "space-y-6" : "min-h-screen bg-background"}>
      {!embedded && (
        <>
          <SEOHead
            title="Kailash Mandir Agra Live Darshan | 24/7 Shiva Darshan"
            description="Watch live darshan from Kailash mandir agra (Kailash Mahadev Temple). 24/7 online Shiva darshan streaming from Sikandra, Agra."
            canonical="/live-darshan"
            breadcrumbLabel="Live Darshan"
            jsonLd={{
              "@context": "https://schema.org",
              "@type": "BroadcastEvent",
              "name": "Live Darshan – Kailash Mahadev Temple",
              "description": "Watch live darshan of Lord Shiva at Kailash Mahadev Temple Agra. Experience the divine presence from anywhere via 24/7 live streaming.",
              "url": "https://kailashmahadev.in/live-darshan",
              "isLiveBroadcast": true,
              "videoFormat": "HD",
              "isAccessibleForFree": true,
              "location": {
                "@type": "Place",
                "name": "Kailash Mahadev Temple",
                "address": {
                  "@type": "PostalAddress",
                  "streetAddress": "Sikandra",
                  "addressLocality": "Agra",
                  "addressRegion": "Uttar Pradesh",
                  "addressCountry": "IN"
                }
              }
            }}
          />
          <Header />
        </>
      )}
      <main>
        {embedded ? (
          <div className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs mb-4">
            <Badge className="mb-2 bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 text-xs">
              24/7 Live Stream
            </Badge>
            <h2 className="font-heading text-2xl font-bold text-foreground">
              Live Garbhagriha Darshan
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Experience sacred Shiva darshan live from Sikandra, Agra right inside your Devotee Portal.
            </p>
          </div>
        ) : (
          <PageHeroBanner
            image={shivaLingam}
            title="Live"
            highlight="Darshan"
            subtitle="24/7 Divine Stream from Kailash Mahadev Temple Agra"
            mantra="हर हर महादेव"
            badge={<Badge className="bg-red-500/20 text-red-500 dark:text-red-400 border-red-500/30 text-xs px-3 py-1">24/7 Live Stream</Badge>}
          />
        )}

        {/* Focused Live Garbhagriha Stream Only (Online Puja lives strictly on /online-puja) */}
        <section ref={revealContent.ref} className={embedded ? `py-2 bg-background ${revealContent.className}` : `py-10 md:py-16 bg-background ${revealContent.className}`}>
          <div className={embedded ? "" : "container mx-auto px-4"}>
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="rounded-2xl overflow-hidden shadow-2xl border border-gold/10 hover:shadow-3xl transition-shadow duration-500">
                <LiveDarshan simple />
              </div>

              <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-rose-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-heading font-bold text-sm sm:text-base text-foreground">
                    Want to perform 14-Step Vedic Abhishek &amp; Divya Aarti?
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Visit our dedicated Online Puja Sanctum for Jal, Panchamrit, Shringar &amp; Aarti seva.
                  </p>
                </div>
                <Link to={embedded ? "/dashboard/online-puja" : "/online-puja"} className="shrink-0">
                  <Button size="sm" className="bg-gradient-saffron hover:opacity-95 text-white rounded-xl">
                    Open Online Puja <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {!embedded && (
          <>
            <section className="py-10 md:py-16 bg-background">
              <div className="container mx-auto px-4">
                <CampaignSlot locationKey="live-darshan.after-player" pageType="live-darshan" />
              </div>
            </section>

            {/* CTA */}
            <section ref={revealCta.ref} className={`relative py-14 md:py-24 overflow-hidden ${revealCta.className}`}>
              <div className="absolute inset-0">
                <img src={shivaLingam} alt="Shiva Lingam" className="w-full h-full object-cover" style={{ transform: "scale(1.1)" }} />
                <div className="absolute inset-0 bg-gradient-divine" />
              </div>
              <div className="relative z-10 container mx-auto px-4 text-center">
                <p className="text-gold font-heading text-sm md:text-lg mb-2 tracking-wider">हर हर महादेव</p>
                <h2 className="font-heading text-2xl md:text-4xl font-bold text-primary-foreground mb-3">
                  Seek Divine <span className="text-gold-light">Blessings</span>
                </h2>
                <p className="text-primary-foreground/80 max-w-md mx-auto mb-6 text-sm md:text-base">
                  Book a sacred puja or make a donation to the temple.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Link to="/pujas">
                    <Button size="lg" className="bg-gold hover:bg-gold-light text-accent-foreground font-semibold px-8 glow-gold">
                      Book a Puja
                    </Button>
                  </Link>
                  <Link to="/donate">
                    <Button size="lg" variant="outline" className="border-2 border-primary-foreground/50 text-primary-foreground hover:bg-primary-foreground/10 px-8">
                      Donate Now <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
      {!embedded && <Footer />}
    </div>
  );
};

export default LiveDarshanPage;
