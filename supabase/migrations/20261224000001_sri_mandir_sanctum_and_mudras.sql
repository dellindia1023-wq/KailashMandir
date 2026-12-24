-- Database schema for Sri Mandir 6-tab Offerings Catalog & Punya Mudra Economy
CREATE TABLE IF NOT EXISTS public.temple_offering_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_key TEXT NOT NULL UNIQUE,
  tab_key TEXT NOT NULL CHECK (tab_key IN ('phool', 'vadya', 'sajawat', 'thali', 'dhoop_deep', 'samagri_bhog')),
  title_hi TEXT NOT NULL,
  title_en TEXT NOT NULL,
  subtitle_hi TEXT,
  mudra_cost INTEGER NOT NULL DEFAULT 0,
  mudra_reward INTEGER NOT NULL DEFAULT 2,
  is_free_default BOOLEAN NOT NULL DEFAULT false,
  deity_scope TEXT NOT NULL DEFAULT 'all',
  effect_key TEXT NOT NULL,
  asset_url TEXT,
  audio_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.devotee_punya_wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_key TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  mudras_balance INTEGER NOT NULL DEFAULT 0,
  unlocked_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  selected_thali_key TEXT NOT NULL DEFAULT 'thali_classic',
  selected_mala_key TEXT NOT NULL DEFAULT 'sajawat_pushpa_mala',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.temple_offering_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devotee_punya_wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read temple_offering_items" ON public.temple_offering_items;
CREATE POLICY "Public read temple_offering_items"
  ON public.temple_offering_items FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin manage temple_offering_items" ON public.temple_offering_items;
CREATE POLICY "Admin manage temple_offering_items"
  ON public.temple_offering_items FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "Public read/upsert own devotee_punya_wallets" ON public.devotee_punya_wallets;
CREATE POLICY "Public read/upsert own devotee_punya_wallets"
  ON public.devotee_punya_wallets FOR ALL USING (true) WITH CHECK (true);
