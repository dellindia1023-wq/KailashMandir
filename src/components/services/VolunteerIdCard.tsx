import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, ExternalLink, FileDown, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type {
  TempleServiceRequest,
  VolunteerCardAccent,
  VolunteerCardSettings,
} from "@/lib/templeServices";

interface VolunteerIdCardProps {
  volunteer: TempleServiceRequest;
  settings: VolunteerCardSettings;
  showActions?: boolean;
}

const ACCENT_THEMES: Record<
  VolunteerCardAccent,
  { headerBg: string; border: string; pill: string; accentText: string }
> = {
  maroon_gold: {
    headerBg: "from-[#4A0E0E] via-[#681818] to-[#3B0B0B]",
    border: "border-[#D4AF37]/60",
    pill: "bg-[#D4AF37] text-[#2A0808]",
    accentText: "text-[#8B1E1E]",
  },
  saffron_sacred: {
    headerBg: "from-[#9A3412] via-[#C2410C] to-[#7C2D12]",
    border: "border-[#F59E0B]/60",
    pill: "bg-[#FBBF24] text-[#451A03]",
    accentText: "text-[#C2410C]",
  },
  emerald_seva: {
    headerBg: "from-[#064E3B] via-[#065F46] to-[#022C22]",
    border: "border-[#34D399]/60",
    pill: "bg-[#6EE7B7] text-[#022C22]",
    accentText: "text-[#065F46]",
  },
};

