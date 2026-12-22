import { Link } from "react-router-dom";
import { HelpCircle, MapPin, Clock, Sparkles, BookOpen } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { formatTime, type AartiTiming } from "@/hooks/useAartiTimings";

export interface AeoFaqItem {
  question: string;
  hindiQuestion: string;
  answer: string;
  hindiAnswer: string;
  linkHref?: string;
  linkLabel?: string;
}

export function buildTempleAeoFaqs(aartiTimings: AartiTiming[] = []): AeoFaqItem[] {
  const mangla = aartiTimings.find((a) => a.name.toLowerCase().includes("mangla"));
  const sandhya = aartiTimings.find((a) => a.name.toLowerCase().includes("sandhya"));
  const shringar = aartiTimings.find((a) => a.name.toLowerCase().includes("shringar"));
  const shayan = aartiTimings.find((a) => a.name.toLowerCase().includes("shayan"));

  const dynamicTimingsSummaryEn =
    aartiTimings.length > 0
      ? aartiTimings
          .map((a) => `${a.name}: ${formatTime(a.start_time)} – ${formatTime(a.end_time)}`)
          .join(" | ")
      : `Mangla Aarti (${mangla ? formatTime(mangla.start_time) : "5:00 AM"}), Shringar Aarti (${shringar ? formatTime(shringar.start_time) : "7:00 AM"}), Sandhya Aarti (${sandhya ? formatTime(sandhya.start_time) : "6:30 PM"}), Shayan Aarti (${shayan ? formatTime(shayan.start_time) : "9:00 PM"}).`;

  return [
    {
      question: "What are the Mangala and Sandhya Aarti timings of Kailash Mahadev Mandir Agra?",
      hindiQuestion: "कैलाश महादेव मंदिर आगरा में मंगला और संध्या आरती का समय क्या है?",
      answer: `Daily temple ceremonies at Shri Kailash Mahadev Mandir (Sikandra, Agra) run continuously: ${dynamicTimingsSummaryEn}. General Darshan stays open daily from early morning till night.`,
      hindiAnswer: `श्री कैलाश महादेव मंदिर (सिकंदरा, आगरा) में प्रतिदिन नियमित दर्शन एवं आरती होती है: ${dynamicTimingsSummaryEn}।`,
      linkHref: "/darshan-timings",
      linkLabel: "View Live Aarti Schedule",
    },
    {
      question: "Why are there Twin Shivlings at Kailash Mandir Agra?",
      hindiQuestion: "कैलाश मंदिर आगरा में दो शिवलिंग (जुड़वा शिवलिंग) क्यों हैं?",
      answer:
        "According to ancient Pauranik tradition, Maharishi Parashuram and his father Maharishi Jamadagni performed austere tapasya of Lord Shiva and brought two divine Shivlings from Mount Kailash, consecrating them side-by-side inside the silver Jalahari on the sacred Yamuna river bank in Sikandra, Agra.",
      hindiAnswer:
        "पौराणिक मान्यता के अनुसार, त्रेतायुग में महर्षि परशुराम और उनके पिता महर्षि जमदग्नि ने भगवान शिव की कठोर तपस्या कर कैलाश पर्वत से दो दिव्य शिवलिंग लाकर यमुना तट (सिकंदरा, आगरा) पर एक ही रजत जलहरी में स्थापित किए थे।",
      linkHref: "/about",
      linkLabel: "Read Sacred Temple History",
    },
    {
      question: "How to book online Rudrabhishek or perform free Virtual Abhishek at Kailash Mahadev Temple?",
      hindiQuestion: "ऑनलाइन रुद्राभिषेक कैसे बुक करें या निःशुल्क वर्चुअल अभिषेक कैसे करें?",
      answer:
        "Devotees can perform the free 14-step Vedic Abhishek (Jal, Panchamrit, Bilvapatra, Shringar, Maha Aarti) & 108 Rudraksha Japa daily at /online-puja with zero login barrier. To book priest-performed Sankalp Pujas like Laghu Rudra or Rudrabhishek at the temple, visit /pujas and pick a live slot.",
      hindiAnswer:
        "भक्तगण /online-puja पर बिना किसी लॉगिन के प्रतिदिन निःशुल्क 14-चरण वैदिक अभिषेक, आरती व 108 रुद्राक्ष जप कर सकते हैं। मंदिर के आचार्यों द्वारा संकल्प पूजन/रुद्राभिषेक बुक करने हेतु /pujas पर स्लॉट चुनें।",
      linkHref: "/online-puja",
      linkLabel: "Open 14-Step Online Puja",
    },
    {
      question: "How far is Kailash Mahadev Temple from Sikandra, Taj Mahal, and Agra Cantt?",
      hindiQuestion: "सिकंदरा, ताजमहल और आगरा कैंट से कैलाश मंदिर कितनी दूरी पर है?",
      answer:
        "Kailash Mahadev Mandir is located near Kailash Gate along the Yamuna bank in Sikandra, Agra (PIN 282007) — approx. 3.5 km from Sikandra Tomb (Akbar's Tomb on NH-19), 6.5 km from ISBT Agra, 11 km from Agra Cantt Railway Station, and 14 km from Taj Mahal.",
      hindiAnswer:
        "कैलाश महादेव मंदिर, सिकंदरा (आगरा, पिन 282007) में यमुना तट पर स्थित है — सिकंदरा स्मारक (NH-19) से लगभग 3.5 किमी, आईएसबीटी आगरा से 6.5 किमी, आगरा कैंट से 11 किमी और ताजमहल से 14 किमी दूर।",
      linkHref: "/contact",
      linkLabel: "Get Map & Directions",
    },
  ];
}

