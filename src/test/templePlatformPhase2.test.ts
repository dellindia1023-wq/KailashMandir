import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "fs";
import path from "path";
import { getAgraDailyPanchang } from "@/lib/panchang";
import {
  FALLBACK_AARTI_TIMINGS,
  getUpcomingShivaFestivalsFallback,
  HERITAGE_YEARS_FALLBACK,
} from "@/lib/sanctumDefaults";
import { mergeProfileWithAuthDefaults } from "@/lib/devoteeProfile";
import { createFestivalDarshanPass, isDarshanPassExpired } from "@/lib/sevaPlatform";
import { DEFAULT_SEED_YATRA_ITEMS } from "@/lib/yatraGuide";
import { DEFAULT_SANCTUM_SETTINGS, DEFAULT_TEMPLE_DEITIES } from "@/lib/sanctumDeities";
import { isConfirmedDonationStatus } from "@/pages/user/UserDashboardHome";
import { STRICT_STEP_DURATION_SECONDS, VEDIC_RITUAL_STEPS } from "@/lib/vedicRitualSteps";
import { resolveTargetsForPhoto } from "@/components/darshan/AspectLockedStage";
import {
  DEFAULT_NOTIFICATION_RULES,
  renderNotificationTemplate,
} from "@/lib/templeNotifications";
import {
  clearOptionalEndpointMissing,
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";
import {
  getSadhanaStats,
  incrementJapaBead,
  recordDailySadhanaCompletion,
} from "@/lib/sadhanaStreak";
import { buildTempleAeoFaqs } from "@/components/TempleAeoFaqSection";

describe("Phase 2 Spiritual-Tech Platform Guarantees", () => {
  it("provides instant future Shiva festival fallbacks with no expired dates", () => {
    const todayStr = new Date().toISOString().split("T")[0];
    const events = getUpcomingShivaFestivalsFallback(3);
    expect(events.length).toBeGreaterThan(0);
    for (const ev of events) {
      expect(ev.start_date >= todayStr).toBe(true);
    }
  });

  it("provides complete fallback Aarti schedule for zero-freeze countdowns", () => {
    expect(FALLBACK_AARTI_TIMINGS.length).toBeGreaterThanOrEqual(4);
    expect(FALLBACK_AARTI_TIMINGS.some((a) => a.name.includes("Mangla"))).toBe(true);
    expect(FALLBACK_AARTI_TIMINGS.some((a) => a.name.includes("Sandhya"))).toBe(true);
  });

  it("maintains consistent 500+ heritage fallback stat", () => {
    expect(HERITAGE_YEARS_FALLBACK).toBe(500);
  });

  it("computes 100% dynamic Agra Panchang including Samvat, Maas, Yoga, Sunrise/Sunset & Muhurat", () => {
    const winter = getAgraDailyPanchang(new Date("2026-12-20T06:00:00Z"));
    const summer = getAgraDailyPanchang(new Date("2026-06-21T06:00:00Z"));

    expect(winter.vikramSamvat).toBe(2083);
    expect(winter.hinduMaas).toBeTruthy();
    expect(winter.yoga).toBeTruthy();
    expect(winter.abhijitMuhurat).toContain("PM");
    expect(winter.pradoshKaal).toContain("PM");
    // Agra winter sunset (~5:30 PM) vs summer sunset (~7:00 PM) differ dynamically
    expect(winter.sunrise).not.toBe(summer.sunrise);
    expect(winter.sunset).not.toBe(summer.sunset);
  });

  it("supports Admin Festival Override merged dynamically into Agra Panchang", () => {
    const today = getAgraDailyPanchang();
    const withOverride = getAgraDailyPanchang(new Date(), {
      override_date: today.dateIso,
      festival_note: "Shravan Somwar Special",
      special_muhurat: "6:30 PM Rudrabhishek",
      is_active: true,
    });
    expect(withOverride.adminFestivalNote).toBe("Shravan Somwar Special");
    expect(withOverride.adminSpecialMuhurat).toBe("6:30 PM Rudrabhishek");
  });

  it("enforces booking-locked QR Darshan Pass creation and expiry after Puja date", async () => {
    expect(isDarshanPassExpired("2020-01-01")).toBe(true);
    expect(isDarshanPassExpired("2099-12-31")).toBe(false);

    await expect(
      createFestivalDarshanPass({
        userId: "u-1",
        bookingId: "",
        devoteeName: "Raghav",
        festivalName: "Rudrabhishek",
        visitDate: "2099-12-31",
        timeSlot: "07:00 AM",
        devoteeCount: 2,
      })
    ).rejects.toThrow();

    await expect(
      createFestivalDarshanPass({
        userId: "u-1",
        bookingId: "bk-1",
        devoteeName: "Raghav",
        festivalName: "Rudrabhishek",
        visitDate: "2020-01-01",
        timeSlot: "07:00 AM",
        devoteeCount: 2,
      })
    ).rejects.toThrow();
  });

  it("seeds authentic Sikandra/Agra Yatra Guide entries", () => {
    expect(DEFAULT_SEED_YATRA_ITEMS.length).toBeGreaterThanOrEqual(5);
    expect(DEFAULT_SEED_YATRA_ITEMS.some((i) => i.title.includes("Sikandra"))).toBe(true);
    expect(DEFAULT_SEED_YATRA_ITEMS.some((i) => i.title.includes("Agra Cantt"))).toBe(true);
  });

  it("merges nakshatra, family_members, and sankalp_wish in Devotee profile", () => {
    const merged = mergeProfileWithAuthDefaults(
      {
        full_name: "Priyanshu Gautam",
        gotra: "Bharadwaj",
        nakshatra: "Rohini",
        family_members: "Parents & Sister",
        sankalp_wish: "Family harmony & health",
      },
      null
    );
    expect(merged.nakshatra).toBe("Rohini");
    expect(merged.family_members).toBe("Parents & Sister");
    expect(merged.sankalp_wish).toBe("Family harmony & health");
  });

  it("contains zero 80G tax-exemption claims in receipts, navbar, and translations", () => {
    const root = process.cwd();
    const filesToCheck = [
      "src/lib/generateReceipt.ts",
      "src/components/Header.tsx",
      "src/translations/en.ts",
      "src/translations/hi.ts",
      "src/components/DigitalSevaReceiptModal.tsx",
    ];
    for (const relPath of filesToCheck) {
      const content = readFileSync(path.join(root, relPath), "utf8");
      expect(content).not.toMatch(/\b80G\b/i);
    }
  });

  it("includes CMS-ready multi-deity shrines and auto-playing Sanctum audio defaults", () => {
    const slugs = DEFAULT_TEMPLE_DEITIES.map((d) => d.slug);
    expect(slugs).toContain("kailash-mahadev");
    expect(slugs).toContain("maa-laxmi");
    expect(slugs).toContain("ganesh-ji");
    expect(slugs).toContain("hanuman-ji");

    for (const deity of DEFAULT_TEMPLE_DEITIES) {
      expect(deity.left_target_x).toBeGreaterThan(0);
      expect(deity.left_target_x).toBeLessThanOrEqual(1);
      expect(deity.left_target_y).toBeGreaterThan(0);
      expect(deity.left_target_y).toBeLessThanOrEqual(1);
    }

    expect(DEFAULT_SANCTUM_SETTINGS.auto_play_audio).toBe(true);
    expect(DEFAULT_SANCTUM_SETTINGS.daily_darshan_heading).toBeTruthy();
  });

  it("configures PWA manifest with dedicated any and maskable safe-zone icons", () => {
    const root = process.cwd();
    const manifest = JSON.parse(readFileSync(path.join(root, "public/manifest.json"), "utf8"));
    const icons: Array<{ src: string; purpose?: string }> = manifest.icons || [];

    expect(icons.some((i) => i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
    expect(icons.some((i) => i.purpose === "any maskable")).toBe(false);

    const maskablePath = path.join(root, "public/icons/icon-maskable-512x512.png");
    expect(existsSync(maskablePath)).toBe(true);
    expect(statSync(maskablePath).size).toBeGreaterThan(1000);
  });

  it("counts contributions only after confirmed final payment and places Abhishek / Aarti between Darshan and Pujas in mobile nav", () => {
    expect(isConfirmedDonationStatus("completed")).toBe(true);
    expect(isConfirmedDonationStatus("paid")).toBe(true);
    expect(isConfirmedDonationStatus("verified")).toBe(true);
    expect(isConfirmedDonationStatus("captured")).toBe(true);
    expect(isConfirmedDonationStatus("pending")).toBe(false);
    expect(isConfirmedDonationStatus("failed")).toBe(false);
    expect(isConfirmedDonationStatus("cancelled")).toBe(false);
    expect(isConfirmedDonationStatus(null)).toBe(false);

    const root = process.cwd();
    const bottomNavSrc = readFileSync(path.join(root, "src/components/MobileBottomNav.tsx"), "utf8");
    expect(bottomNavSrc).toContain('"/pujas"');
    expect(bottomNavSrc).toContain('"/live-darshan"');
    expect(bottomNavSrc).toContain('"/online-puja"');
    expect(bottomNavSrc).toContain('useLanguage');
    expect(bottomNavSrc).toContain('"/admin"');
    expect(bottomNavSrc).toContain('"/priest"');
    expect(bottomNavSrc).toContain('"/dashboard"');
    expect(bottomNavSrc).toContain('"/auth"');
    expect(bottomNavSrc).not.toContain('"/donate"');
  });

  it("enforces the complete 14-step 15-second Vedic ritual sequence, keyframes, and full-screen layout", () => {
    expect(STRICT_STEP_DURATION_SECONDS).toBe(15);
    expect(VEDIC_RITUAL_STEPS).toHaveLength(14);
    expect(VEDIC_RITUAL_STEPS.map((s) => s.shortLabel)).toEqual([
      "Jal Snan",
      "Doodh",
      "Dahi",
      "Ghee",
      "Shahad",
      "Sharkara",
      "Ganga Jal",
      "Itra",
      "Chandan",
      "Lal Chandan",
      "Bilvapatra",
      "Pushpa Mala",
      "Prashad",
      "Maha Aarti",
    ]);

    for (const step of VEDIC_RITUAL_STEPS) {
      expect(step.durationSeconds).toBe(15);
      expect(step.sanskritMantra.length).toBeGreaterThan(10);
      expect(step.chantSpeechText.length).toBeGreaterThan(10);
      expect(step.acoustic.chimeNotesHz.length).toBeGreaterThanOrEqual(3);
    }
    expect(VEDIC_RITUAL_STEPS[13].acoustic.accompanyInstruments).toBe(true);

    const root = process.cwd();
    const cssSrc = readFileSync(path.join(root, "src/index.css"), "utf8");
    expect(cssSrc).toContain("@keyframes ghanta-swing");
    expect(cssSrc).toContain("@keyframes damru-shake");
    expect(cssSrc).toContain(".animate-ghanta-swing");
    expect(cssSrc).toContain(".animate-damru-shake");

    const onlinePujaSrc = readFileSync(path.join(root, "src/pages/OnlinePujaPage.tsx"), "utf8");
    expect(onlinePujaSrc).toContain("min-h-dvh w-full");

    // Verify exact calibrated Twin-Shivling targeting & zero intrusive toast popups
    const abhishekTargets = resolveTargetsForPhoto(null, "/images/sanctum/twin-shivling-abhishek.jpg");
    const shringarTargets = resolveTargetsForPhoto(null, "/images/sanctum/twin-shivling-shringar.jpg");
    expect(abhishekTargets.leftX).toBeCloseTo(0.255, 2);
    expect(abhishekTargets.rightX).toBeCloseTo(0.705, 2);
    expect(shringarTargets.leftX).toBeCloseTo(0.315, 2);
    expect(shringarTargets.rightX).toBeCloseTo(0.645, 2);

    const modalSrc = readFileSync(path.join(root, "src/components/darshan/TwinShivlingAbhishekModal.tsx"), "utf8");
    const sanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    const liveDarshanSrc = readFileSync(path.join(root, "src/components/LiveDarshan.tsx"), "utf8");
    expect(modalSrc).not.toContain("toast.success");
    expect(modalSrc).not.toContain("toast.info");
    expect(sanctumSrc).not.toContain("toast.success");
    expect(modalSrc).toContain("Exit Darshan");
    expect(modalSrc).toContain("Return to Darshan");
    expect(sanctumSrc).toContain("Back to Darshan");
    expect(sanctumSrc).toContain("snap-x snap-mandatory");
    expect(sanctumSrc).toContain("snap-y snap-mandatory overflow-y-scroll no-scrollbar");
    expect(sanctumSrc).toContain("AspectLockedStage");
    expect(sanctumSrc).toContain("from-black/65 via-transparent to-black/85");
    expect(sanctumSrc).toContain("RealisticPujaCanvas");
    expect(liveDarshanSrc).toContain("simple ?");

    const headerSrc = readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
    expect(headerSrc).toContain('href: "/online-puja", isRoute: true');
  });

  it("separates /live-darshan from Online Puja, scopes audio strictly to Online Puja route, and updates v7 filled PWA push assets", () => {
    const root = process.cwd();
    const liveDarshanPageSrc = readFileSync(path.join(root, "src/pages/LiveDarshanPage.tsx"), "utf8");
    expect(liveDarshanPageSrc).not.toContain("<VirtualSanctumDarshan");
    expect(liveDarshanPageSrc).toContain("LiveDarshan simple");

    const sanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(sanctumSrc).toContain("stopAllSanctumAudio");
    expect(sanctumSrc).toContain("step_audio_urls");
    expect(sanctumSrc).toContain("isOnlinePujaPathname");

    const aspectStageSrc = readFileSync(path.join(root, "src/components/darshan/AspectLockedStage.tsx"), "utf8");
    expect(aspectStageSrc).toContain("perspective(1100px) translateZ(10px)");

    const manifestSrc = readFileSync(path.join(root, "public/manifest.json"), "utf8");
    expect(manifestSrc).toContain("?v=7");

    const swSrc = readFileSync(path.join(root, "public/sw.js"), "utf8");
    expect(swSrc).toContain('self.addEventListener("push"');
    expect(swSrc).toContain('self.addEventListener("notificationclick"');
  });

  it("provides dynamic role-based notification rules and template rendering for devotees, priests, and admins", () => {
    const ruleKeys = DEFAULT_NOTIFICATION_RULES.map((r) => r.rule_key);
    expect(ruleKeys).toContain("daily_online_puja");
    expect(ruleKeys).toContain("darshan_live_started");
    expect(ruleKeys).toContain("priest_assigned_priest");
    expect(ruleKeys).toContain("puja_booked_devotee");
    expect(ruleKeys).toContain("puja_completed_devotee");
    expect(ruleKeys).toContain("donation_confirmed");

    const priestRule = DEFAULT_NOTIFICATION_RULES.find((r) => r.rule_key === "priest_assigned_priest")!;
    expect(priestRule.target_role).toBe("priest");
    const rendered = renderNotificationTemplate(priestRule.body_template, {
      puja_name: "Mahashivratri Rudrabhishek",
      booking_date: "2026-12-22",
    });
    expect(rendered).toContain("Mahashivratri Rudrabhishek");
    expect(rendered).toContain("2026-12-22");
  });

  it("uses subtle hover-reveal side buttons, 10s+ Ghanta/Damru playback, and suppresses repeated 404 optional-table polls", () => {
    const root = process.cwd();
    const sanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(sanctumSrc).toContain("cursor-pointer opacity-75 hover:opacity-100");
    expect(sanctumSrc).toContain("playGhantaBellAudio(10500)");
    expect(sanctumSrc).toContain("playDamruBeatAudio(10500)");

    clearOptionalEndpointMissing("table:test_404_check");
    expect(isOptionalEndpointMissing("table:test_404_check")).toBe(false);
    expect(markOptionalEndpointMissingIf404("table:test_404_check", { status: 404 })).toBe(true);
    expect(isOptionalEndpointMissing("table:test_404_check")).toBe(true);
    clearOptionalEndpointMissing("table:test_404_check");
  });

  it("tracks LocalStorage Sadhana Streak & 108-bead Japa counter, wires Shankh + Quick 2-Min + Ashirwad card, and serves full GEO/AEO/SSR bot routes", () => {
    localStorage.clear();
    expect(getSadhanaStats().streakDays).toBe(0);
    const afterRitual = recordDailySadhanaCompletion();
    expect(afterRitual.streakDays).toBe(1);
    expect(afterRitual.totalRituals).toBe(1);

    let lastRes = incrementJapaBead();
    expect(lastRes.stats.japaCount).toBe(1);
    for (let i = 1; i < 107; i++) {
      lastRes = incrementJapaBead();
    }
    expect(lastRes.stats.japaCount).toBe(107);
    const malaDone = incrementJapaBead();
    expect(malaDone.malaCompleted).toBe(true);
    expect(malaDone.stats.japaCount).toBe(0);
    expect(malaDone.stats.completedJapaMalas).toBe(1);

    const faqs = buildTempleAeoFaqs([]);
    expect(faqs.length).toBeGreaterThanOrEqual(4);
    expect(faqs.some((f) => f.answer.includes("Maharishi Parashuram"))).toBe(true);
    expect(faqs.some((f) => f.answer.includes("Rudrabhishek"))).toBe(true);

    const root = process.cwd();
    const sanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(sanctumSrc).toContain("playShankhAudio");
    expect(sanctumSrc).toContain("VEDIC PUJA (14 Steps)");
    expect(sanctumSrc).toContain("RadhaKeliStyleMalaModal");
    expect(sanctumSrc).toContain("9:16 Card");
    expect(sanctumSrc).not.toContain("quick2m");

    const malaSrc = readFileSync(path.join(root, "src/components/darshan/RadhaKeliStyleMalaModal.tsx"), "utf8");
    expect(malaSrc).toContain("Digital 108 Rudraksha Mala Japa");
    expect(malaSrc).toContain("SHIVA_JAPA_MANTRAS");

    const robotsSrc = readFileSync(path.join(root, "public/robots.txt"), "utf8");
    expect(robotsSrc).toContain("Allow: /online-puja");
    expect(robotsSrc).toContain("User-agent: OAI-SearchBot");
    expect(robotsSrc).toContain("User-agent: GPTBot");
    expect(robotsSrc).toContain("User-agent: Google-Extended");
    expect(robotsSrc).toContain("User-agent: PerplexityBot");
    expect(robotsSrc).toContain("User-agent: ClaudeBot");

    const vercelSrc = readFileSync(path.join(root, "vercel.json"), "utf8");
    expect(vercelSrc).toContain("/api/meta?type=home");
    expect(vercelSrc).toContain("/api/meta?type=online-puja");
    expect(vercelSrc).toContain("/api/llms");
  });

  it("stops Sanctum audio off-page or when other media plays, supports per-deity audio, and removes 2D cartoon kalash", () => {
    const root = process.cwd();
    const sanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(sanctumSrc).toContain("BACKGROUND_AUDIO_AUTO_STOP_MS");
    expect(sanctumSrc).toContain("km:other-audio-play");
    expect(sanctumSrc).toContain('document.addEventListener("visibilitychange"');
    expect(sanctumSrc).toContain('document.addEventListener("play", onDocumentMediaPlay, true)');
    expect(sanctumSrc).not.toContain('loop preload="auto"');

    const routeCacheSrc = readFileSync(path.join(root, "src/components/RouteCache.tsx"), "utf8");
    expect(routeCacheSrc).toContain("isMediaLiveRoute");
    expect(routeCacheSrc).toContain("/online-puja");

    const adminSanctumSrc = readFileSync(path.join(root, "src/components/admin/AdminSanctumManager.tsx"), "utf8");
    expect(adminSanctumSrc).toContain("deityAudioTitle");
    expect(adminSanctumSrc).toContain("Upload Deity MP3");

    const realisticCanvasSrc = readFileSync(path.join(root, "src/components/darshan/RealisticPujaCanvas.tsx"), "utf8");
    expect(realisticCanvasSrc).toContain("/assets/puja/rose-petal.png");
    expect(realisticCanvasSrc).toContain("/assets/puja/marigold-flower.png");
    expect(realisticCanvasSrc).toContain("/assets/puja/pushpa-mala.png");
    expect(realisticCanvasSrc).toContain("/assets/puja/single-mala.png");
    expect(realisticCanvasSrc).toContain("/assets/puja/bilvapatra.png");
    expect(realisticCanvasSrc).toContain("shadowBlur = 6");
    expect(realisticCanvasSrc).not.toContain("animate-seva-kalash");
  });

  it("wires Google Website Translator, CMS Contact page, subscriber confirmation email, and geometric devotee progression", async () => {
    const root = process.cwd();
    const {
      computeGeometricProgressionOffset,
      GEOMETRIC_BASE_START,
      GEOMETRIC_EPOCH_MS,
      GEOMETRIC_STAGE_INTERVAL_DAYS,
    } = await import("@/hooks/useVisitorCounter");

    const day0 = computeGeometricProgressionOffset(GEOMETRIC_EPOCH_MS);
    const day7 = computeGeometricProgressionOffset(
      GEOMETRIC_EPOCH_MS + GEOMETRIC_STAGE_INTERVAL_DAYS * 86400000
    );
    const day14 = computeGeometricProgressionOffset(
      GEOMETRIC_EPOCH_MS + 2 * GEOMETRIC_STAGE_INTERVAL_DAYS * 86400000
    );
    expect(GEOMETRIC_BASE_START).toBe(100);
    expect(day0.currentTerm).toBe(100);
    expect(day7.currentTerm).toBe(200);
    expect(day14.currentTerm).toBe(400);

    const langCtxSrc = readFileSync(path.join(root, "src/contexts/LanguageContext.tsx"), "utf8");
    expect(langCtxSrc).toContain("translate.google.com/translate_a/element.js");
    expect(langCtxSrc).toContain("goog-te-combo");
    expect(langCtxSrc).toContain("googtrans");

    const cssSrc = readFileSync(path.join(root, "src/index.css"), "utf8");
    expect(cssSrc).toContain("goog-te-banner-frame");

    const contactSrc = readFileSync(path.join(root, "src/components/Contact.tsx"), "utf8");
    const contactPageSrc = readFileSync(path.join(root, "src/pages/ContactPage.tsx"), "utf8");
    const adminContactSrc = readFileSync(path.join(root, "src/pages/admin/AdminContactPage.tsx"), "utf8");
    expect(contactSrc).toContain("submitContactInquiry");
    expect(contactSrc).toContain("fetchContactPageSettings");
    expect(contactPageSrc).toContain("fetchContactPageSettings");
    expect(adminContactSrc).toContain("saveContactPageSettings");
    expect(adminContactSrc).toContain("fetchContactMessagesAdmin");

    const newsletterEdgeSrc = readFileSync(
      path.join(root, "supabase/functions/send-newsletter-email/index.ts"),
      "utf8"
    );
    expect(newsletterEdgeSrc).toContain("You Have Subscribed");
    expect(newsletterEdgeSrc).toContain("contact_confirmation");
  });

  it("verifies transparent puja PNG assets, 108-bead mala, SadhanaLeaderboard, Agra Panchang deduplication, Kundli math & WhatsApp OTP", async () => {
    const root = process.cwd();
    const { existsSync } = await import("node:fs");
    expect(existsSync(path.join(root, "public/assets/puja/rose-petal.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/marigold-flower.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/pushpa-mala.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/single-mala.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/bilvapatra.png"))).toBe(true);

    // 1. Agra Panchang Paksha deduplication & astronomy-engine live calculation
    const { formatPakshaTithi, getAgraDailyPanchang } = await import("@/lib/panchang");
    expect(formatPakshaTithi("Shukla Paksha", "Shukla Paksha Trayodashi")).toBe("Shukla Paksha Trayodashi");
    expect(formatPakshaTithi("Krishna Paksha", "Chaturdashi")).toBe("Krishna Paksha Chaturdashi");
    const todayPanchang = getAgraDailyPanchang(new Date("2026-12-21T06:00:00+05:30")); // Monday
    expect(todayPanchang.parv.isSomwar).toBe(true);
    expect(todayPanchang.parv.isParv).toBe(true);
    expect(todayPanchang.tithi).not.toMatch(/Paksha.*Paksha/i);

    // 2. Real Vedic Kundli engine
    const { generateVedicKundli } = await import("@/lib/vedicKundli");
    const chart = generateVedicKundli({
      name: "Test Sadhak",
      birthDate: "1998-08-15",
      birthTime: "06:30",
      birthPlace: "Agra",
      lat: 27.1767,
      lng: 78.0081,
    });
    expect(chart.planets).toHaveLength(9);
    expect(chart.dashaTimeline).toHaveLength(9);
    expect(chart.lagnaIndex).toBeGreaterThanOrEqual(0);
    expect(chart.lagnaIndex).toBeLessThan(12);

    // 3. Leaderboard geographic scopes & 108-bead Mala
    const { filterEntriesByScope, SEED_LEADERBOARD_ENTRIES } = await import("@/lib/sadhanaLeaderboard");
    const agraOnly = filterEntriesByScope(SEED_LEADERBOARD_ENTRIES, "agra", {
      city: "Agra",
      state: "Uttar Pradesh",
      country: "India",
    });
    expect(agraOnly.every((e) => e.city === "Agra")).toBe(true);

    const malaSrc = readFileSync(path.join(root, "src/components/darshan/RadhaKeliStyleMalaModal.tsx"), "utf8");
    expect(malaSrc).toContain("TOTAL_BEADS = 108");
    expect(malaSrc).toContain("MIN_CHANTS_INTERVAL_MS = 600");
    expect(malaSrc).toContain("360 / TOTAL_BEADS");

    const lbSrc = readFileSync(path.join(root, "src/components/darshan/SadhanaLeaderboard.tsx"), "utf8");
    expect(lbSrc).toContain("Agra (आगरा)");
    expect(lbSrc).toContain("Uttar Pradesh (उ.प्र.)");
    expect(lbSrc).toContain("India (भारत)");
    expect(lbSrc).toContain("Worldwide (विश्व)");
    expect(lbSrc).toContain("आपका स्थान:");

    // 4. WhatsApp OTP + Channel URL + Env Config + 9:16 Share Card wrap
    const waAuthSrc = readFileSync(path.join(root, "src/components/auth/WhatsAppAuthModal.tsx"), "utf8");
    expect(waAuthSrc).toContain("/api/auth/whatsapp/send-otp");
    expect(waAuthSrc).toContain("/api/auth/whatsapp/verify-otp");
    expect(waAuthSrc).toContain("+91");

    const envExSrc = readFileSync(path.join(root, ".env.example"), "utf8");
    expect(envExSrc).toContain("WHATSAPP_OTP_PROVIDER_URL");
    expect(envExSrc).toContain("WHATSAPP_API_KEY");
    expect(envExSrc).toContain("WHATSAPP_TEMPLATE_NAME");
    expect(envExSrc).toContain("NEXT_PUBLIC_WHATSAPP_CHANNEL_URL");

    const parvBannerSrc = readFileSync(path.join(root, "src/components/PanchangParvBanner.tsx"), "utf8");
    expect(parvBannerSrc).toContain("w-[90%] mx-auto px-3 py-1.5");
    expect(parvBannerSrc).toContain("break-words");
    expect(parvBannerSrc).not.toContain("whitespace-nowrap");
  });

  it("renders Pushp/Bilvapatra/Aarti ambient canvas above the Shivling stage, wraps Pushpa Mala around Shivlings, and merges dynamic CMS mantras/timers with 15s defaults", async () => {
    const root = process.cwd();
    const { mergeVedicStepsWithCms } = await import("@/lib/vedicRitualSteps");

    // Defaults remain 15s with original mantras when CMS overrides are empty
    const defaultMerged = mergeVedicStepsWithCms(null);
    expect(defaultMerged).toHaveLength(14);
    expect(defaultMerged.every((s) => s.durationSeconds === 15)).toBe(true);

    // Custom global default timer & per-step mantra/timer override from Admin CMS
    const customMerged = mergeVedicStepsWithCms({
      defaultStepDurationSeconds: 20,
      stepOverrides: {
        "1": {
          sanskritMantra: "ॐ नमः शिवाय कस्टम जल मंत्रम्॥",
          durationSeconds: 18,
        },
        "14": {
          durationSeconds: 30,
        },
      },
    });
    expect(customMerged[0].sanskritMantra).toBe("ॐ नमः शिवाय कस्टम जल मंत्रम्॥");
    expect(customMerged[0].durationSeconds).toBe(18);
    expect(customMerged[1].durationSeconds).toBe(20);
    expect(customMerged[1].sanskritMantra).toBe(VEDIC_RITUAL_STEPS[1].sanskritMantra);
    expect(customMerged[13].durationSeconds).toBe(30);

    const aspectStageSrc = readFileSync(path.join(root, "src/components/darshan/AspectLockedStage.tsx"), "utf8");
    expect(aspectStageSrc).toContain("z-30 overflow-hidden");
    expect(aspectStageSrc).toContain("translateZ(30px)");

    const realisticCanvasSrc = readFileSync(path.join(root, "src/components/darshan/RealisticPujaCanvas.tsx"), "utf8");
    expect(realisticCanvasSrc).toContain("drawWrappedFloralMala");
    expect(realisticCanvasSrc).not.toContain('alt="Sacred Pushpa Mala"');

    const adminSanctumSrc = readFileSync(path.join(root, "src/components/admin/AdminSanctumManager.tsx"), "utf8");
    expect(adminSanctumSrc).toContain("Manage 14 Step Mantras & Timers");
    expect(adminSanctumSrc).toContain("default-step-duration");
  });

  it("enforces complete Sri Mandir sanctum chrome, strict Mahadev-only 14-step toggle, 6-tab drawer, zero robotic TTS, and offline Agra Panchang calendar", async () => {
    const root = process.cwd();
    const {
      getAgraDailyPanchang,
      getMonthlyPanchangGrid,
      getUpcomingFestivals,
    } = await import("@/lib/panchang");
    const {
      SRI_MANDIR_TABS,
      DEFAULT_SRI_MANDIR_OFFERINGS,
    } = await import("@/lib/sriMandirOfferings");

    // 1. Offline Agra Panchang supports accurate Amanta/Purnimanta Maas, Samvatsara, Moonrise, Tithi/Nakshatra end times
    const dec24 = getAgraDailyPanchang(new Date("2026-12-24T06:00:00+05:30"));
    expect(dec24.cityLabel).toBe("Agra");
    expect(dec24.moonrise).toMatch(/AM|PM/);
    expect(dec24.moonset).toMatch(/AM|PM/);
    expect(dec24.yamagandaKaal).toMatch(/AM|PM/);
    expect(dec24.gulikaKaal).toMatch(/AM|PM/);
    expect(dec24.tithiEndTime).toBeTruthy();
    expect(dec24.lunarMaasHi).toBe("मार्गशीर्ष");
    expect(dec24.hinduMaasHi).toBe("पौष");
    expect(dec24.samvatsaraHi).toContain("पराभव");

    const jan19 = getAgraDailyPanchang(new Date("2027-01-19T06:00:00+05:30"));
    expect(jan19.hinduMaasHi).toBe("पौष");
    expect(jan19.tithiHiOnly).toBe("एकादशी");

    const grid = getMonthlyPanchangGrid(2026, 11, "agra");
    expect(grid).toHaveLength(31);
    const festivals = getUpcomingFestivals(new Date("2026-12-24T06:00:00+05:30"), "agra", {}, 90);
    expect(festivals.some((f) => f.category === "ekadashi")).toBe(true);
    expect(festivals.some((f) => f.category === "purnima")).toBe(true);

    // 2. Complete 6-tab Sri Mandir Offerings catalog + photo-realistic cutout PNG assets
    expect(SRI_MANDIR_TABS.map((t) => t.key)).toEqual([
      "phool",
      "vadya",
      "sajawat",
      "thali",
      "dhoop_deep",
      "samagri_bhog",
    ]);
    expect(DEFAULT_SRI_MANDIR_OFFERINGS.some((i) => i.title_hi === "छप्पन भोग")).toBe(true);
    expect(DEFAULT_SRI_MANDIR_OFFERINGS.some((i) => i.title_hi === "बिल्वपत्र" && i.deity_scope === "mahadev")).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/aarti-thali.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/shankh-icon.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/brass-bell-icon.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/chhappan-bhog.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/diya-icon.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/panchmukhi-diya.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/genda-mala.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/lotus-flower.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/rose-flower.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/chameli-flower.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/assets/puja/lajwanti-flower.png"))).toBe(true);
    expect(existsSync(path.join(root, "public/audio/shankh.ogg"))).toBe(true);
    expect(existsSync(path.join(root, "public/audio/bell.ogg"))).toBe(true);
    expect(existsSync(path.join(root, "public/audio/nagada.ogg"))).toBe(true);

    // 3. Zero robotic window.speechSynthesis TTS and zero sawtooth horn in Vedic audio engine
    const audioEngineSrc = readFileSync(path.join(root, "src/lib/vedicRitualAudio.ts"), "utf8");
    const playerJsSrc = readFileSync(path.join(root, "src/lib/VedicAudioPlayer.js"), "utf8");
    expect(audioEngineSrc).not.toContain("speechSynthesis");
    expect(audioEngineSrc).not.toContain("SpeechSynthesisUtterance");
    expect(audioEngineSrc).not.toContain('"sawtooth"');
    expect(playerJsSrc).toContain("मंत्र पाठ जारी है...");
    expect(existsSync(path.join(root, "AUDIO_FILES_NEEDED.md"))).toBe(true);

    // 4. Sanctum strict 14-step Mahadev separation, resilient SanctumAssetImage, draggable altar items & per-deity audio scoping
    const sanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(sanctumSrc).toContain("TempleSanctumChrome");
    expect(sanctumSrc).toContain("OrbitingAartiThali");
    expect(sanctumSrc).toContain("SriMandirBottomDrawer");
    expect(sanctumSrc).toContain("SanctumAssetImage");
    expect(sanctumSrc).toContain("isMahadevDeity &&");
    expect(sanctumSrc).toContain("आज का शुभ मंत्र • पुण्य कार्य");
    expect(sanctumSrc).toContain("मंदिर सेवा");
    expect(sanctumSrc).toContain("dragConstraintsRef={sanctumViewportRef}");
    expect(sanctumSrc).not.toContain("DEITY_AUDIO_DEFAULT_PATHS[");
    expect(sanctumSrc).toContain("SriMandirBottomDrawer");
    expect(sanctumSrc).toContain("isMahadevDeity &&");
    expect(sanctumSrc).toContain("आज का शुभ मंत्र • पुण्य कार्य");
    expect(sanctumSrc).toContain("मंदिर सेवा");

    const drawerSrc = readFileSync(path.join(root, "src/components/darshan/SriMandirBottomDrawer.tsx"), "utf8");
    expect(drawerSrc).toContain('bottom-[64px]');

    const appSrc = readFileSync(path.join(root, "src/App.tsx"), "utf8");
    expect(appSrc).toContain('path: "/panchang"');
  });

  it("supports 1..4 Multi-Vigraha Mala/Abhishek targeting, normalized Sanctum image rules, and full-width golden Chhatra", async () => {
    const root = process.cwd();
    const {
      buildVigrahaPresetTargets,
      resolveDimensionForAspect,
      SANCTUM_IMAGE_RULES,
    } = await import("@/lib/sanctumImageNormalizer");

    expect(SANCTUM_IMAGE_RULES.map((r) => r.id)).toEqual([
      "auto",
      "portrait_9_16",
      "shrine_4_5",
      "darbar_4_3",
    ]);

    const p3 = buildVigrahaPresetTargets(3);
    expect(p3).toHaveLength(3);
    const p4 = buildVigrahaPresetTargets(4);
    expect(p4).toHaveLength(4);

    // Wide photo auto-fits to 4:3 (1200x900) so side deities are never cropped
    expect(resolveDimensionForAspect(1600, 1000, "auto")).toEqual({
      width: 1200,
      height: 900,
      formatUsed: "darbar_4_3",
    });
    expect(resolveDimensionForAspect(1080, 1920, "auto")).toEqual({
      width: 900,
      height: 1600,
      formatUsed: "portrait_9_16",
    });

    const darbarTargets = resolveTargetsForPhoto(
      {
        id: "ram-darbar-1",
        slug: "ram-darbar",
        name: "Shri Ram Darbar",
        shrine_mode: "darshan_puja",
        vigraha_count: 3,
        vigraha_targets: [
          { x: 0.28, y: 0.36 },
          { x: 0.51, y: 0.33 },
          { x: 0.74, y: 0.37 },
        ],
        left_target_x: 0.28,
        left_target_y: 0.36,
        right_target_x: 0.74,
        right_target_y: 0.37,
        sort_order: 5,
        is_active: true,
      },
      "/images/sanctum/ram-darbar.jpg"
    );
    expect(darbarTargets.vigrahaCount).toBe(3);
    expect(darbarTargets.vigrahaTargets).toHaveLength(3);

    const realisticCanvasSrc = readFileSync(
      path.join(root, "src/components/darshan/RealisticPujaCanvas.tsx"),
      "utf8"
    );
    expect(realisticCanvasSrc).toContain("tgt.vigrahaTargets");
    expect(realisticCanvasSrc).toContain("minHorizGap");

    const adminSanctumSrc = readFileSync(
      path.join(root, "src/components/admin/AdminSanctumManager.tsx"),
      "utf8"
    );
    expect(adminSanctumSrc).toContain("Kitne Bhagwan Hain Frame Mein");
    expect(adminSanctumSrc).toContain("normalizeSanctumImageFile");

    const chromeSrc = readFileSync(
      path.join(root, "src/components/darshan/TempleSanctumChrome.tsx"),
      "utf8"
    );
    expect(chromeSrc).toContain('viewBox="0 0 1200 124"');
    expect(chromeSrc).not.toContain("max-w-[780px]");

    // Verify inward-oriented 3/4 Sri Mandir Aarti Thali (no upside-down flip), zero CSS maskComposite canvas bug, and auto-start 14-step engine
    const thaliSrc = readFileSync(
      path.join(root, "src/components/darshan/OrbitingAartiThali.tsx"),
      "utf8"
    );
    expect(thaliSrc).toContain("rotateX(50deg)");
    expect(thaliSrc).not.toContain("rotate(180deg)");
    expect(thaliSrc).toContain("kundan:");
    expect(thaliSrc).toContain("silver:");

    const aspectStageSrc = readFileSync(
      path.join(root, "src/components/darshan/AspectLockedStage.tsx"),
      "utf8"
    );
    expect(aspectStageSrc).not.toContain("WebkitMaskComposite");
    expect(aspectStageSrc).not.toContain("maskComposite");

    const vSanctumSrc = readFileSync(
      path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"),
      "utf8"
    );
    expect(vSanctumSrc).toContain("mountedRef.current = true");
    expect(vSanctumSrc).toContain("startVedicStep(activeStepIndex)");

    expect(realisticCanvasSrc).toContain("scaleX(-1)");
    // Guard against Temporal Dead Zone (TDZ) ReferenceError & negative dt -> NaN curAlpha gradient crash
    expect(realisticCanvasSrc.indexOf("const deityScale = Math.min(w, h);")).toBeLessThan(
      realisticCanvasSrc.indexOf("const targetPoints = rawTargets.map(")
    );
    expect(realisticCanvasSrc).toContain("Math.max(0.01, Math.min(48, now - lastTime))");
    expect(realisticCanvasSrc).toContain("const lifeRatio = Math.max(0, Math.min(1, p.life / Math.max(1, p.maxLife)))");

    const {
      getUpcomingFestivals,
    } = await import("@/lib/panchang");
    const fullYearFestivals = getUpcomingFestivals(new Date("2026-01-01T06:00:00+05:30"), "agra", {}, 365);
    expect(fullYearFestivals.some((f) => f.titleEn.includes("Mahashivratri"))).toBe(true);
    expect(fullYearFestivals.some((f) => f.titleEn.includes("Diwali"))).toBe(true);

    const panchangPageSrc = readFileSync(path.join(root, "src/pages/PanchangPage.tsx"), "utf8");
    expect(panchangPageSrc).toContain('aria-label="Select Year"');
    expect(panchangPageSrc).toContain('aria-label="Jump to Specific Date"');
  });

  it("wires 12-Rashi Rashifal API, zero /panchang floating overlaps, CMS Vigrah Title banner, centered non-blur Deepak & site-wide /panchang links", async () => {
    const root = process.cwd();
    const { RASHI_LIST, fetchDailyRashifalForSign } = await import("@/lib/rashifal");
    const { resolveVigrahTitleMeta } = await import("@/lib/sanctumDeities");

    // 1. Multi-year (2025-2030+) Agra Panchang calculation consistency
    const dec25_2026 = getAgraDailyPanchang(new Date("2026-12-25T06:00:00+05:30"));
    expect(dec25_2026.cityLabel).toBe("Agra");
    expect(dec25_2026.hinduMaasHi).toBe("पौष");
    expect(dec25_2026.pakshaHi).toBe("कृष्ण पक्ष");
    expect(dec25_2026.tithiHiOnly).toBe("द्वितीया");

    const y2030 = getAgraDailyPanchang(new Date("2030-05-15T06:00:00+05:30"));
    expect(y2030.yearNumber).toBe(2030);
    expect(y2030.sunrise).toMatch(/AM/);

    // 2. 12-Rashi Rashifal engine & /api/rashifal proxy
    expect(RASHI_LIST).toHaveLength(12);
    const sampleRashi = await fetchDailyRashifalForSign("aries", dec25_2026);
    expect(sampleRashi.hiName).toBe("मेष");
    expect(sampleRashi.luckyColorHi).toBeTruthy();
    expect(sampleRashi.luckyTimeHi).toBe(dec25_2026.abhijitMuhurat);

    const communityApiSrc = readFileSync(path.join(root, "api/community.ts"), "utf8");
    expect(communityApiSrc).toContain("horoscope-app-api.vercel.app");

    // 3. Zero floating widget overlaps on /panchang
    const floatContactSrc = readFileSync(path.join(root, "src/components/FloatingContactButtons.tsx"), "utf8");
    const floatLangSrc = readFileSync(path.join(root, "src/components/FloatingLanguageButton.tsx"), "utf8");
    expect(floatContactSrc).toContain('"/panchang"');
    expect(floatLangSrc).toContain('"/panchang"');

    const panchangPageSrc = readFileSync(path.join(root, "src/pages/PanchangPage.tsx"), "utf8");
    expect(panchangPageSrc).toContain("pb-28");
    expect(panchangPageSrc).toContain("panchang-daily-rashifal");

    // 4. Dynamic CMS Vigrah Title & top Panchang ribbon placement
    const defaultMeta = resolveVigrahTitleMeta(DEFAULT_TEMPLE_DEITIES[0]);
    expect(defaultMeta.title).toContain("श्री कैलाश महादेव");
    const customMeta = resolveVigrahTitleMeta({
      ...DEFAULT_TEMPLE_DEITIES[0],
      vigrah_title: "॥ विशेष श्रावण दर्शन ॥",
      vigrah_subtitle: "हर हर महादेव",
    });
    expect(customMeta.title).toBe("॥ विशेष श्रावण दर्शन ॥");

    const vSanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(vSanctumSrc).toContain("resolveVigrahTitleMeta(activeDeity)");
    expect(vSanctumSrc.indexOf("panchang.ribbonLineHi")).toBeLessThan(
      vSanctumSrc.indexOf("✨ 14-चरण वैदिक अभिषेक")
    );

    const adminSanctumSrc = readFileSync(path.join(root, "src/components/admin/AdminSanctumManager.tsx"), "utf8");
    expect(adminSanctumSrc).toContain("Vigrah Title");

    // 5. Center-aligned w-14 h-14 Akhand Deepak & zero blurry grey/white smoke over deities
    const canvasSrc = readFileSync(path.join(root, "src/components/darshan/RealisticPujaCanvas.tsx"), "utf8");
    expect(canvasSrc).not.toContain('kind: "smoke"');
    expect(canvasSrc).toContain("w-14 h-14 sm:w-16 sm:h-16");
    expect(canvasSrc).toContain("left-1/2 -translate-x-1/2");

    // 6. Site-wide /panchang links across Header, Footer, Explore, & Services
    const headerSrc = readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
    const footerSrc = readFileSync(path.join(root, "src/components/Footer.tsx"), "utf8");
    const indexSrc = readFileSync(path.join(root, "src/pages/Index.tsx"), "utf8");
    const mobileHomeSrc = readFileSync(path.join(root, "src/components/MobileHomeCards.tsx"), "utf8");
    const userDashSrc = readFileSync(path.join(root, "src/pages/user/UserDashboardHome.tsx"), "utf8");

    expect(headerSrc).toContain('href: "/panchang"');
    expect(footerSrc).toContain('href: "/panchang"');
    expect(indexSrc).toContain('href: "/panchang"');
    expect(mobileHomeSrc).toContain('href: "/panchang"');
    expect(userDashSrc).toContain('to: "/panchang"');
  });

  it("enforces single WhatsApp button, scrollable mobile nav, bilingual Panchang, Admin reschedule, Enterprise Inventory & Dealer role isolation, and Sign Up before Sign In", async () => {
    const root = process.cwd();
    const { readFileSync, existsSync } = await import("node:fs");

    // 1. Single WhatsApp floating contact button
    const floatSrc = readFileSync(path.join(root, "src/components/FloatingContactButtons.tsx"), "utf8");
    expect((floatSrc.match(/<a\b/g) || []).length).toBe(2); // 1 WhatsApp + 1 Instagram

    // 2. Scrollable Mobile Menu Sheet & Devotee Sidebar Panchang Link
    const headerSrc = readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
    expect(headerSrc).toContain("overflow-y-auto");
    const userSidebarSrc = readFileSync(path.join(root, "src/components/layouts/UserSidebar.tsx"), "utf8");
    expect(userSidebarSrc).toContain("/dashboard/panchang");

    // 3. Bilingual EN/HI Panchang + Vigrah mobile/PWA placement + Desktop Responsive Panchang + Full-Year Vrats
    const panchangPageSrc = readFileSync(path.join(root, "src/pages/PanchangPage.tsx"), "utf8");
    expect(panchangPageSrc).toContain("useLanguage");
    expect(panchangPageSrc).toContain("lg:grid-cols-12");
    expect(headerSrc).toContain("notranslate");
    expect(headerSrc).toContain('t("nav.onlinePuja")');
    expect(panchangPageSrc).toContain("ribbonLineEn" in (await import("@/lib/panchang")).getAgraDailyPanchang() ? "isHindi" : "missing");
    const full2026Fests = (await import("@/lib/panchang")).getUpcomingFestivals(new Date("2026-01-01T06:00:00+05:30"), "agra", undefined, 364);
    expect(full2026Fests.length).toBeGreaterThanOrEqual(75);
    expect(full2026Fests.some((f) => f.category === "ekadashi")).toBe(true);
    expect(full2026Fests.some((f) => f.category === "amavasya")).toBe(true);
    expect(full2026Fests.some((f) => f.category === "purnima")).toBe(true);
    expect(full2026Fests.some((f) => f.category === "chaturthi")).toBe(true);
    const vSanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(vSanctumSrc).toContain("md:hidden");
    expect(vSanctumSrc).toContain("panchang.ribbonLineEn");

    // 4. Admin Puja Reschedule wired to slots & notifications
    const slotsSrc = readFileSync(path.join(root, "src/lib/pujaSlots.ts"), "utf8");
    const bookingsTableSrc = readFileSync(path.join(root, "src/components/admin/AdminBookingsTable.tsx"), "utf8");
    expect(slotsSrc).toContain("export async function reschedulePujaBookingAsAdmin");
    expect(bookingsTableSrc).toContain("Reschedule Puja Booking");

    // 5. Enterprise Inventory & Super-Admin Dealer Portal
    expect(existsSync(path.join(root, "supabase/migrations/20261225000001_enterprise_inventory_and_dealers.sql"))).toBe(true);
    expect(existsSync(path.join(root, "src/lib/inventoryPlatform.ts"))).toBe(true);
    expect(existsSync(path.join(root, "src/components/layouts/DealerLayout.tsx"))).toBe(true);
    expect(existsSync(path.join(root, "src/pages/dealer/DealerDashboard.tsx"))).toBe(true);
    const adminUsersSrc = readFileSync(path.join(root, "src/pages/admin/AdminUsers.tsx"), "utf8");
    expect(adminUsersSrc).toContain("Promote Devotee to Temple Dealer");

    // 6. Strict Sign Up before Sign In + Strict 1-to-1 Role Isolation & Clean Logout
    const communityApiSrc = readFileSync(path.join(root, "api/community.ts"), "utf8");
    const waModalSrc = readFileSync(path.join(root, "src/components/auth/WhatsAppAuthModal.tsx"), "utf8");
    const priestLayoutSrc = readFileSync(path.join(root, "src/components/layouts/PriestLayout.tsx"), "utf8");
    const userLayoutSrc = readFileSync(path.join(root, "src/components/layouts/UserLayout.tsx"), "utf8");
    const authCtxSrc = readFileSync(path.join(root, "src/contexts/AuthContext.tsx"), "utf8");

    expect(communityApiSrc).toContain('mode === "signin"');
    expect(communityApiSrc).toContain("Please Sign Up first");
    expect(waModalSrc).toContain('mode === "signup"');
    expect(priestLayoutSrc).toContain('role !== "priest"');
    expect(userLayoutSrc).toContain('role === "dealer"');
    expect(authCtxSrc).toContain('queryClient.clear()');
  });
});

