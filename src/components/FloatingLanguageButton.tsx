import { useLanguage } from "@/contexts/LanguageContext";
import { Globe } from "lucide-react";
import { useInRouterContext, useLocation } from "react-router-dom";

const HIDDEN_ROUTES = ["/online-puja", "/abhishek", "/dashboard/online-puja", "/panchang"];

const FloatingLanguageButtonView = () => {
  const { language, setLanguage } = useLanguage();

  return (
    <button
      translate="no"
      onClick={() => setLanguage(language === "en" ? "hi" : "en")}
      className="notranslate fixed bottom-20 left-4 z-40 lg:hidden flex items-center gap-1.5 px-3 py-2 rounded-full bg-primary text-primary-foreground shadow-lg hover:opacity-90 transition-opacity"
      title={language === "en" ? "Translate to Hindi (Google Translate)" : "Switch to English"}
    >
      <Globe className="h-4 w-4" />
      <span className="text-xs font-bold">{language === "en" ? "हिं" : "EN"}</span>
    </button>
  );
};

const FloatingLanguageButtonRouterAware = () => {
  const { pathname } = useLocation();
  if (HIDDEN_ROUTES.some((route) => pathname.startsWith(route))) {
    return null;
  }
  return <FloatingLanguageButtonView />;
};

const FloatingLanguageButton = () => {
  const inRouter = useInRouterContext();
  return inRouter ? <FloatingLanguageButtonRouterAware /> : <FloatingLanguageButtonView />;
};

export default FloatingLanguageButton;
