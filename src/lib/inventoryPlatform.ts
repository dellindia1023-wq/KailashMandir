import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export interface DealerRateEntry {
  item_id: string;
  item_name: string;
  unit: string;
  quoted_price: number;
  lead_time_days: number;
  notes?: string;
}

export interface TempleDealer {
  id: string;
  user_id: string;
  firm_name: string;
  contact_name: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  gst_number: string | null;
  pan_number: string | null;
  city: string | null;
  address: string | null;
  categories: string[];
  upi_id: string | null;
  bank_details: string | null;
  notes: string | null;
  rate_card: DealerRateEntry[];
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export type InventoryTxType = "inward" | "issue" | "wastage" | "adjust" | "po_receipt";

export interface InventoryTransaction {
  id: string;
  item_id: string | null;
  item_name: string;
  tx_type: InventoryTxType;
  quantity_delta: number;
  balance_after: number;
  unit: string;
  unit_cost: number;
  total_cost: number;
  department: string | null;
  reference_no: string | null;
  dealer_user_id: string | null;
  notes: string | null;
  performed_by: string | null;
  created_at: string;
}

export type PurchaseOrderStatus = "requested" | "accepted" | "dispatched" | "delivered" | "cancelled";

export interface PurchaseOrderLineItem {
  item_id: string | null;
  item_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  dealer_user_id: string;
  dealer_name: string;
  status: PurchaseOrderStatus;
  items: PurchaseOrderLineItem[];
  total_amount: number;
  expected_delivery_date: string | null;
  invoice_number: string | null;
  challan_note: string | null;
  admin_notes: string | null;
  dealer_notes: string | null;
  payment_status: "unpaid" | "partial" | "paid";
  created_by: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

const DEALER_CAMP_TYPE = "temple_dealer_registry";
const INV_TX_CAMP_TYPE = "inventory_tx_ledger";
const PO_CAMP_TYPE = "inventory_purchase_order";
const sb = supabase as any;

function hydrateDealerFromCampaign(row: any): TempleDealer {
  const c = (row.content || {}) as Record<string, any>;
  return {
    id: row.id,
    user_id: String(c.user_id || ""),
    firm_name: String(c.firm_name || row.name || "Temple Supplier"),
    contact_name: c.contact_name ?? null,
    phone: c.phone ?? null,
    whatsapp: c.whatsapp ?? null,
    email: c.email ?? null,
    gst_number: c.gst_number ?? null,
    pan_number: c.pan_number ?? null,
    city: c.city ?? "Agra",
    address: c.address ?? null,
    categories: Array.isArray(c.categories) ? c.categories : ["samagri"],
    upi_id: c.upi_id ?? null,
    bank_details: c.bank_details ?? null,
    notes: c.notes ?? row.description ?? null,
    rate_card: Array.isArray(c.rate_card) ? c.rate_card : [],
    is_active: row.is_active !== false && c.is_active !== false,
    created_by: row.created_by ?? null,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || new Date().toISOString(),
  };
}

function hydrateTxFromCampaign(row: any): InventoryTransaction {
  const c = (row.content || {}) as Record<string, any>;
  return {
    id: row.id,
    item_id: c.item_id ?? null,
    item_name: String(c.item_name || row.name || ""),
    tx_type: (c.tx_type as InventoryTxType) || "inward",
    quantity_delta: Number(c.quantity_delta || 0),
    balance_after: Number(c.balance_after || 0),
    unit: String(c.unit || "pcs"),
    unit_cost: Number(c.unit_cost || 0),
    total_cost: Number(c.total_cost || 0),
    department: c.department ?? null,
    reference_no: c.reference_no ?? null,
    dealer_user_id: c.dealer_user_id ?? null,
    notes: c.notes ?? row.description ?? null,
    performed_by: c.performed_by ?? row.created_by ?? null,
    created_at: row.created_at || new Date().toISOString(),
  };
}

function hydratePoFromCampaign(row: any): PurchaseOrder {
  const c = (row.content || {}) as Record<string, any>;
  return {
    id: row.id,
    po_number: String(c.po_number || row.name || ""),
    dealer_user_id: String(c.dealer_user_id || ""),
    dealer_name: String(c.dealer_name || ""),
    status: (c.status as PurchaseOrderStatus) || "requested",
    items: Array.isArray(c.items) ? c.items : [],
    total_amount: Number(c.total_amount || 0),
    expected_delivery_date: c.expected_delivery_date ?? null,
    invoice_number: c.invoice_number ?? null,
    challan_note: c.challan_note ?? null,
    admin_notes: c.admin_notes ?? null,
    dealer_notes: c.dealer_notes ?? null,
    payment_status: c.payment_status || "unpaid",
    created_by: row.created_by ?? null,
    dispatched_at: c.dispatched_at ?? null,
    delivered_at: c.delivered_at ?? null,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || new Date().toISOString(),
  };
}

export async function isUserActiveDealer(userId?: string | null): Promise<boolean> {
  if (!userId) return false;
  try {
    if (!isOptionalEndpointMissing("table:temple_dealers")) {
      const { data, error } = await sb
        .from("temple_dealers")
        .select("id, is_active")
        .eq("user_id", userId)
        .maybeSingle();
      if (!error) {
        if (data) return Boolean(data.is_active);
      } else {
        markOptionalEndpointMissingIf404("table:temple_dealers", error);
      }
    }
    const { data: camp } = await supabase
      .from("campaigns")
      .select("is_active, content")
      .eq("type", DEALER_CAMP_TYPE)
      .eq("slug", `dealer-${userId}`)
      .maybeSingle();
    if (camp) {
      return Boolean(camp.is_active && (camp as any).content?.is_active !== false);
    }
  } catch {
    // Non-fatal fallback
  }
  return false;
}

export async function fetchAllDealers(): Promise<TempleDealer[]> {
  let tableRows: TempleDealer[] = [];
  if (!isOptionalEndpointMissing("table:temple_dealers")) {
    const { data, error } = await sb
      .from("temple_dealers")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      tableRows = data as TempleDealer[];
    } else if (error) {
      markOptionalEndpointMissingIf404("table:temple_dealers", error);
    }
  }

