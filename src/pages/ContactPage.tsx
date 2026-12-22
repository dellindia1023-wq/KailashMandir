import { useEffect, useState } from "react";
import Header from "@/components/Header";
import SEOHead from "@/components/SEOHead";
import Footer from "@/components/Footer";
import Contact from "@/components/Contact";
import PageHeroBanner from "@/components/PageHeroBanner";
import TempleDivider from "@/components/TempleDivider";
import useScrollReveal from "@/hooks/useScrollReveal";
import templeHero from "@/assets/gallery/devotees-prayer.jpg";
import shivaLingam from "@/assets/gallery/shivling-chandan.jpg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HelpCircle, ArrowRight } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  DEFAULT_CONTACT_SETTINGS,
  fetchContactPageSettings,
  type ContactPageSettings,
} from "@/lib/contactPageContent";

const ContactPage = () => {
  const { t } = useLanguage();
  const revealContact = useScrollReveal();
  const revealFaq = useScrollReveal();
  const revealCta = useScrollReveal();
  const [settings, setSettings] = useState<ContactPageSettings>(DEFAULT_CONTACT_SETTINGS);

  useEffect(() => {
    let active = true;
    void fetchContactPageSettings().then((cfg) => {
      if (active) setSettings(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const faqs = settings.faqs;

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Kailash Mandir Agra Contact & Location | How to Reach"
        description={`Contact ${settings.temple_name} — ${settings.address_lines.join(", ")}. Phone: ${settings.phone_numbers[0] || "+91 88596-92841"}.`}
        canonical="/contact"
        breadcrumbLabel="Contact"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
      <Header />
      <main>
        <PageHeroBanner
          image={templeHero}
          title={settings.hero_title}
          highlight={settings.hero_highlight}
          subtitle={settings.hero_subtitle}
          mantra={settings.hero_mantra}
          badge={
            <Badge className="bg-primary/20 text-gold-light border-gold/30 text-xs px-3 py-1 font-medium">
              {settings.hero_badge}
            </Badge>
          }
        />

        {/* Dynamic Devotional Contact Section */}
        <section ref={revealContact.ref} className={revealContact.className}>
          <Contact settings={settings} />
        </section>

        <TempleDivider />

        {/* Dynamic CMS FAQ Section */}
        <section ref={revealFaq.ref} className={`py-12 md:py-20 bg-background ${revealFaq.className}`}>
          <div className="container mx-auto px-4 max-w-3xl">
            <div className="text-center mb-8 md:mb-12">
              <Badge className="mb-3 bg-gold/10 text-gold border-gold/20">
                <HelpCircle className="h-3 w-3 mr-1" />
                {t("contactPage.faqBadge") || "Pilgrim FAQs"}
              </Badge>
              <h2 className="font-heading text-2xl md:text-4xl font-bold text-foreground">
                {t("contactPage.faqTitle") || "Frequently Asked"}{" "}
                <span className="text-gradient-sacred">
                  {t("contactPage.faqTitleHighlight") || "Questions"}
                </span>
              </h2>
            </div>
            <Accordion type="single" collapsible className="space-y-3">
              {faqs.map((faq, i) => (
                <AccordionItem
                  key={i}
                  value={`faq-${i}`}
                  className="border border-gold/25 rounded-xl px-5 bg-card/60 data-[state=open]:border-primary/40 data-[state=open]:shadow-md transition-all"
                >
                  <AccordionTrigger className="font-heading text-sm md:text-base font-semibold text-foreground hover:no-underline py-4 text-left">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground text-sm md:text-base pb-4">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <TempleDivider />

        {/* Sacred Call to Action Section */}
        <section ref={revealCta.ref} className={`relative py-16 md:py-24 overflow-hidden ${revealCta.className}`}>
          <div className="absolute inset-0">
            <img src={shivaLingam} alt="Visit Kailash Mahadev Mandir" className="w-full h-full object-cover" style={{ transform: "scale(1.1)" }} />
            <div className="absolute inset-0 bg-gradient-divine" />
          </div>
          <div className="relative z-10 container mx-auto px-4 text-center">
            <p className="text-gold font-heading text-sm md:text-lg mb-2 tracking-wider">{settings.cta_mantra}</p>
            <h2 className="font-heading text-2xl md:text-4xl font-bold text-primary-foreground mb-3">
              {settings.cta_title}
            </h2>
            <p className="text-primary-foreground/85 max-w-md mx-auto mb-6 text-sm md:text-base">
              {settings.cta_subtitle}
            </p>
            <Link to={settings.cta_button_link || "/darshan-timings"}>
              <Button size="lg" className="bg-saffron hover:bg-saffron-light text-accent-foreground font-semibold px-8 glow-saffron">
                {settings.cta_button_text} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default ContactPage;
