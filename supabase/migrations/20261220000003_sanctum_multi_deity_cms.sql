-- Migration: Dynamic Daily Sanctum CMS, Multi-Deity Shrines (Mahadev, Maa Laxmi, Ganesh Ji, Hanuman Ji), and Admin Audio Controls

-- 1. Global Sanctum Settings (Background Bhajan/Mantra Autoplay & Daily Sanctuary Banner)
CREATE TABLE IF NOT EXISTS public.temple_sanctum_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  background_audio_url TEXT,
  background_audio_title TEXT NOT NULL DEFAULT 'ॐ नमः शिवाय · Shiv Panchakshara Mantra',
  auto_play_audio BOOLEAN NOT NULL DEFAULT true,
  daily_darshan_heading TEXT NOT NULL DEFAULT 'Har Har Mahadev · Aaj Ke Darshan',
  daily_note TEXT,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.temple_sanctum_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read temple sanctum settings" ON public.temple_sanctum_settings;
CREATE POLICY "Public can read temple sanctum settings"
  ON public.temple_sanctum_settings
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage temple sanctum settings" ON public.temple_sanctum_settings;
CREATE POLICY "Admins can manage temple sanctum settings"
  ON public.temple_sanctum_settings
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

INSERT INTO public.temple_sanctum_settings (background_audio_title, auto_play_audio, daily_darshan_heading)
SELECT 'ॐ नमः शिवाय · Shiv Panchakshara Mantra', true, 'Har Har Mahadev · Aaj Ke Darshan'
WHERE NOT EXISTS (SELECT 1 FROM public.temple_sanctum_settings);

-- 2. Temple Deities / Multi-Shrine Registry (Daily CMS-editable Photos, Dual/Single Target Anchors, Per-Deity Mantra & Audio)
CREATE TABLE IF NOT EXISTS public.temple_deities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  hindi_name TEXT,
  subtitle TEXT,
  icon_emoji TEXT DEFAULT '🔱',
  avatar_url TEXT,
  abhishek_image_url TEXT,
  shringar_image_url TEXT,
  shrine_mode TEXT NOT NULL DEFAULT 'twin_abhishek' CHECK (shrine_mode IN ('twin_abhishek', 'single_abhishek', 'darshan_puja')),
  left_target_x DOUBLE PRECISION NOT NULL DEFAULT 0.275,
  left_target_y DOUBLE PRECISION NOT NULL DEFAULT 0.305,
  right_target_x DOUBLE PRECISION NOT NULL DEFAULT 0.685,
  right_target_y DOUBLE PRECISION NOT NULL DEFAULT 0.335,
  mantra_title TEXT DEFAULT 'ॐ नमः शिवाय',
  mantra_text TEXT DEFAULT 'ॐ नमः शिवाय। हर हर महादेव॥',
  audio_url TEXT,
  audio_title TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_temple_deities_order
  ON public.temple_deities (is_active, sort_order ASC);

ALTER TABLE public.temple_deities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active temple deities" ON public.temple_deities;
CREATE POLICY "Public can view active temple deities"
  ON public.temple_deities
  FOR SELECT
  USING (
    is_active = true
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

DROP POLICY IF EXISTS "Admins can manage temple deities" ON public.temple_deities;
CREATE POLICY "Admins can manage temple deities"
  ON public.temple_deities
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

-- Seed Shri Kailash Mahadev Temple Deities (Twin Shivlings + Maa Laxmi + Shri Ganesh Ji + Sankat Mochan Hanuman Ji)
INSERT INTO public.temple_deities (
  slug, name, hindi_name, subtitle, icon_emoji,
  abhishek_image_url, shringar_image_url, shrine_mode,
  left_target_x, left_target_y, right_target_x, right_target_y,
  mantra_title, mantra_text, sort_order, is_active
)
SELECT * FROM (
  VALUES
    (
      'kailash-mahadev',
      'Baba Kailash Mahadev',
      'बाबा कैलाश महादेव',
      'Twin Shivlings · Garbhagriha',
      '🔱',
      '/images/sanctum/twin-shivling-abhishek.jpg',
      '/images/sanctum/twin-shivling-shringar.jpg',
      'twin_abhishek',
      0.275, 0.305, 0.685, 0.335,
      'Shiv Panchakshara Mantra',
      'ॐ नमः शिवाय। गङ्गाधराय शिवशङ्कराय नमः॥',
      1, true
    ),
    (
      'maa-laxmi',
      'Maa Laxmi & Parvati',
      'माँ लक्ष्मी एवं माता पार्वती',
      'Annapurna & Vaibhav Shrine',
      '🪷',
      NULL,
      '/images/sanctum/twin-shivling-shringar.jpg',
      'darshan_puja',
      0.50, 0.36, 0.50, 0.36,
      'Shri Mahalaxmi Mantra',
      'ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद ॐ महादेव्यै नमः॥',
      2, true
    ),
    (
      'ganesh-ji',
      'Shri Ganesh Ji',
      'श्री गणेश जी',
      'Vighnaharta Pratham Pujya',
      '🐘',
      NULL,
      '/images/sanctum/twin-shivling-shringar.jpg',
      'darshan_puja',
      0.50, 0.36, 0.50, 0.36,
      'Vakratunda Mahakaya Mantra',
      'ॐ गं गणपतये नमः। वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ॥',
      3, true
    ),
    (
      'hanuman-ji',
      'Shri Hanuman Ji',
      'श्री संकट मोचन हनुमान जी',
      'Rudravatar Veer Hanuman',
      '🚩',
      NULL,
      '/images/sanctum/twin-shivling-shringar.jpg',
      'darshan_puja',
      0.50, 0.36, 0.50, 0.36,
      'Hanuman Gayatri Mantra',
      'ॐ हं हनुमते नमः। अञ्जनीसुताय विद्महे महाबलाय धीमहि॥',
      4, true
    )
) AS v(
  slug, name, hindi_name, subtitle, icon_emoji,
  abhishek_image_url, shringar_image_url, shrine_mode,
  left_target_x, left_target_y, right_target_x, right_target_y,
  mantra_title, mantra_text, sort_order, is_active
)
WHERE NOT EXISTS (SELECT 1 FROM public.temple_deities);

-- 3. Per-step Vedic Ritual Pandit Mantra Audio URLs (Steps 1..14)
ALTER TABLE public.temple_sanctum_settings
  ADD COLUMN IF NOT EXISTS step_audio_urls JSONB NOT NULL DEFAULT '{}'::jsonb;