  const { data: campRows } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", DEALER_CAMP_TYPE)
    .order("created_at", { ascending: false });

  const merged = new Map<string, TempleDealer>();
  ((campRows || []) as any[]).map(hydrateDealerFromCampaign).forEach((d) => {
    if (d.user_id) merged.set(d.user_id, d);
  });
  tableRows.forEach((d) => {
    if (d.user_id) merged.set(d.user_id, d);
  });
  return Array.from(merged.values());
}

export async function fetchMyDealerProfile(userId?: string | null): Promise<TempleDealer | null> {
  if (!userId) return null;
  if (!isOptionalEndpointMissing("table:temple_dealers")) {
    const { data, error } = await sb
      .from("temple_dealers")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (!error && data) return data as TempleDealer;
    if (error) markOptionalEndpointMissingIf404("table:temple_dealers", error);
  }
  const { data: camp } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", DEALER_CAMP_TYPE)
    .eq("slug", `dealer-${userId}`)
    .maybeSingle();
  return camp ? hydrateDealerFromCampaign(camp) : null;
}

export async function upsertDealerAsSuperAdmin(input: {
  user_id: string;
  firm_name: string;
  contact_name?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  gst_number?: string | null;
  city?: string | null;
  address?: string | null;
  categories?: string[];
  upi_id?: string | null;
  notes?: string | null;
  is_active?: boolean;
  superAdminId?: string | null;
}): Promise<TempleDealer> {
  const nowIso = new Date().toISOString();
  const payload = {
    user_id: input.user_id,
    firm_name: input.firm_name.trim(),
    contact_name: input.contact_name?.trim() || null,
    phone: input.phone?.trim() || null,
    whatsapp: input.whatsapp?.trim() || input.phone?.trim() || null,
    email: input.email?.trim() || null,
    gst_number: input.gst_number?.trim() || null,
    city: input.city?.trim() || "Agra",
    address: input.address?.trim() || null,
    categories: input.categories?.length ? input.categories : ["samagri"],
    upi_id: input.upi_id?.trim() || null,
    notes: input.notes?.trim() || null,
    is_active: input.is_active !== false,
    created_by: input.superAdminId || null,
    updated_at: nowIso,
  };

  let savedTable: TempleDealer | null = null;
  if (!isOptionalEndpointMissing("table:temple_dealers")) {
    const { data, error } = await sb
      .from("temple_dealers")
      .upsert(payload, { onConflict: "user_id" })
      .select()
      .maybeSingle();
    if (!error && data) {
      savedTable = data as TempleDealer;
    } else if (error) {
      if (isMissingRelationError(error)) {
        markOptionalEndpointMissingIf404("table:temple_dealers", error);
      }
    }
  }

  // Always mirror in `campaigns` registry so role resolution & admin directory always succeed
  const slug = `dealer-${input.user_id}`;
  const { data: existingCamp } = await supabase
    .from("campaigns")
    .select("id, content")
    .eq("type", DEALER_CAMP_TYPE)
    .eq("slug", slug)
    .maybeSingle();

  const mergedContent = {
    ...((existingCamp as any)?.content || {}),
    ...payload,
  };

  if (existingCamp?.id) {
    await supabase
      .from("campaigns")
      .update({
        name: payload.firm_name,
        description: payload.notes,
        is_active: payload.is_active,
        content: mergedContent,
        updated_at: nowIso,
      } as any)
      .eq("id", existingCamp.id);
  } else {
    await supabase.from("campaigns").insert({
      name: payload.firm_name,
      slug,
      description: payload.notes,
      type: DEALER_CAMP_TYPE,
      status: "running",
      priority: 500,
      is_active: payload.is_active,
      locations: [],
      targeting_rules: { internal_dealer_store: true },
      content: mergedContent,
      ctas: [],
      created_by: input.superAdminId || null,
    } as any);
  }

  // Best-effort sync into `user_roles` if DB enum already includes 'dealer'
  if (payload.is_active) {
    try {
      const { data: roleRow } = await supabase
        .from("user_roles")
        .select("id, role")
        .eq("user_id", input.user_id)
        .maybeSingle();
      if (roleRow?.id) {
        await supabase.from("user_roles").update({ role: "dealer" as any }).eq("user_id", input.user_id);
      } else {
        await supabase.from("user_roles").insert({ user_id: input.user_id, role: "dealer" as any });
      }
    } catch {
      // Enum may not yet include 'dealer'; active temple_dealers registry handles resolution seamlessly
    }

    await supabase.from("notifications").insert({
      user_id: input.user_id,
      title: "Approved as Temple Supplier / Dealer",
      message: `Super Admin has approved ${payload.firm_name} as an official Kailash Mahadev Mandir supplier. Sign in to open your Dealer Portal.`,
      type: "dealer_approved",
      is_read: false,
    });
  } else {
    try {
      await supabase.from("user_roles").delete().eq("user_id", input.user_id).eq("role", "dealer" as any);
    } catch {
      // Safe no-op
    }
  }

  if (savedTable) return savedTable;
  const reloaded = await fetchMyDealerProfile(input.user_id);
  return (
    reloaded || {
      id: existingCamp?.id || slug,
      ...payload,
      pan_number: null,
      bank_details: null,
      rate_card: [],
      created_at: nowIso,
    }
  );
}

export async function updateMyDealerProfile(
  userId: string,
  updates: Partial<Pick<TempleDealer, "firm_name" | "contact_name" | "phone" | "whatsapp" | "gst_number" | "pan_number" | "city" | "address" | "categories" | "upi_id" | "bank_details" | "rate_card">>
): Promise<void> {
  const nowIso = new Date().toISOString();
  if (!isOptionalEndpointMissing("table:temple_dealers")) {
    const { error } = await sb
      .from("temple_dealers")
      .update({ ...updates, updated_at: nowIso })
      .eq("user_id", userId);
    if (error && isMissingRelationError(error)) {
      markOptionalEndpointMissingIf404("table:temple_dealers", error);
    }
  }

  const slug = `dealer-${userId}`;
  const { data: camp } = await supabase
    .from("campaigns")
    .select("id, content, name")
    .eq("type", DEALER_CAMP_TYPE)
    .eq("slug", slug)
    .maybeSingle();

  if (camp?.id) {
    await supabase
      .from("campaigns")
      .update({
        name: updates.firm_name || camp.name,
        content: { ...((camp as any).content || {}), ...updates, updated_at: nowIso },
        updated_at: nowIso,
      } as any)
      .eq("id", camp.id);
  }
}

export async function fetchInventoryLedger(): Promise<InventoryTransaction[]> {
  if (!isOptionalEndpointMissing("table:inventory_transactions")) {
    const { data, error } = await sb
      .from("inventory_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (!error && Array.isArray(data)) return data as InventoryTransaction[];
    if (error) markOptionalEndpointMissingIf404("table:inventory_transactions", error);
  }

  const { data: camps } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", INV_TX_CAMP_TYPE)
    .order("created_at", { ascending: false })
    .limit(200);
  return ((camps || []) as any[]).map(hydrateTxFromCampaign);
}

export async function recordInventoryMovement(input: {
  item: { id: string; item_name: string; unit: string; current_stock: number; price_per_unit: number };
  tx_type: InventoryTxType;
  quantity: number;
  department?: string;
  reference_no?: string;
  dealer_user_id?: string | null;
  notes?: string;
  performed_by?: string | null;
}): Promise<number> {
  const qty = Math.abs(Number(input.quantity));
  if (!qty || qty <= 0) throw new Error("Quantity must be greater than zero");

  const isDeduct = input.tx_type === "issue" || input.tx_type === "wastage";
  const delta = isDeduct ? -qty : qty;
  const nextBalance = Math.max(0, Number(input.item.current_stock) + delta);
  const nowIso = new Date().toISOString();

  const updateFields: Record<string, any> = {
    current_stock: nextBalance,
    updated_at: nowIso,
  };
  if (input.tx_type === "inward" || input.tx_type === "po_receipt") {
    updateFields.last_restocked_at = nowIso;
  }

  const { error: updErr } = await supabase
    .from("pooja_samagri")
    .update(updateFields)
    .eq("id", input.item.id);
  if (updErr) throw updErr;

  const txPayload = {
    item_id: input.item.id,
    item_name: input.item.item_name,
    tx_type: input.tx_type,
    quantity_delta: delta,
    balance_after: nextBalance,
    unit: input.item.unit,
    unit_cost: Number(input.item.price_per_unit || 0),
    total_cost: Number((qty * Number(input.item.price_per_unit || 0)).toFixed(2)),
    department: input.department?.trim() || null,
    reference_no: input.reference_no?.trim() || null,
    dealer_user_id: input.dealer_user_id || null,
    notes: input.notes?.trim() || null,
    performed_by: input.performed_by || null,
  };

  let insertedTable = false;
  if (!isOptionalEndpointMissing("table:inventory_transactions")) {
    const { error } = await sb.from("inventory_transactions").insert(txPayload);
    if (!error) insertedTable = true;
    else if (isMissingRelationError(error)) markOptionalEndpointMissingIf404("table:inventory_transactions", error);
  }

  if (!insertedTable) {
    await supabase.from("campaigns").insert({
      name: `${input.tx_type.toUpperCase()} · ${input.item.item_name}`,
      slug: `inv-tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: txPayload.notes,
      type: INV_TX_CAMP_TYPE,
      status: "running",
      priority: 100,
      is_active: true,
      locations: [],
      targeting_rules: { internal_inventory_ledger: true },
      content: txPayload,
      ctas: [],
      created_by: input.performed_by || null,
    } as any);
  }

  await supabase.from("audit_log").insert({
    action: `inventory_${input.tx_type}`,
    module_name: "inventory",
    details: txPayload,
  });

  return nextBalance;
}

export async function fetchPurchaseOrders(dealerUserId?: string | null): Promise<PurchaseOrder[]> {
  if (!isOptionalEndpointMissing("table:inventory_purchase_orders")) {
    let query = sb
      .from("inventory_purchase_orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (dealerUserId) query = query.eq("dealer_user_id", dealerUserId);
    const { data, error } = await query;
    if (!error && Array.isArray(data)) return data as PurchaseOrder[];
    if (error) markOptionalEndpointMissingIf404("table:inventory_purchase_orders", error);
  }

  const { data: camps } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", PO_CAMP_TYPE)
    .order("created_at", { ascending: false });
  const list = ((camps || []) as any[]).map(hydratePoFromCampaign);
  return dealerUserId ? list.filter((po) => po.dealer_user_id === dealerUserId) : list;
}

export async function createPurchaseOrder(input: {
  dealer_user_id: string;
  dealer_name: string;
  items: PurchaseOrderLineItem[];
  expected_delivery_date?: string | null;
  admin_notes?: string | null;
  created_by?: string | null;
}): Promise<PurchaseOrder> {
  if (!input.dealer_user_id || input.items.length === 0) {
    throw new Error("Dealer and at least one inventory item are required");
  }
  const nowIso = new Date().toISOString();
  const poNumber = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`;
  const totalAmount = input.items.reduce((sum, it) => sum + Number(it.line_total || it.quantity * it.unit_price), 0);

  const payload = {
    po_number: poNumber,
    dealer_user_id: input.dealer_user_id,
    dealer_name: input.dealer_name,
    status: "requested" as PurchaseOrderStatus,
    items: input.items,
    total_amount: Number(totalAmount.toFixed(2)),
    expected_delivery_date: input.expected_delivery_date || null,
    invoice_number: null,
    challan_note: null,
    admin_notes: input.admin_notes?.trim() || null,
    dealer_notes: null,
    payment_status: "unpaid" as const,
    created_by: input.created_by || null,
    dispatched_at: null,
    delivered_at: null,
    updated_at: nowIso,
  };

  let created: PurchaseOrder | null = null;
  if (!isOptionalEndpointMissing("table:inventory_purchase_orders")) {
    const { data, error } = await sb
      .from("inventory_purchase_orders")
      .insert(payload)
      .select()
      .single();
    if (!error && data) created = data as PurchaseOrder;
    else if (error && isMissingRelationError(error)) markOptionalEndpointMissingIf404("table:inventory_purchase_orders", error);
  }

  if (!created) {
    const { data: camp, error: campErr } = await supabase
      .from("campaigns")
      .insert({
        name: `${poNumber} · ${input.dealer_name}`,
        slug: `po-${poNumber.toLowerCase()}`,
        description: payload.admin_notes,
        type: PO_CAMP_TYPE,
        status: "running",
        priority: 200,
        is_active: true,
        locations: [],
        targeting_rules: { internal_po_store: true },
        content: payload,
        ctas: [],
        created_by: input.created_by || null,
      } as any)
      .select()
      .single();
    if (campErr) throw campErr;
    created = hydratePoFromCampaign(camp);
  }

  await supabase.from("notifications").insert({
    user_id: input.dealer_user_id,
    title: `New Temple Purchase Order: ${poNumber}`,
    message: `Kailash Mahadev Mandir issued PO ${poNumber} for ${input.items.length} item(s) totaling ₹${totalAmount.toLocaleString("en-IN")}. Check Dealer Orders to accept & dispatch.`,
    type: "dealer_po",
    is_read: false,
  });

  await supabase.from("audit_log").insert({
    action: "create_purchase_order",
    module_name: "inventory",
    details: { po_number: poNumber, dealer_user_id: input.dealer_user_id, total_amount: totalAmount },
  });

  return created;
}

export async function updatePurchaseOrderAsDealer(
  po: PurchaseOrder,
  updates: {
    status: "accepted" | "dispatched";
    invoice_number?: string;
    challan_note?: string;
    dealer_notes?: string;
    expected_delivery_date?: string;
  }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const patch: Record<string, any> = {
    status: updates.status,
    invoice_number: updates.invoice_number?.trim() || po.invoice_number,
    challan_note: updates.challan_note?.trim() || po.challan_note,
    dealer_notes: updates.dealer_notes?.trim() || po.dealer_notes,
    expected_delivery_date: updates.expected_delivery_date || po.expected_delivery_date,
    updated_at: nowIso,
    ...(updates.status === "dispatched" ? { dispatched_at: nowIso } : {}),
  };

  if (!isOptionalEndpointMissing("table:inventory_purchase_orders")) {
    const { error } = await sb
      .from("inventory_purchase_orders")
      .update(patch)
      .eq("id", po.id);
    if (error && isMissingRelationError(error)) markOptionalEndpointMissingIf404("table:inventory_purchase_orders", error);
  }

  // Always sync campaign store if present
  const { data: camp } = await supabase
    .from("campaigns")
    .select("id, content")
    .eq("type", PO_CAMP_TYPE)
    .eq("id", po.id)
    .maybeSingle();
  if (camp?.id) {
    await supabase
      .from("campaigns")
      .update({ content: { ...((camp as any).content || {}), ...patch }, updated_at: nowIso } as any)
      .eq("id", camp.id);
  }

  if (po.created_by) {
    await supabase.from("notifications").insert({
      user_id: po.created_by,
      title: `PO ${po.po_number} ${updates.status === "dispatched" ? "Dispatched" : "Accepted"}`,
      message: `${po.dealer_name} marked ${po.po_number} as ${updates.status}${patch.invoice_number ? ` (Invoice: ${patch.invoice_number})` : ""}.`,
      type: "inventory_po_update",
      is_read: false,
    });
  }
}

export async function receivePurchaseOrderAsAdmin(
  po: PurchaseOrder,
  adminUserId?: string | null,
  markPaid = false
): Promise<void> {
  if (po.status === "delivered") return;
  const nowIso = new Date().toISOString();

  // Receive every item into pooja_samagri and write po_receipt ledger entries
  for (const line of po.items) {
    if (!line.item_id) continue;
    const { data: stockRow } = await supabase
      .from("pooja_samagri")
      .select("id, item_name, unit, current_stock, price_per_unit")
      .eq("id", line.item_id)
      .maybeSingle();

    if (stockRow) {
      await recordInventoryMovement({
        item: stockRow,
        tx_type: "po_receipt",
        quantity: line.quantity,
        department: "Temple Store",
        reference_no: po.po_number,
        dealer_user_id: po.dealer_user_id,
        notes: `Received from ${po.dealer_name}${po.invoice_number ? ` · Inv ${po.invoice_number}` : ""}`,
        performed_by: adminUserId,
      });
    }
  }

  const patch = {
    status: "delivered",
    delivered_at: nowIso,
    payment_status: markPaid ? "paid" : po.payment_status,
    updated_at: nowIso,
  };

  if (!isOptionalEndpointMissing("table:inventory_purchase_orders")) {
    const { error } = await sb
      .from("inventory_purchase_orders")
      .update(patch)
      .eq("id", po.id);
    if (error && isMissingRelationError(error)) markOptionalEndpointMissingIf404("table:inventory_purchase_orders", error);
  }

  const { data: camp } = await supabase
    .from("campaigns")
    .select("id, content")
    .eq("type", PO_CAMP_TYPE)
    .eq("id", po.id)
    .maybeSingle();
  if (camp?.id) {
    await supabase
      .from("campaigns")
      .update({ content: { ...((camp as any).content || {}), ...patch }, updated_at: nowIso } as any)
      .eq("id", camp.id);
  }

  await supabase.from("notifications").insert({
    user_id: po.dealer_user_id,
    title: `PO ${po.po_number} Received at Temple`,
    message: `Temple store verified & received ${po.po_number}.${markPaid ? " Settlement marked Paid." : ""}`,
    type: "dealer_po",
    is_read: false,
  });
}
