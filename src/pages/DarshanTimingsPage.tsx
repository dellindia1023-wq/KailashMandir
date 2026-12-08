import Header from "@/components/Header";
import SEOHead from "@/components/SEOHead";
import Footer from "@/components/Footer";
import DarshanTimings from "@/components/DarshanTimings";
import PageHeroBanner from "@/components/PageHeroBanner";
import TempleDivider from "@/components/TempleDivider";
import useScrollReveal from "@/hooks/useScrollReveal";
import sanctumOverview from "@/assets/gallery/sanctum-overview.jpg";
import aartiImg from "@/assets/gallery/shivling-shringar-1.jpg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAartiTimings, formatTime } from "@/hooks/useAartiTimings";
import { BASE_URL, TEMPLE_GEO } from "@/constants/seo";

const DarshanTimingsPage = ({ embedded = false }: { embedded?: boolean }) => {
  const revealContent = useScrollReveal();
  const revealCta = useScrollReveal();
  const { data: aartiTimings = [] } = useAartiTimings(true);

  const scheduleSummary = aartiTimings
    .map((a) => `${a.name}: ${formatTime(a.start_time)} – ${formatTime(a.end_time)}`)
    .join(" | ");

  const firstStart = aartiTimings[0]?.start_time?.slice(0, 5) || "05:00";
  const lastEnd = aartiTimings[aartiTimings.length - 1]?.end_time?.slice(0, 5) || "21:30";

  return (
    <div className={embedded ? "space-y-6" : "min-h-screen bg-background"}>
      {!embedded && (
        <>
          <SEOHead
            title="Kailash Mandir Agra Timings | Daily Darshan & Aarti Schedule"
        description={
          scheduleSummary
            ? `Live daily Darshan & Aarti timings at Kailash Mahadev Temple, Sikandra, Agra: ${scheduleSummary}.`
            : "Kailash mandir agra darshan timings and aarti schedule — Mangla Aarti, Shringar Aarti, Sandhya Aarti, Shayan Aarti in Sikandra, Agra."
        }
        canonical="/darshan-timings"
        breadcrumbLabel="Darshan Timings"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "HinduTemple",
            name: "Kailash Mahadev Temple – Darshan & Aarti Schedule",
            description:
              "Daily darshan and aarti schedule at Kailash Mahadev Temple, Sikandra, Agra.",
            url: `${BASE_URL}/darshan-timings`,
            address: {
              "@type": "PostalAddress",
              streetAddress: "Kailash Gate, Sikandra",
              addressLocality: "Agra",
              addressRegion: "Uttar Pradesh",
              postalCode: "282007",
              addressCountry: "IN",
            },
            geo: {
              "@type": "GeoCoordinates",
              latitude: TEMPLE_GEO.latitude,
              longitude: TEMPLE_GEO.longitude,
            },
            openingHoursSpecification: [
              {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
                opens: firstStart,
                closes: lastEnd,
              },
            ],
            isAccessibleForFree: true,
            publicAccess: true,
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: "What are the daily darshan and aarti timings at Kailash Mahadev Temple Agra?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text:
                    scheduleSummary ||
                    "Kailash Mahadev Temple Agra opens daily for Mangla Aarti, Shringar Aarti, Bhog Aarti, Sandhya Aarti, and Shayan Aarti.",
                },
              },
              {
                "@type": "Question",
                name: "Where is Kailash Mahadev Mandir located in Agra?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: "Kailash Mahadev Mandir is situated on the Yamuna river bank near Kailash Gate, Sikandra, Agra, Uttar Pradesh 282007.",
                },
              },
            ],
          },
        ]}
      />
      <Header />
        </>
      )}
      <main>
        {embedded ? (
          <div className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs mb-4">
            <Badge className="mb-2 bg-primary/10 text-primary border-primary/20">
              दैनिक दर्शन समय · Live Daily Schedule
            </Badge>
            <h2 className="font-heading text-2xl font-bold text-foreground">
              Darshan &amp; Aarti Timings
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Live temple-managed daily darshan and aarti schedule at Kailash Mahadev Temple, Agra.
            </p>
          </div>
        ) : (
          <PageHeroBanner
            image={sanctumOverview}
            title="Darshan & Aarti"
            highlight="Timings"
            subtitle="Plan your sacred visit with live temple-managed daily darshan and aarti schedules."
            mantra="मंगल आरती · संध्या दर्शन"
            badge={
              <Badge className="bg-primary/20 text-gold-light border-gold/30 text-xs px-3 py-1 font-medium">
                दैनिक दर्शन समय · Live Daily Schedule
              </Badge>
            }
          />
        )}

        {!embedded && <TempleDivider />}

        <section ref={revealContent.ref} className={revealContent.className}>
          <DarshanTimings />
        </section>

        {!embedded && (
          <>
            <TempleDivider />

            {/* CTA */}
            <section ref={revealCta.ref} className={`relative py-14 md:py-24 overflow-hidden ${revealCta.className}`}>
              <div className="absolute inset-0">
                <img src={aartiImg} alt="Temple Aarti" className="w-full h-full object-cover" style={{ transform: "scale(1.1)" }} />
                <div className="absolute inset-0 bg-gradient-divine" />
              </div>
              <div className="relative z-10 container mx-auto px-4 text-center">
                <p className="text-gold font-heading text-sm md:text-lg mb-2 tracking-wider">हर हर महादेव</p>
                <h2 className="font-heading text-2xl md:text-4xl font-bold text-primary-foreground mb-3">
                  Can't Visit in <span className="text-gold-light">Person?</span>
                </h2>
                <p className="text-primary-foreground/80 max-w-md mx-auto mb-6 text-sm md:text-base">
                  Watch the live darshan stream or book a puja online.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Link to="/live-darshan">
                    <Button size="lg" className="bg-gold hover:bg-gold-light text-accent-foreground font-semibold px-8 glow-gold">
                      Watch Live Darshan
                    </Button>
                  </Link>
                  <Link to="/pujas">
                    <Button size="lg" variant="outline" className="border-2 border-primary-foreground/50 text-primary-foreground hover:bg-primary-foreground/10 px-8">
                      Book a Puja <ArrowRight className="ml-2 h-4 w-4" />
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

export default DarshanTimingsPage;
