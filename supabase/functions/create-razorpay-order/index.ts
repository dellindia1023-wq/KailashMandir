import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { encode } from "https://deno.land/std@0.190.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Headers": "Authorization, apikey, X-Client-Info, Content-Type, x-supabase-auth, x-service-role-key, x-send-booking-email-key, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Credentials": "true",
  "Vary": "Origin",
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}(:\d{2})?$/;
const MAX_AMOUNT = 10000000;

console.log("🚀 create-razorpay-order function starting...");

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseUrl = (globalThis as any).Deno?.env?.get("SUPABASE_URL")!;
    const supabaseKey = (globalThis as any).Deno?.env?.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = (globalThis as any).Deno?.env?.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    let isAdmin = false;
    try {
      const { data: hasAdminRole } = await supabaseAdmin.rpc("has_role", {
        _user_id: user.id,
        _role: "admin",
      });
      isAdmin = Boolean(hasAdminRole);
      if (!isAdmin) {
        const { data: hasSuperAdminRole } = await supabaseAdmin.rpc("has_role", {
          _user_id: user.id,
          _role: "super_admin",
        });
        isAdmin = Boolean(hasSuperAdminRole);
      }
    } catch {
      isAdmin = false;
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid request body" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const {
      bookingId,
      pujaId,
      amount,
      bookingDate,
      bookingTime,
      devoteeName,
      devoteeGotra,
      specialInstructions,
      additionalCharges, couponCode,
      createPendingBooking,
      existingOrderId,
    } = body as any;

    let orderAmount = amount;
    const notes: Record<string, unknown> = {};
    let bookingRecordId: string | null = null;
    let createBookingPayload: Record<string, unknown> | null = null;

    const shouldCreatePendingBooking = createPendingBooking === true;
    const pendingOrderId = typeof existingOrderId === "string" ? existingOrderId : null;

    if (bookingId) {
      if (typeof bookingId !== "string" || !UUID_REGEX.test(bookingId)) {
        return new Response(JSON.stringify({ error: "Invalid booking ID" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const { data: existingBooking, error: existingBookingError } = await supabase
        .from("puja_bookings")
        .select("id, user_id, amount, puja_id, payment_status")
        .eq("id", bookingId)
        .maybeSingle();

      if (existingBookingError || !existingBooking) {
        console.error("Booking fetch error:", existingBookingError);
        return new Response(JSON.stringify({ error: "Booking not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      if (existingBooking.user_id !== user.id && !isAdmin) {
        return new Response(JSON.stringify({ error: "Unauthorized to retry this booking" }), {
          status: 403,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      if (!["pending", "failed"].includes(existingBooking.payment_status)) {
        return new Response(JSON.stringify({ error: "Only pending or failed bookings can be retried" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      orderAmount = Number(existingBooking.amount);
      bookingRecordId = existingBooking.id;
      notes.puja_id = existingBooking.puja_id;
      notes.user_id = existingBooking.user_id;
    } else {
      if (typeof pujaId !== "string" || !UUID_REGEX.test(pujaId)) {
        return new Response(JSON.stringify({ error: "Invalid puja ID" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Fetch Puja & booking settings for server-side price validation
      const { data: pujaRecord, error: pujaError } = await supabaseAdmin
        .from("pujas")
        .select("id, name, price, is_active, puja_booking_settings(*)")
        .eq("id", pujaId)
        .maybeSingle();

      if (pujaError || !pujaRecord) {
        console.error("Puja lookup error:", pujaError);
        return new Response(JSON.stringify({ error: "Puja not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      if (pujaRecord.is_active === false) {
        return new Response(JSON.stringify({ error: "This puja is currently inactive" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const bookingSettings = Array.isArray(pujaRecord.puja_booking_settings)
        ? pujaRecord.puja_booking_settings[0]
        : pujaRecord.puja_booking_settings;

      const basePrice = Number(bookingSettings?.price ?? pujaRecord.price ?? 0);

      // Validate optional Samagri / additional charges against database configuration
      let expectedAdditionalTotal = 0;
      const validatedCharges: Array<{ label: string; amount: number }> = [];

      if (Array.isArray(additionalCharges) && additionalCharges.length > 0) {
        const allowedConfigs: Array<any> = Array.isArray(bookingSettings?.additional_charges)
          ? bookingSettings.additional_charges
          : [];

        for (const rawCharge of additionalCharges) {
          const label = typeof rawCharge.label === "string"
            ? rawCharge.label.trim().slice(0, 100)
            : typeof rawCharge.name === "string"
            ? rawCharge.name.trim().slice(0, 100)
            : "";
          if (!label) continue;

          const match = allowedConfigs.find(
            (c: any) => ((c.name || c.label) as string)?.trim().toLowerCase() === label.toLowerCase()
          );

          if (match) {
            const isIncluded = Boolean(match.is_included ?? match.included);
            const chargePrice = isIncluded ? 0 : Number(match.price ?? match.amount ?? 0);
            validatedCharges.push({
              label: match.name || label,
              amount: Math.max(0, chargePrice),
            });
            expectedAdditionalTotal += Math.max(0, chargePrice);
          } else if (allowedConfigs.length === 0) {
            const fallbackAmount = typeof rawCharge.amount === "number" && Number.isFinite(rawCharge.amount)
              ? Math.max(0, rawCharge.amount)
              : 0;
            validatedCharges.push({ label, amount: fallbackAmount });
            expectedAdditionalTotal += fallbackAmount;
          }
        }
      }

      const subtotal = Math.round((basePrice + expectedAdditionalTotal) * 100) / 100;
      let appliedCouponCode: string | null = null;
      let couponDiscount = 0;

      if (typeof couponCode === "string" && couponCode.trim().length > 0) {
        const cleanCode = couponCode.trim().toUpperCase();
        let { data: couponRow, error: couponErr } = await supabaseAdmin
          .from("coupons")
          .select("*")
          .ilike("code", cleanCode)
          .maybeSingle();

        if (couponErr || !couponRow) {
          const { data: campRow } = await supabaseAdmin.from("campaigns").select("*").eq("type", "coupon_code").ilike("name", cleanCode).maybeSingle();
          if (campRow) {
            const c = (campRow.content || {}) as Record<string, any>;
            const a = (campRow.analytics || {}) as Record<string, any>;
            couponRow = {
              id: campRow.id,
              code: String(c.coupon_code || campRow.name || cleanCode).toUpperCase(),
              discount_type: c.discount_type === "fixed" ? "fixed" : "percentage",
              discount_value: Number(c.discount_value ?? 0),
              max_discount_amount: c.max_discount_amount ?? null,
              min_order_amount: c.min_order_amount ?? 0,
              applies_to: c.applies_to ?? "all",
              usage_limit: c.usage_limit ?? null,
              used_count: Number(a.conversions ?? 0),
              valid_from: campRow.start_date,
              valid_until: campRow.end_date,
              is_active: Boolean(campRow.is_active) && campRow.status !== "paused" && campRow.status !== "archived",
            };
            couponErr = null;
          }
        }
        if (couponErr || !couponRow) {
          return new Response(JSON.stringify({ error: "Invalid coupon code" }), {
            status: 400,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }
        const now = new Date();
        if (
          !couponRow.is_active ||
          (couponRow.valid_from && now < new Date(couponRow.valid_from)) ||
          (couponRow.valid_until && now > new Date(couponRow.valid_until)) ||
          (couponRow.usage_limit !== null && couponRow.usage_limit !== undefined && couponRow.used_count >= couponRow.usage_limit) ||
          (couponRow.applies_to !== "all" && couponRow.applies_to !== "puja") ||
          subtotal < Number(couponRow.min_order_amount || 0)
        ) {
          return new Response(JSON.stringify({ error: "Coupon is not valid for this booking" }), {
            status: 400,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }

        if (couponRow.discount_type === "percentage") {
          couponDiscount = Math.round((subtotal * Math.min(100, Number(couponRow.discount_value || 0))) / 100);
          if (couponRow.max_discount_amount && Number(couponRow.max_discount_amount) > 0) {
            couponDiscount = Math.min(couponDiscount, Math.round(Number(couponRow.max_discount_amount)));
          }
        } else {
          couponDiscount = Math.round(Number(couponRow.discount_value || 0));
        }

        couponDiscount = Math.min(couponDiscount, Math.max(0, subtotal - 1));
        appliedCouponCode = couponRow.code;
      }

      const expectedTotal = Math.max(subtotal > 0 ? 1 : 0, Math.round((subtotal - couponDiscount) * 100) / 100);

      if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
        return new Response(JSON.stringify({ error: "Invalid amount" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      if (Math.abs(amount - expectedTotal) > 1) {
        console.error("[create-razorpay-order] Amount discrepancy:", { clientAmount: amount, expectedTotal, basePrice, expectedAdditionalTotal });
        return new Response(JSON.stringify({
          error: `Booking amount discrepancy. Expected ₹${expectedTotal}, received ₹${amount}`,
        }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Enforce server-calculated price
      orderAmount = expectedTotal;

      if (typeof bookingDate !== "string" || !DATE_REGEX.test(bookingDate)) {
        return new Response(JSON.stringify({ error: "Invalid booking date format (YYYY-MM-DD)" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      if (typeof bookingTime !== "string" || !TIME_REGEX.test(bookingTime)) {
        return new Response(JSON.stringify({ error: "Invalid booking time format (HH:MM)" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Server-side Aadhaar-level slot lock verification across ALL pujas & offline locks
      const normalizedSlot = bookingTime.trim().slice(0, 5);
      const { data: rpcSlots, error: rpcSlotErr } = await supabaseAdmin.rpc("get_puja_slot_availability", {
        p_puja_id: pujaId,
        p_date: bookingDate,
      });

      const [paidAllRes, campLocksRes, resTableAllRes] = await Promise.all([
        supabaseAdmin
          .from("puja_bookings")
          .select("booking_time, booking_status, payment_id")
          .eq("booking_date", bookingDate)
          .eq("payment_status", "paid"),
        supabaseAdmin
          .from("campaigns")
          .select("type, is_active, content")
          .in("type", ["puja_slot_config", "puja_slot_lock"])
          .eq("is_active", true),
        supabaseAdmin
          .from("puja_slot_reservations")
          .select("id, puja_id, booking_date, slot_time, reservation_type, slots_taken, notes")
          .eq("booking_date", bookingDate),
      ]);

      const campRows = (campLocksRes.data || []) as any[];
      const configs = campRows.filter((r) => r.type === "puja_slot_config").map((r) => r.content || {});
      const cfg = configs.find((c: any) => c.puja_id === pujaId) || configs.find((c: any) => !c.puja_id) || {};
      const maxCap = Math.max(1, Number(cfg.max_bookings_per_slot ?? 1));

      const tableLocks = !resTableAllRes.error && Array.isArray(resTableAllRes.data) ? resTableAllRes.data : [];
      const tableIds = new Set(tableLocks.map((t: any) => t.id));
      const campLocks = campRows
        .filter((r) => r.type === "puja_slot_lock")
        .map((r) => r.content || {})
        .filter((c: any) => c.booking_date === bookingDate && (!c.source_reservation_id || !tableIds.has(c.source_reservation_id)));

      const allLocks = [...tableLocks, ...campLocks];
      const relevantLocks = allLocks.filter(
        (l: any) => l.reservation_type === "offline_booking" || !l.puja_id || l.puja_id === pujaId
      );

      const dayBlocked = relevantLocks.some((l: any) => l.reservation_type === "blocked" && !l.slot_time);
      const slotBlocked = relevantLocks.some((l: any) => l.reservation_type === "blocked" && String(l.slot_time || "").slice(0, 5) === normalizedSlot);
      const offlineUsed = relevantLocks
        .filter((l: any) => l.reservation_type === "offline_booking" && String(l.slot_time || "").slice(0, 5) === normalizedSlot)
        .reduce((sum: number, l: any) => sum + Math.max(1, Number(l.slots_taken ?? 1)), 0);
      const onlineUsed = (paidAllRes.data || []).filter(
        (b: any) =>
          String(b.booking_status || "confirmed").toLowerCase() !== "cancelled" &&
          !String(b.payment_id || "").startsWith("OFFLINE-") &&
          String(b.booking_time || "").slice(0, 5) === normalizedSlot
      ).length;

      const matchedRpcSlot =
        !rpcSlotErr && Array.isArray(rpcSlots)
          ? rpcSlots.find((s: any) => String(s.slot_time || "").slice(0, 5) === normalizedSlot)
          : null;

      if (dayBlocked || slotBlocked || (onlineUsed + offlineUsed) >= maxCap || (matchedRpcSlot && matchedRpcSlot.status !== "available")) {
        return new Response(
          JSON.stringify({
            error:
              matchedRpcSlot?.reason ||
              "This time slot has already been booked or blocked. Please select another slot.",
          }),
          { status: 409, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      if (typeof devoteeName !== "string" || devoteeName.trim().length < 2 || devoteeName.trim().length > 100) {
        return new Response(JSON.stringify({ error: "Devotee name must be 2-100 characters" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const safeGotra = typeof devoteeGotra === "string" ? devoteeGotra.trim().slice(0, 50) || null : null;
      const safeInstructions = typeof specialInstructions === "string" ? specialInstructions.trim().slice(0, 500) || null : null;
      const safeName = devoteeName.trim().slice(0, 100);

      createBookingPayload = {
        user_id: user.id,
        puja_id: pujaId,
        booking_date: bookingDate,
        booking_time: bookingTime,
        devotee_name: safeName,
        devotee_gotra: safeGotra,
        special_instructions: safeInstructions,
        amount: expectedTotal,
        payment_status: "pending",
        booking_status: "pending",
        additional_charges: validatedCharges.length > 0 ? validatedCharges : null,
        ...(appliedCouponCode ? { coupon_code: appliedCouponCode, discount_amount: couponDiscount } : {}),
      };

      notes.puja_id = pujaId;
      notes.user_id = user.id;
      notes.devotee_name = safeName;
      if (safeGotra) notes.devotee_gotra = safeGotra;
      if (safeInstructions) notes.special_instructions = safeInstructions;
    }

    const razorpayKeyId = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_ID");
    const razorpayKeySecret = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_SECRET");

    if (!razorpayKeyId || !razorpayKeySecret) {
      return new Response(JSON.stringify({ error: "Payment credentials not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (pendingOrderId) {
      if (bookingRecordId) {
        const { error: updateError } = await supabaseAdmin
          .from("puja_bookings")
          .update({
            razorpay_order_id: pendingOrderId,
            payment_status: "pending",
            updated_at: new Date().toISOString(),
          })
          .eq("id", bookingRecordId)
          .in("payment_status", ["pending", "failed"]);

        if (updateError) {
          console.error("Pending booking update failed:", updateError);
          return new Response(JSON.stringify({ error: "Failed to update pending booking" }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }
      } else if (shouldCreatePendingBooking) {
        const pendingInsertPayload = {
          ...createBookingPayload,
          razorpay_order_id: pendingOrderId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        let { data: booking, error: bookingError } = await supabaseAdmin
          .from("puja_bookings")
          .insert(pendingInsertPayload)
          .select()
          .single();
        if (bookingError && (`${bookingError.code || ""} ${bookingError.message || ""}`.toLowerCase().includes("additional_charges") || bookingError.code === "42703" || bookingError.code === "PGRST204")) {
          const { additional_charges: droppedCharges, coupon_code: _droppedCoupon, discount_amount: _droppedDiscount, ...fallbackPayload } = pendingInsertPayload as any;
          if (Array.isArray(droppedCharges) && droppedCharges.length > 0) {
            const samagriNote = `Samagri: ${droppedCharges.map((c: any) => `${c.label} (₹${c.amount})`).join(", ")}`;
            fallbackPayload.special_instructions = fallbackPayload.special_instructions ? `${fallbackPayload.special_instructions} | ${samagriNote}` : samagriNote;
          }
          const retryRes = await supabaseAdmin.from("puja_bookings").insert(fallbackPayload).select().single();
          booking = retryRes.data;
          bookingError = retryRes.error;
        }

        if (bookingError || !booking) {
          console.error("Pending booking creation error:", bookingError);
          return new Response(JSON.stringify({ error: "Failed to create pending booking" }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }
        bookingRecordId = booking.id;
      }

      return new Response(
        JSON.stringify({
          orderId: pendingOrderId,
          bookingId: bookingRecordId,
          amount: Math.round(orderAmount * 100),
          currency: "INR",
          keyId: razorpayKeyId,
        }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${encode(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
      },
      body: JSON.stringify({
        amount: Math.round(orderAmount * 100),
        currency: "INR",
        receipt: `puja_${Date.now()}`,
        notes,
      }),
    });

    if (!razorpayResponse.ok) {
      const errorData = await razorpayResponse.text();
      console.error("Razorpay error:", errorData);
      return new Response(JSON.stringify({ error: "Failed to create payment order" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const razorpayOrder = await razorpayResponse.json();

    if (bookingRecordId) {
      const updateQuery = supabaseAdmin
        .from("puja_bookings")
        .update({
          razorpay_order_id: razorpayOrder.id,
          payment_status: "pending",
          payment_id: null,
          razorpay_signature: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", bookingRecordId)
        .in("payment_status", ["pending", "failed"]);

      if (!isAdmin) {
        updateQuery.eq("user_id", user.id);
      }

      const { error: updateError } = await updateQuery;
      if (updateError) {
        console.error("Booking update error:", updateError);
        return new Response(JSON.stringify({ error: "Failed to update booking for retry" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
    }

    if (createBookingPayload && shouldCreatePendingBooking) {
      const orderInsertPayload = {
        ...createBookingPayload,
        razorpay_order_id: razorpayOrder.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      let { data: booking, error: bookingError } = await supabaseAdmin
        .from("puja_bookings")
        .insert(orderInsertPayload)
        .select()
        .single();
      if (bookingError && (`${bookingError.code || ""} ${bookingError.message || ""}`.toLowerCase().includes("additional_charges") || bookingError.code === "42703" || bookingError.code === "PGRST204")) {
        const { additional_charges: droppedCharges, coupon_code: _droppedCoupon, discount_amount: _droppedDiscount, ...fallbackPayload } = orderInsertPayload as any;
        if (Array.isArray(droppedCharges) && droppedCharges.length > 0) {
          const samagriNote = `Samagri: ${droppedCharges.map((c: any) => `${c.label} (₹${c.amount})`).join(", ")}`;
          fallbackPayload.special_instructions = fallbackPayload.special_instructions ? `${fallbackPayload.special_instructions} | ${samagriNote}` : samagriNote;
        }
        const retryRes = await supabaseAdmin.from("puja_bookings").insert(fallbackPayload).select().single();
        booking = retryRes.data;
        bookingError = retryRes.error;
      }

      if (bookingError || !booking) {
        console.error("Booking creation error:", bookingError);
        return new Response(JSON.stringify({ error: "Failed to create booking record" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
      bookingRecordId = booking.id;
    }

    return new Response(
      JSON.stringify({
        orderId: razorpayOrder.id,
        bookingId: bookingRecordId,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: razorpayKeyId,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error creating order:", error);
    return new Response(
      JSON.stringify({ error: "An unexpected error occurred" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
