-- Enterprise Temple Inventory Management, Audit Ledger, Purchase Orders & Super-Admin-Promoted Dealers
DO $$
BEGIN
  ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'dealer';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (SELECT role::text FROM public.user_roles
     WHERE user_id = _user_id
     ORDER BY CASE role::text
       WHEN 'super_admin' THEN 1
       WHEN 'admin' THEN 2
       WHEN 'priest' THEN 3
       WHEN 'dealer' THEN 4
       WHEN 'moderator' THEN 5
       WHEN 'user' THEN 6
       ELSE 7
     END
     LIMIT 1),
    'user'
  )
$$;

CREATE TABLE IF NOT EXISTS public.temple_dealers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  firm_name TEXT NOT NULL,
  contact_name TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  gst_number TEXT,
  pan_number TEXT,
  city TEXT DEFAULT 'Agra',
  address TEXT,
  categories TEXT[] NOT NULL DEFAULT ARRAY['samagri'],
  upi_id TEXT,
  bank_details TEXT,
  notes TEXT,
  rate_card JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID REFERENCES public.pooja_samagri(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('inward', 'issue', 'wastage', 'adjust', 'po_receipt')),
  quantity_delta NUMERIC NOT NULL,
  balance_after NUMERIC NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'pcs',
  unit_cost NUMERIC NOT NULL DEFAULT 0,
  total_cost NUMERIC NOT NULL DEFAULT 0,
  department TEXT,
  reference_no TEXT,
  dealer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT,
  performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inventory_purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number TEXT NOT NULL UNIQUE,
  dealer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dealer_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'accepted', 'dispatched', 'delivered', 'cancelled')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  expected_delivery_date DATE,
  invoice_number TEXT,
  challan_note TEXT,
  admin_notes TEXT,
  dealer_notes TEXT,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.temple_dealers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_purchase_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admin manage dealers" ON public.temple_dealers;
CREATE POLICY "Super admin manage dealers"
  ON public.temple_dealers FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "Admins read dealers" ON public.temple_dealers;
CREATE POLICY "Admins read dealers"
  ON public.temple_dealers FOR SELECT
  USING (public.has_role(auth.uid(), 'admin') OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Dealer update own profile" ON public.temple_dealers;
CREATE POLICY "Dealer update own profile"
  ON public.temple_dealers FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins manage inventory_transactions" ON public.inventory_transactions;
CREATE POLICY "Admins manage inventory_transactions"
  ON public.inventory_transactions FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "Admins manage purchase orders" ON public.inventory_purchase_orders;
CREATE POLICY "Admins manage purchase orders"
  ON public.inventory_purchase_orders FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "Dealers view and update own POs" ON public.inventory_purchase_orders;
CREATE POLICY "Dealers view and update own POs"
  ON public.inventory_purchase_orders FOR SELECT
  USING (auth.uid() = dealer_user_id);

DROP POLICY IF EXISTS "Dealers update own POs" ON public.inventory_purchase_orders;
CREATE POLICY "Dealers update own POs"
  ON public.inventory_purchase_orders FOR UPDATE
  USING (auth.uid() = dealer_user_id)
  WITH CHECK (auth.uid() = dealer_user_id);
