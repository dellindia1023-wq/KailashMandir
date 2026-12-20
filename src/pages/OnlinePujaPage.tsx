import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Radio, Sparkles } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import VirtualSanctumDarshan from "@/components/darshan/VirtualSanctumDarshan";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface OnlinePujaPageProps {
  embedded?: boolean;
}

const OnlinePujaPage = ({ embedded = false }: OnlinePujaPageProps) => {
  const sanctumStage = (
    <div className="space-y-6">
      {/* Compact Divine Sanctum Title Strip */}
      <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-500/25 bg-gradient-to-r from-[#2c0e18]/90 via-[#3b1320]/85 to-[#2c0e18]/90 px-4 py-3 sm:px-5 sm:py-3.5 text-white shadow-lg">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/30 text-[10px] sm:text-xs">
              <Sparkles className="h-3 w-3 mr-1 text-amber-300" />
              Sanctum Garbhagriha Seva
            </Badge>
            <span className="text-[11px] text-amber-200/80">हर हर महादेव · Sikandra, Agra</span>
          </div>
          <h1 className="font-heading text-lg sm:text-2xl font-bold text-white leading-tight">
            Online Puja, Abhishek &amp; Divya Aarti
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link to={embedded ? "/dashboard/live-darshan" : "/live-darshan"}>
            <Button
              size="sm"
              variant="outline"
              className="h-9 rounded-xl border-amber-400/35 bg-white/10 hover:bg-white/20 text-amber-100 text-xs"
            >
              <Radio className="h-3.5 w-3.5 mr-1 text-rose-400" />
              Live Darshan
            </Button>
          </Link>
          <Link to={embedded ? "/dashboard/pujas" : "/pujas"}>
            <Button
              size="sm"
              className="h-9 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-95 text-white text-xs shadow-md"
            >
              <BookOpen className="h-3.5 w-3.5 mr-1" />
              Book Pandit Puja
              <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Interactive Multi-Deity Virtual Sanctum */}
      <VirtualSanctumDarshan />
    </div>
  );

  if (embedded) {
    return <div className="py-1">{sanctumStage}</div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#120408]">
      <SEOHead
        title="Online Puja, Virtual Abhishek & Divya Aarti | Kailash Mahadev Mandir Agra"
        description="Perform virtual Jal & Panchamrit Abhishek, Belpatra, Pushp Arpan, rotating Aarti, Ghanti & Damru seva for Baba Kailash Mahadev Twin Shivlings, Maa Laxmi, Ganesh Ji & Hanuman Ji."
        canonical="/online-puja"
        breadcrumbLabel="Online Puja & Abhishek"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Online Puja & Virtual Abhishek — Kailash Mahadev Temple Agra",
          url: "https://kailashmahadev.in/online-puja",
          description:
            "Interactive digital sanctum experience for devotees of Shri Kailash Mahadev Mandir, Sikandra, Agra.",
        }}
      />
      <Header />
      <main className="flex-1 pt-24 sm:pt-28 pb-24 sm:pb-16 px-3 sm:px-6 bg-gradient-to-b from-[#16050a] via-[#210912] to-[#120408]">
        <div className="container mx-auto max-w-5xl">{sanctumStage}</div>
      </main>
      <Footer />
    </div>
  );
};

export default OnlinePujaPage;