export const TempleAeoFaqSection = ({ aartiTimings = [] }: { aartiTimings?: AartiTiming[] }) => {
  const faqs = buildTempleAeoFaqs(aartiTimings);

  return (
    <section
      aria-labelledby="temple-aeo-faq-heading"
      className="py-10 md:py-14 bg-gradient-to-b from-background via-amber-50/30 to-background dark:via-slate-950/40 border-t border-gold/20"
    >
      <div className="container mx-auto px-4 max-w-5xl space-y-6">
        <div className="text-center space-y-2">
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs">
            <HelpCircle className="h-3.5 w-3.5 mr-1.5" />
            Devotee Guide · प्रश्नोत्तरी (AEO &amp; Pilgrim Answers)
          </Badge>
          <h2
            id="temple-aeo-faq-heading"
            className="font-heading text-2xl sm:text-3xl font-bold text-foreground"
          >
            Frequently Asked Questions — <span className="text-gradient-sacred">Kailash Mandir Agra</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl mx-auto">
            Authoritative answers in English &amp; Hindi about Twin Shivlings heritage, daily Aarti timings, online Rudrabhishek booking, and Agra Sikandra directions.
          </p>
        </div>

        <article className="rounded-2xl border border-gold/30 bg-card/95 p-4 sm:p-6 shadow-md">
          <Accordion type="single" collapsible defaultValue="faq-0" className="w-full space-y-2">
            {faqs.map((item, idx) => (
              <AccordionItem
                key={item.question}
                value={`faq-${idx}`}
                className="rounded-xl border border-border/60 bg-background/60 px-4"
              >
                <AccordionTrigger className="text-left hover:no-underline py-3.5 gap-3">
                  <div className="space-y-0.5 pr-2">
                    <p className="font-heading font-semibold text-sm sm:text-base text-foreground">
                      {item.question}
                    </p>
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-300/90">
                      {item.hindiQuestion}
                    </p>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pb-4 space-y-2.5 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                  <p className="text-foreground/90">{item.answer}</p>
                  <p className="rounded-lg bg-amber-500/5 border border-amber-500/20 px-3 py-2 text-foreground/85">
                    {item.hindiAnswer}
                  </p>
                  {item.linkHref && (
                    <Link
                      to={item.linkHref}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-1"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {item.linkLabel || "Learn More"}
                    </Link>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <footer className="mt-5 pt-4 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
            <address className="not-italic flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>
                Shri Kailash Mahadev Mandir, Kailash Gate, Yamuna Bank, Sikandra, Agra, UP 282007 (27.2381° N, 77.9356° E)
              </span>
            </address>
            <div className="flex items-center gap-3 shrink-0">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                <time dateTime="04:00">4:00 AM</time> – <time dateTime="21:30">9:30 PM</time> IST
              </span>
              <Link to="/knowledge" className="inline-flex items-center gap-1 text-primary font-semibold hover:underline">
                <BookOpen className="h-3.5 w-3.5" /> Full Knowledge Hub
              </Link>
            </div>
          </footer>
        </article>
      </div>
    </section>
  );
};

export default TempleAeoFaqSection;