function getInitials(name: string): string {
  return (name || "V")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function VolunteerIdCard({
  volunteer,
  settings,
  showActions = true,
}: VolunteerIdCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [downloadingType, setDownloadingType] = useState<"png" | "pdf" | null>(null);

  const theme = ACCENT_THEMES[settings.card_accent] || ACCENT_THEMES.maroon_gold;
  const cardNumber = volunteer.card_number || volunteer.details?.card_number || volunteer.id;
  const sevaRole =
    volunteer.assigned_seva_role ||
    volunteer.details?.assigned_seva_role ||
    volunteer.offering_title ||
    "Temple Seva Volunteer";
  const photoUrl = volunteer.photo_url || volunteer.details?.photo_url || null;
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://kailashmahadev.in";
  const verifyPath = `/verify-volunteer/${encodeURIComponent(cardNumber)}`;
  const verifyUrl = `${origin}${verifyPath}`;

  const isCardActive = volunteer.status === "approved" && Boolean(volunteer.card_enabled);

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setDownloadingType("png");
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const link = document.createElement("a");
      link.download = `${cardNumber}-volunteer-id.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast.success("Volunteer ID Card PNG downloaded!");
    } catch (err) {
      console.error("Failed to export Volunteer ID PNG:", err);
      toast.error("Failed to generate PNG image");
    } finally {
      setDownloadingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!cardRef.current) return;
    setDownloadingType("pdf");
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [96, 152],
      });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      pdf.addImage(imgData, "PNG", 0, Math.max(0, (152 - pdfH) / 2), pdfW, pdfH);
      pdf.save(`${cardNumber}-volunteer-id.pdf`);
      toast.success("Volunteer ID Card PDF downloaded!");
    } catch (err) {
      console.error("Failed to export Volunteer ID PDF:", err);
      toast.error("Failed to generate PDF ID Card");
    } finally {
      setDownloadingType(null);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Official Printable / Downloadable Temple Seva ID Card */}
      <div
        ref={cardRef}
        className={`relative w-full max-w-[370px] rounded-2xl border-2 ${theme.border} bg-white text-slate-900 shadow-xl overflow-hidden select-none`}
      >
        {/* Top Temple Crest Header */}
        <div className={`relative bg-gradient-to-br ${theme.headerBg} px-5 pt-4 pb-10 text-white`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-[#3B0B0B] flex items-center justify-center font-heading text-lg font-bold shadow">
                ॐ
              </div>
              <div className="min-w-0">
                <p className="font-heading font-bold text-sm tracking-wide leading-tight truncate">
                  {settings.temple_name}
                </p>
                <p className="text-[10px] text-amber-100/85 leading-tight truncate">
                  {settings.temple_subtitle}
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${theme.pill}`}
            >
              SEVA ID
            </span>
          </div>
          <p className="mt-2.5 text-center text-[10px] uppercase tracking-[0.2em] text-amber-200/90 font-semibold">
            Official Temple Volunteer Pass
          </p>
        </div>

        {/* Circular Volunteer Photo */}
        <div className="relative -mt-8 flex justify-center">
          <div className="h-24 w-24 rounded-full border-4 border-white bg-gradient-to-br from-amber-100 to-orange-100 shadow-lg overflow-hidden flex items-center justify-center">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={volunteer.full_name}
                crossOrigin="anonymous"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className={`font-heading text-2xl font-bold ${theme.accentText}`}>
                {getInitials(volunteer.full_name)}
              </span>
            )}
          </div>
        </div>

        {/* Identity & Role */}
        <div className="px-5 pt-2.5 pb-4 text-center space-y-1.5">
          <h3 className="font-heading text-xl font-bold text-slate-900 leading-snug">
            {volunteer.full_name}
          </h3>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-0.5 text-xs font-semibold text-amber-900">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            {sevaRole}
          </div>
          <p className="font-mono text-xs font-semibold tracking-wider text-slate-600 pt-0.5">
            ID: {cardNumber}
          </p>
        </div>

        {/* Metadata Grid */}
        <div className="mx-5 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 grid grid-cols-2 gap-y-2 gap-x-3 text-left text-[11px]">
          <div>
            <span className="block text-[9px] uppercase tracking-wider text-slate-400">
              Availability
            </span>
            <span className="font-semibold text-slate-800 line-clamp-1">
              {volunteer.details?.availability || "Scheduled Seva"}
            </span>
          </div>
          <div>
            <span className="block text-[9px] uppercase tracking-wider text-slate-400">
              Card Status
            </span>
            <span
              className={`font-bold ${isCardActive ? "text-emerald-700" : "text-amber-700"}`}
            >
              {isCardActive ? "Verified Active" : volunteer.status.toUpperCase()}
            </span>
          </div>
          <div>
            <span className="block text-[9px] uppercase tracking-wider text-slate-400">
              Valid From
            </span>
            <span className="font-medium text-slate-800">
              {volunteer.valid_from || volunteer.created_at?.slice(0, 10) || "Issued"}
            </span>
          </div>
          <div>
            <span className="block text-[9px] uppercase tracking-wider text-slate-400">
              Valid Until
            </span>
            <span className="font-medium text-slate-800">
              {volunteer.valid_until || "Lifetime Seva"}
            </span>
          </div>
        </div>

        {/* QR Code & Authorized Signatory Footer */}
        <div className="px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg border border-slate-200 bg-white">
              <QRCodeSVG value={verifyUrl} size={64} level="M" />
            </div>
            <div className="text-[10px] leading-tight text-slate-500 max-w-[115px]">
              <span className="block font-semibold text-slate-700">Scan to Verify</span>
              Live Temple Registry Check
            </div>
          </div>

          <div className="text-right">
            <p className="font-heading text-xs font-bold text-slate-900">
              {settings.signatory_name}
            </p>
            <p className="text-[10px] text-slate-500">{settings.signatory_title}</p>
            <p className="text-[9px] text-slate-400 mt-0.5">{settings.issuing_authority}</p>
          </div>
        </div>

        {/* Micro Helpline & Terms Band */}
        <div className="bg-slate-900 text-amber-100/85 px-4 py-2 text-[9px] flex items-center justify-between gap-2">
          <span className="truncate">{settings.terms_note}</span>
          <span className="font-semibold text-amber-300 shrink-0">{settings.helpline_phone}</span>
        </div>
      </div>

      {/* Download & Verify Actions */}
      {showActions && (
        <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-[370px]">
          <Button
            type="button"
            size="sm"
            disabled={!isCardActive || downloadingType !== null}
            onClick={() => void handleDownloadPng()}
            className="bg-gradient-saffron text-primary-foreground"
          >
            {downloadingType === "png" ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-1.5" />
            )}
            Download PNG
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!isCardActive || downloadingType !== null}
            onClick={() => void handleDownloadPdf()}
          >
            {downloadingType === "pdf" ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4 mr-1.5" />
            )}
            Download PDF
          </Button>
          <Link to={verifyPath}>
            <Button type="button" size="sm" variant="secondary">
              <ExternalLink className="h-4 w-4 mr-1.5" />
              Verify Live
            </Button>
          </Link>
          {!isCardActive && (
            <Badge variant="outline" className="w-full justify-center py-1 text-xs text-amber-700 border-amber-300">
              Download unlocks automatically once Temple Admin approves &amp; enables this Seva Card
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
