import Header from "@/components/Header";
import SEOHead from "@/components/SEOHead";
import VirtualSanctumDarshan from "@/components/darshan/VirtualSanctumDarshan";

interface OnlinePujaPageProps {
  embedded?: boolean;
}

const OnlinePujaPage = ({ embedded = false }: OnlinePujaPageProps) => {
  if (embedded) {
    return (
      <div className="-m-4 sm:-m-6 lg:-m-8">
        <VirtualSanctumDarshan fullScreenMode dashboardEmbedded />
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full bg-amber-50 dark:bg-[#120408] flex flex-col transition-colors">
      <SEOHead
        title="Online Puja, 14-Step Vedic Abhishek & Divya Aarti | Kailash Mahadev Mandir Agra"
        description="Perform full-screen 14-step Vedic Abhishek (Jal, Doodh, Dahi, Ghee, Shahad, Sharkara, Ganga Jal), Divya Shringar (Itra, Chandan, Lal Chandan, Bilvapatra, Pushpa Mala), Prashad & Maha Aarti."
        canonical="/online-puja"
        breadcrumbLabel="Online Puja & Abhishek"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Online Puja & 14-Step Vedic Abhishek — Kailash Mahadev Temple Agra",
          url: "https://kailashmahadev.in/online-puja",
          description:
            "Interactive full-screen digital sanctum experience for devotees of Shri Kailash Mahadev Mandir, Sikandra, Agra.",
        }}
      />
      <div className="hidden md:block">
        <Header />
      </div>
      <main className="flex-1 w-full h-dvh md:pt-20 overflow-hidden">
        <VirtualSanctumDarshan fullScreenMode />
      </main>
    </div>
  );
};

export default OnlinePujaPage;
