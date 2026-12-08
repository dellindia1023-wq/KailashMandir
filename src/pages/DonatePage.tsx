import Header from "@/components/Header";
import SEOHead from "@/components/SEOHead";
import Footer from "@/components/Footer";
import PageHeroBanner from "@/components/PageHeroBanner";
import CampaignCollection from "@/components/campaigns/CampaignCollection";
import Donation from "@/components/Donation";
import { Badge } from "@/components/ui/badge";
import shivlingShringar1 from "@/assets/gallery/shivling-shringar-1.jpg";

const DonatePage = ({ embedded = false }: { embedded?: boolean }) => (
  <div className={embedded ? "space-y-6" : "min-h-screen bg-background"}>
    {!embedded && (
      <>
        <SEOHead
          title="Donate to Kailash Mandir Agra | Online Temple Donation"
          description="Donate online to Kailash mandir agra (Kailash Mahadev Temple) — UPI, card or bank transfer for rituals, temple seva and puja services in Agra."
          canonical="/donate"
          breadcrumbLabel="Donate"
          jsonLd={{
            "@context": "https://schema.org",
            "@type": "DonateAction",
            "name": "Donate to Kailash Mahadev Temple",
            "description": "Support the maintenance, rituals, and community services of Kailash Mahadev Temple Agra through generous donations.",
            "url": "https://kailashmahadev.in/donate",
            "recipient": {
              "@type": "Organization",
              "name": "Kailash Mahadev Temple Trust",
              "url": "https://kailashmahadev.in",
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
          <Badge className="mb-2 bg-primary/10 text-primary border-primary/20">
            पुण्य सेवा · Divine Contribution
          </Badge>
          <h2 className="font-heading text-2xl font-bold text-foreground">
            Temple Seva &amp; Online Donation
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Make a sacred offering for Annadan, daily Aarti, or temple upkeep directly inside your Devotee Portal.
          </p>
        </div>
      ) : (
        <PageHeroBanner
          image={shivlingShringar1}
          title="Temple Seva &"
          highlight="Donation"
          subtitle="Support sacred daily rituals, aarti, prasad distribution, and temple heritage preservation."
          mantra="परोपकाराय पुण्याय"
          badge={
            <Badge className="bg-primary/20 text-gold-light border-gold/30 text-xs px-3 py-1 font-medium">
              पुण्य सेवा · Divine Contribution
            </Badge>
          }
        />
      )}
      <div className={embedded ? "space-y-6" : "space-y-10 py-6 md:py-10"}>
        {!embedded && <CampaignCollection locationKey="donate.top" pageType="donate" />}
        <Donation />
      </div>
    </main>
    {!embedded && <Footer />}
  </div>
);

export default DonatePage;
