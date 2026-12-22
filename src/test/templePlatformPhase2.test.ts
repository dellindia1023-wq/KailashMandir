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
    const darshanIdx = bottomNavSrc.indexOf('"/live-darshan"');
    const abhishekIdx = bottomNavSrc.indexOf('"/online-puja"');
    const pujaIdx = bottomNavSrc.indexOf('"/pujas"');
    expect(darshanIdx).toBeGreaterThan(-1);
    expect(abhishekIdx).toBeGreaterThan(darshanIdx);
    expect(pujaIdx).toBeGreaterThan(abhishekIdx);
    expect(bottomNavSrc).toContain("Abhishek / Aarti");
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
    expect(sanctumSrc).toContain("bg-amber-50 text-amber-950 dark:bg-[#14050a]");
    expect(liveDarshanSrc).toContain("simple ?");

    const headerSrc = readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
    expect(headerSrc).toContain('{ name: "Online Puja", href: "/online-puja", isRoute: true }');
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

  it("stops Sanctum audio off-page or when other media plays, supports per-deity audio titles, and wires dynamic DB Kalash toggle", () => {
    const root = process.cwd();
    const sanctumSrc = readFileSync(path.join(root, "src/components/darshan/VirtualSanctumDarshan.tsx"), "utf8");
    expect(sanctumSrc).toContain("BACKGROUND_AUDIO_AUTO_STOP_MS");
    expect(sanctumSrc).toContain("km:other-audio-play");
    expect(sanctumSrc).toContain('document.addEventListener("visibilitychange"');
    expect(sanctumSrc).toContain('document.addEventListener("play", onDocumentMediaPlay, true)');
    expect(sanctumSrc).not.toContain('loop preload="auto"');
    expect(sanctumSrc).toContain("showKalash={sanctumSettings.show_abhishek_kalash !== false}");

    const routeCacheSrc = readFileSync(path.join(root, "src/components/RouteCache.tsx"), "utf8");
    expect(routeCacheSrc).toContain("isMediaLiveRoute");
    expect(routeCacheSrc).toContain("/online-puja");

    const adminSanctumSrc = readFileSync(path.join(root, "src/components/admin/AdminSanctumManager.tsx"), "utf8");
    expect(adminSanctumSrc).toContain("show_abhishek_kalash");
    expect(adminSanctumSrc).toContain("deityAudioTitle");
    expect(adminSanctumSrc).toContain("Upload Deity MP3");

    const canvasSrc = readFileSync(path.join(root, "src/components/darshan/SanctumRitualCanvas.tsx"), "utf8");
    expect(canvasSrc).toContain("showKalash = true");

    expect(DEFAULT_SANCTUM_SETTINGS.show_abhishek_kalash).toBe(true);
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
});

