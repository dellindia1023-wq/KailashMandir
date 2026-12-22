import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Navigation,
  Loader2,
  Flame,
  Heart,
  Calendar,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  DEFAULT_CONTACT_SETTINGS,
  fetchContactPageSettings,
  submitContactInquiry,
  type ContactDeskCard,
  type ContactPageSettings,
} from "@/lib/contactPageContent";

interface ContactProps {
  settings?: ContactPageSettings;
}

const DESK_ICON_MAP = {
  Flame,
  Navigation,
  Heart,
  Phone,
  Calendar,
};

const Contact = ({ settings: propSettings }: ContactProps) => {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<ContactPageSettings>(
    propSettings || DEFAULT_CONTACT_SETTINGS
  );
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    inquiryType: "General Darshan",
    subject: "",
    message: "",
  });
  const [sending, setSending] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);

  useEffect(() => {
    if (propSettings) {
      setSettings(propSettings);
      return;
    }
    let active = true;
    void fetchContactPageSettings().then((cfg) => {
      if (active) setSettings(cfg);
    });
    return () => {
      active = false;
    };
  }, [propSettings]);

  const contactInfo = [
    { icon: MapPin, title: t("contact.templeAddress") || "Temple Address", details: settings.address_lines },
    { icon: Phone, title: t("contact.contactNumbers") || "Contact Numbers", details: settings.phone_numbers },
    { icon: Mail, title: t("contact.emailAddress") || "Email Address", details: settings.email_addresses },
    { icon: Clock, title: t("contact.templeHours") || "Temple Darshan Hours", details: settings.timings_lines },
  ];

  const primaryPhoneHref = (() => {
    const raw = (settings.phone_numbers[0] || "+918859692841").replace(/[^+\d]/g, "");
    return `tel:${raw || "+918859692841"}`;
  })();

  const whatsappHref = `https://wa.me/${(settings.whatsapp_number || "918859692841").replace(/\D/g, "")}?text=${encodeURIComponent(
    "Har Har Mahadev 🙏 I would like guidance regarding Kailash Mahadev Mandir, Agra."
  )}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      toast.error("Please fill in Name, Email, and Message");
      return;
    }
    setSending(true);
    try {
      await submitContactInquiry({
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        inquiryType: formData.inquiryType,
        subject: formData.subject,
        message: formData.message,
      });
      setSubmittedOk(true);
      toast.success("Har Har Mahadev! Your message has been received by the Temple Office. 🙏");
      setFormData({
        name: "",
        phone: "",
        email: "",
        inquiryType: "General Darshan",
        subject: "",
        message: "",
      });
    } catch (err: any) {
      toast.error(err?.message || "Could not send message right now. Please try calling helpline.");
    } finally {
      setSending(false);
    }
  };

  const handleGetDirections = () => {
    window.open(settings.maps_directions_url, "_blank", "noopener,noreferrer");
  };

  return (
    <section id="contact" className="relative py-12 md:py-20 bg-gradient-to-b from-amber-50/70 via-background to-muted/60 dark:from-[#1b080c] dark:via-background dark:to-[#13060a] temple-pattern overflow-hidden">
      <div className="container mx-auto px-4 relative z-10 space-y-10 md:space-y-14">
        {/* Sacred Devotional Header */}
        <div className="text-center max-w-3xl mx-auto">
          <Badge className="mb-3 md:mb-4 bg-gradient-to-r from-amber-500/15 to-orange-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35 px-4 py-1">
            <Sparkles className="h-3.5 w-3.5 mr-1.5 text-amber-500" />
            {settings.section_badge}
          </Badge>
          <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-3 md:mb-4">
            {settings.section_title}{" "}
            <span className="text-gradient-sacred">{settings.section_highlight}</span>
          </h2>
          <p className="text-muted-foreground text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
            {settings.section_subtitle}
          </p>

          {settings.sacred_quote && (
            <div className="mt-6 inline-block rounded-2xl border border-gold/35 bg-gradient-to-r from-maroon-dark/95 via-maroon/95 to-amber-950/95 px-5 py-3 shadow-lg text-amber-100">
              <p className="font-heading text-xs sm:text-sm tracking-wide">
                {settings.sacred_quote}
              </p>
            </div>
          )}
        </div>

        {/* Devotional Pilgrim Helpdesk Cards */}
        {settings.desk_cards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
            {settings.desk_cards.map((desk: ContactDeskCard, idx: number) => {
              const IconComp = DESK_ICON_MAP[desk.icon] || Flame;
              return (
                <Card
                  key={`${desk.title}-${idx}`}
                  className="group border-gold/30 bg-card/95 backdrop-blur-sm hover:border-primary/50 hover:shadow-xl transition-all duration-300"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-saffron flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
                        <IconComp className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <h3 className="font-heading font-bold text-base text-foreground">
                          {desk.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
                          {desk.desc}
                        </p>
                      </div>
                    </div>
                    <Link to={desk.actionUrl || "/pujas"} className="inline-flex">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full justify-between border-gold/40 hover:bg-primary/10 hover:text-primary"
                      >
                        <span>{desk.actionLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Main 3-Column Sanctum Contact Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-stretch">
          {/* Contact Info Cards + Quick Helpline Actions */}
          <div className="lg:col-span-4 space-y-3 md:space-y-4 flex flex-col justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 md:gap-3.5">
              {contactInfo.map((item) => (
                <Card
                  key={item.title}
                  className="border-gold/25 bg-card/95 hover:border-gold/55 hover:shadow-md transition-all"
                >
                  <CardContent className="p-3.5 md:p-4 flex items-start gap-3.5">
                    <div className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-gradient-saffron flex items-center justify-center flex-shrink-0 shadow">
                      <item.icon className="h-4 w-4 md:h-5 md:w-5 text-primary-foreground" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-heading font-semibold text-foreground text-sm md:text-base mb-1">
                        {item.title}
                      </h4>
                      {item.details.map((detail, idx) => (
                        <p key={idx} className="text-xs md:text-sm text-muted-foreground break-words">
                          {detail}
                        </p>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 pt-1">
              <Button
                className="w-full bg-gradient-saffron hover:opacity-95 text-primary-foreground shadow-md h-11"
                onClick={handleGetDirections}
              >
                <Navigation className="h-4 w-4 mr-2" />
                {t("common.getDirections") || "Get Google Maps Directions"}
              </Button>
              <div className="grid grid-cols-2 gap-2.5">
                <a href={primaryPhoneHref} className="block">
                  <Button variant="outline" className="w-full border-gold/40 h-10 text-xs sm:text-sm">
                    <Phone className="h-3.5 w-3.5 mr-1.5 text-primary" />
                    Call Temple
                  </Button>
                </a>
                <a href={whatsappHref} target="_blank" rel="noreferrer noopener" className="block">
                  <Button variant="outline" className="w-full border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 h-10 text-xs sm:text-sm">
                    <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
                    WhatsApp
                  </Button>
                </a>
              </div>
            </div>
          </div>

          {/* Interactive Yamuna Bank Map Card */}
          <div className="lg:col-span-4">
            <Card className="h-full overflow-hidden border-2 border-gold/30 shadow-xl flex flex-col">
              <div className="bg-gradient-to-r from-maroon-dark to-maroon text-amber-100 px-4 py-2.5 flex items-center justify-between text-xs border-b border-gold/25">
                <span className="font-heading font-semibold flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-gold" />
                  {settings.temple_name}
                </span>
                <span className="text-[11px] text-amber-200/90">Sikandra · Yamuna Bank</span>
              </div>
              <div className="flex-1 min-h-[280px] md:min-h-[340px] bg-muted">
                <iframe
                  src={settings.maps_embed_url}
                  width="100%"
                  height="100%"
                  style={{ border: 0, minHeight: "320px" }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={settings.temple_name}
                  className="w-full h-full transition-all duration-500"
                />
              </div>
            </Card>
          </div>

          {/* Sacred Sankalp & Inquiry Form */}
          <div className="lg:col-span-4">
            <Card className="h-full border-2 border-gold/35 shadow-xl bg-card/95 backdrop-blur-sm overflow-hidden flex flex-col">
              <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-700 text-white px-5 py-3.5">
                <p className="text-[10px] uppercase tracking-[0.18em] text-amber-100 font-semibold">
                  🙏 Devotee Helpdesk · Direct to Temple Office
                </p>
                <h3 className="font-heading font-bold text-lg md:text-xl">
                  {t("contact.sendUsMessage") || "Write to Temple Trust"}
                </h3>
              </div>

              <CardContent className="p-5 flex-1 flex flex-col justify-between">
                {submittedOk && (
                  <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      Message logged with Temple Administration! You can send another inquiry below or reach us on WhatsApp.
                    </span>
                  </div>
                )}

                <form className="space-y-3.5" onSubmit={handleSubmit}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      placeholder={t("contact.yourName") || "Devotee Name *"}
                      className="bg-background h-11"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                    <Input
                      placeholder={t("contact.phoneNumber") || "Phone / WhatsApp"}
                      className="bg-background h-11"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  <Input
                    type="email"
                    placeholder={t("contact.emailPlaceholder") || "Email Address *"}
                    className="bg-background h-11"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Select
                      value={formData.inquiryType}
                      onValueChange={(val) => setFormData({ ...formData, inquiryType: val })}
                    >
                      <SelectTrigger className="bg-background h-11">
                        <SelectValue placeholder="Inquiry Topic" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="General Darshan">General Darshan</SelectItem>
                        <SelectItem value="Puja Booking">Puja &amp; Rudrabhishek</SelectItem>
                        <SelectItem value="Temple Tour">Agra Temple Tour</SelectItem>
                        <SelectItem value="Donation Support">Seva &amp; Donation</SelectItem>
                        <SelectItem value="Volunteer Seva">Volunteer Registration</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      placeholder={t("contact.subject") || "Subject (Optional)"}
                      className="bg-background h-11"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    />
                  </div>
                  <Textarea
                    placeholder={t("contact.yourMessage") || "Write your message, preferred date, or yatra query... *"}
                    rows={4}
                    className="bg-background resize-none"
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    required
                  />
                  <Button
                    type="submit"
                    className="w-full bg-gradient-saffron hover:opacity-95 text-primary-foreground h-11 font-semibold shadow-md active:scale-[0.98]"
                    disabled={sending}
                  >
                    {sending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        {t("common.sending") || "Sending..."}
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4 mr-2" />
                        {t("common.sendMessage") || "Send to Temple Office"}
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
