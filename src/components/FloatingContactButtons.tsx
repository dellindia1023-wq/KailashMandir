import { Instagram, MessageCircle } from "lucide-react";
import { useInRouterContext, useLocation } from "react-router-dom";
import { SOCIAL_LINKS } from "@/constants/seo";
import { getTempleWhatsAppChannelUrl } from "@/lib/shareUtils";

const whatsappLink = `https://wa.me/918859692841?text=${encodeURIComponent("🙏 नमस्कार! मैं Kailash Mahadev Temple Agra से संपर्क करना चाहता हूँ।")}`;

const HIDDEN_ROUTES = ["/online-puja", "/abhishek", "/dashboard/online-puja", "/panchang"];

const FloatingContactButtonsView = () => (
  <div className="fixed bottom-20 right-4 z-[60] flex flex-col gap-2 sm:bottom-6">
    <a
      href={getTempleWhatsAppChannelUrl()}
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Join Mandir WhatsApp Channel"
      title="Join Mandir WhatsApp Channel"
      className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-700 text-white shadow-lg transition-transform duration-200 hover:scale-105"
    >
      <MessageCircle className="h-5 w-5" />
    </a>

    <a
      href={whatsappLink}
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Contact on WhatsApp"
      title="Contact on WhatsApp"
      className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-600 text-white shadow-lg transition-transform duration-200 hover:scale-105"
    >
      <MessageCircle className="h-5 w-5" />
    </a>

    <a
      href={SOCIAL_LINKS.instagram}
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Open Instagram"
      title="Open Instagram"
      className="flex h-12 w-12 items-center justify-center rounded-full border border-pink-500/20 bg-gradient-to-br from-pink-600 via-purple-600 to-orange-500 text-white shadow-lg transition-transform duration-200 hover:scale-105"
    >
      <Instagram className="h-5 w-5" />
    </a>
  </div>
);

const FloatingContactButtonsRouterAware = () => {
  const { pathname } = useLocation();
  if (HIDDEN_ROUTES.some((route) => pathname.startsWith(route))) {
    return null;
  }
  return <FloatingContactButtonsView />;
};

const FloatingContactButtons = () => {
  const inRouter = useInRouterContext();
  return inRouter ? <FloatingContactButtonsRouterAware /> : <FloatingContactButtonsView />;
};

export default FloatingContactButtons;
