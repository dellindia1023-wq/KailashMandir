-- Extend public.profiles with devotee demographic & spiritual sankalp fields + priest credentials,
-- sync email/OAuth details on sign-in, and allow verified HTTPS OAuth avatars.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS gotra TEXT,
  ADD COLUMN IF NOT EXISTS date_of_birth DATE,
  ADD COLUMN IF NOT EXISTS gender TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS rashi TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_opt_in BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS specialization TEXT,
  ADD COLUMN IF NOT EXISTS experience_years TEXT,
  ADD COLUMN IF NOT EXISTS languages TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS is_available BOOLEAN NOT NULL DEFAULT true;

-- Backfill email from auth.users for existing profiles
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.user_id = u.id
  AND (p.email IS NULL OR p.email = '');

-- Update avatar URL validation trigger to allow Supabase storage URLs and verified HTTPS Google/Facebook OAuth avatars
CREATE OR REPLACE FUNCTION public.validate_avatar_url()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.avatar_url IS NULL OR btrim(NEW.avatar_url) = '' THEN
    NEW.avatar_url := NULL;
    RETURN NEW;
  END IF;

  IF NEW.avatar_url LIKE '%/storage/v1/object/public/avatars/%'
     OR NEW.avatar_url LIKE 'https://%.supabase.co/storage/%'
     OR NEW.avatar_url LIKE 'https://%.googleusercontent.com/%'
     OR NEW.avatar_url LIKE 'https://lh3.googleusercontent.com/%'
     OR NEW.avatar_url LIKE 'https://graph.facebook.com/%'
     OR NEW.avatar_url LIKE 'https://platform-lookaside.fbsbx.com/%'
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Avatar URL must point to an approved storage location or OAuth profile photo';
END;
$$;

-- Update handle_new_user trigger so signups / OAuth sign-ins populate name, email, phone & avatar cleanly
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  derived_name TEXT;
  derived_avatar TEXT;
  derived_phone TEXT;
BEGIN
  derived_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data->>'name'), ''),
    initcap(replace(replace(split_part(COALESCE(NEW.email, ''), '@', 1), '.', ' '), '_', ' '))
  );
  derived_avatar := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data->>'avatar_url'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data->>'picture'), '')
  );
  derived_phone := COALESCE(
    NULLIF(btrim(NEW.phone), ''),
    NULLIF(btrim(NEW.raw_user_meta_data->>'phone'), '')
  );

  INSERT INTO public.profiles (user_id, full_name, email, avatar_url, phone)
  VALUES (NEW.id, NULLIF(btrim(derived_name), ''), NEW.email, derived_avatar, derived_phone)
  ON CONFLICT (user_id) DO UPDATE SET
    email = COALESCE(NULLIF(public.profiles.email, ''), EXCLUDED.email),
    full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name),
    avatar_url = COALESCE(NULLIF(public.profiles.avatar_url, ''), EXCLUDED.avatar_url),
    phone = COALESCE(NULLIF(public.profiles.phone, ''), EXCLUDED.phone);

  RETURN NEW;
END;
$$;
