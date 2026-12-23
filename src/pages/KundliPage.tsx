import { useMemo, useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import PageHeroBanner from "@/components/PageHeroBanner";
import shivaLingam from "@/assets/gallery/shivling-chandan.jpg";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, Clock, Download, MapPin, Share2, Sparkles, Star, Sun } from "lucide-react";
import NorthIndianChartSvg from "@/components/kundli/NorthIndianChartSvg";
import {
  generateVedicKundli,
  KUNDLI_CITY_PRESETS,
  type VedicKundliChart,
} from "@/lib/vedicKundli";
import { generateKundliPdf } from "@/lib/generateKundliPdf";
import { shareContentOrCard } from "@/lib/shareUtils";
import { toast } from "sonner";

const KundliPage = () => {
  const [name, setName] = useState("Shiva Bhakt");
  const [birthDate, setBirthDate] = useState("1998-08-15");
  const [birthTime, setBirthTime] = useState("06:30");
  const [selectedCity, setSelectedCity] = useState("Agra");
  const [customLat, setCustomLat] = useState("27.1767");
  const [customLng, setCustomLng] = useState("78.0081");

  const activePreset = useMemo(
    () => KUNDLI_CITY_PRESETS.find((c) => c.name === selectedCity) || KUNDLI_CITY_PRESETS[0],
    [selectedCity]
  );

  const chart: VedicKundliChart = useMemo(() => {
    const lat = Number(customLat) || activePreset.lat;
    const lng = Number(customLng) || activePreset.lng;
    return generateVedicKundli({
      name,
      birthDate,
      birthTime,
      birthPlace: `${activePreset.name}, ${activePreset.state}`,
      lat,
      lng,
    });
  }, [activePreset, birthDate, birthTime, customLat, customLng, name]);

  const handleCityChange = (cityName: string) => {
    setSelectedCity(cityName);
    const preset = KUNDLI_CITY_PRESETS.find((c) => c.name === cityName);
    if (preset) {
      setCustomLat(String(preset.lat));
      setCustomLng(String(preset.lng));
    }
  };

  const handleDownloadPdf = () => {
    generateKundliPdf({
      title: `Vedic Janam Kundli — ${chart.name}`,
      birthName: chart.name,
      birthDate: chart.birthDate,
      birthTime: chart.birthTime,
      birthPlace: chart.birthPlace,
      kundliData: {
        lagna: `${chart.lagnaName} (${chart.lagnaDegree})`,
        rashi: chart.moonRashi,
        nakshatra: `${chart.moonNakshatra} (Pada ${chart.moonPada})`,
        sunSign: chart.sunRashi,
        ayanamsa: `Lahiri ${chart.ayanamsaDeg}`,
        planets: chart.planets.map((p) => ({
          name: p.planet,
          sign: p.rashiName,
          house: p.house,
          degree: p.degreeInSign,
        })),
        summary: chart.remedialShivaSuggestion,
      },
    });
    toast.success("Vedic Kundli PDF downloaded!");
  };

  const handleShareKundli = async () => {
    await shareContentOrCard({
      title: `Vedic Janam Kundli — ${chart.name}`,
      text: `ॐ श्री गणेशाय नमः 🙏\nJanam Kundli Summary (${chart.name}):\n• Lagna: ${chart.lagnaName} (${chart.lagnaDegree})\n• Janma Rashi: ${chart.moonRashi}\n• Nakshatra: ${chart.moonNakshatra} (Pada ${chart.moonPada})\n\nGenerate yours free on Kailash Mahadev Mandir Agra:`,
      url: "https://kailashmahadev.in/kundli",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Free Vedic Janam Kundli & North Indian Lagna Chart | Kailash Mahadev Agra"
        description="Calculate accurate Lahiri Ayanamsa Vedic Kundli, Lagna, Moon Rashi, Nakshatra Pada, Navagraha Degrees & Vimshottari Dasha online from Shri Kailash Mahadev Mandir Agra."
        canonical="/kundli"
        breadcrumbLabel="Vedic Kundli"
      />
      <Header />
      <main>
        <PageHeroBanner
          image={shivaLingam}
          title="Vedic"
          highlight="Janam Kundli"
          subtitle="Accurate Lahiri Ayanamsa Lagna Chart, Moon Rashi, Nakshatra & Vimshottari Dasha Calculation"
          mantra="ॐ श्री गणेशाय नमः"
          badge={
            <Badge className="bg-amber-500/20 text-amber-200 border-amber-400/40 text-xs px-3 py-1">
              Sidereal Astronomy Engine · North Indian Chart
            </Badge>
          }
        />

        <section className="py-8 md:py-14 bg-gradient-to-b from-amber-50/50 via-background to-muted/40 dark:from-[#160509] dark:via-background dark:to-[#120407]">
          <div className="container mx-auto px-4 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Birth Details Form */}
              <Card className="lg:col-span-5 border-2 border-gold/30 shadow-xl">
                <CardHeader className="bg-gradient-to-r from-maroon-dark to-maroon text-amber-100 rounded-t-xl">
                  <CardTitle className="font-heading text-lg flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-gold" />
                    Enter Birth Details (जन्म विवरण)
                  </CardTitle>
                  <CardDescription className="text-amber-100/80 text-xs">
                    All calculations run live in your browser using Sidereal Lahiri Ayanamsa.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="space-y-1.5">
                    <Label>Devotee Full Name</Label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter Full Name"
                      className="h-11"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-primary" /> Date of Birth
                      </Label>
                      <Input
                        type="date"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="h-11"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-primary" /> Time of Birth (IST)
                      </Label>
                      <Input
                        type="time"
                        value={birthTime}
                        onChange={(e) => setBirthTime(e.target.value)}
                        className="h-11"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-primary" /> Birth City
                    </Label>
                    <Select value={selectedCity} onValueChange={handleCityChange}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {KUNDLI_CITY_PRESETS.map((city) => (
                          <SelectItem key={city.name} value={city.name}>
                            {city.name}, {city.state}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Latitude</Label>
                      <Input
                        value={customLat}
                        onChange={(e) => setCustomLat(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Longitude</Label>
                      <Input
                        value={customLng}
                        onChange={(e) => setCustomLng(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <Button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="bg-gradient-saffron text-primary-foreground h-11"
                    >
                      <Download className="h-4 w-4 mr-1.5" /> Download PDF
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleShareKundli()}
                      className="border-gold/50 h-11"
                    >
                      <Share2 className="h-4 w-4 mr-1.5" /> Share Summary
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* North Indian Diamond Lagna Chart + Core Highlights */}
              <div className="lg:col-span-7 space-y-5">
                <Card className="border-2 border-gold/30 shadow-xl p-5 space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-gold/30 bg-muted/40 p-3">
                      <p className="text-[11px] text-muted-foreground">Lagna (Ascendant)</p>
                      <p className="font-heading font-bold text-sm text-primary mt-0.5">{chart.lagnaName}</p>
                      <p className="text-[11px] text-muted-foreground">{chart.lagnaDegree}</p>
                    </div>
                    <div className="rounded-xl border border-gold/30 bg-muted/40 p-3">
                      <p className="text-[11px] text-muted-foreground">Janma Rashi (Moon)</p>
                      <p className="font-heading font-bold text-sm text-foreground mt-0.5">{chart.moonRashi}</p>
                    </div>
                    <div className="rounded-xl border border-gold/30 bg-muted/40 p-3">
                      <p className="text-[11px] text-muted-foreground">Nakshatra &amp; Pada</p>
                      <p className="font-heading font-bold text-sm text-foreground mt-0.5">{chart.moonNakshatra}</p>
                      <p className="text-[11px] text-muted-foreground">Pada {chart.moonPada}</p>
                    </div>
                    <div className="rounded-xl border border-gold/30 bg-muted/40 p-3">
                      <p className="text-[11px] text-muted-foreground">Ayanamsa (Lahiri)</p>
                      <p className="font-heading font-bold text-sm text-foreground mt-0.5">{chart.ayanamsaDeg}</p>
                      <p className="text-[11px] text-muted-foreground">{chart.sunRashi.split(" ")[0]}</p>
                    </div>
                  </div>

                  <NorthIndianChartSvg lagnaIndex={chart.lagnaIndex} houses={chart.houses} />

                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs sm:text-sm text-foreground flex items-start gap-2.5">
                    <Star className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-primary">Mandir Upay &amp; Puja Suggestion: </span>
                      {chart.remedialShivaSuggestion}
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            {/* Navagraha Planetary Degrees & Vimshottari Mahadasha */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-7 border-gold/25">
                <CardHeader>
                  <CardTitle className="font-heading text-lg flex items-center gap-2">
                    <Sun className="h-5 w-5 text-amber-500" />
                    Planetary Positions (ग्रह स्थिति)
                  </CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3">Planet</th>
                        <th className="py-2 pr-3">Rashi (Sign)</th>
                        <th className="py-2 pr-3">Degree</th>
                        <th className="py-2 pr-3">House</th>
                        <th className="py-2">Nakshatra (Pada)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chart.planets.map((p) => (
                        <tr key={p.abbr} className="border-b border-border/50">
                          <td className="py-2.5 pr-3 font-semibold">{p.planet}</td>
                          <td className="py-2.5 pr-3">{p.rashiName}</td>
                          <td className="py-2.5 pr-3 font-mono text-xs">{p.degreeInSign}</td>
                          <td className="py-2.5 pr-3">House {p.house}</td>
                          <td className="py-2.5">
                            {p.nakshatra} (P{p.pada})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              <Card className="lg:col-span-5 border-gold/25">
                <CardHeader>
                  <CardTitle className="font-heading text-lg">
                    Vimshottari Mahadasha Timeline
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {chart.dashaTimeline.map((d) => (
                    <div
                      key={`${d.lord}-${d.startYear}`}
                      className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between text-xs sm:text-sm ${
                        d.isCurrent
                          ? "border-amber-500/60 bg-amber-500/15 font-semibold"
                          : "border-border/60 bg-muted/20"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {d.lord} Mahadasha
                        {d.isCurrent && (
                          <Badge className="bg-amber-500 text-slate-950 text-[10px] px-1.5 py-0">
                            Active
                          </Badge>
                        )}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {d.startYear} – {d.endYear} ({d.years}y)
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default KundliPage;
