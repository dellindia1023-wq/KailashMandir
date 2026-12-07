-- ============================================================
-- Migration: Super Admin Controlled Donation & Analytics
--            View Permissions + Strict Super-Admin-Only Edits
-- ============================================================

CREATE TABLE IF NOT EXISTS public.admin_feature_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  can_view_donations BOOLEAN NOT NULL DEFAULT false,
  granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_feature_permissions_user
  ON public.admin_feature_permissions(user_id);

ALTER TABLE public.admin_feature_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_feature_permissions_read_own_or_sa" ON public.admin_feature_permissions;
CREATE POLICY "admin_feature_permissions_read_own_or_sa"
  ON public.admin_feature_permissions
  FOR SELECT
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'super_admin'));

DROP POLICY IF EXISTS "admin_feature_permissions_super_admin_manage" ON public.admin_feature_permissions;
CREATE POLICY "admin_feature_permissions_super_admin_manage"
  ON public.admin_feature_permissions
  FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- Helper function checking if a user is permitted to VIEW donations & donation analytics
CREATE OR REPLACE FUNCTION public.can_view_donations(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allowed BOOLEAN := false;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF public.has_role(p_user_id, 'super_admin') THEN
    RETURN true;
  END IF;

  IF NOT public.has_role(p_user_id, 'admin') THEN
    RETURN false;
  END IF;

  SELECT p.can_view_donations
  INTO v_allowed
  FROM public.admin_feature_permissions p
  WHERE p.user_id = p_user_id
  LIMIT 1;

  RETURN coalesce(v_allowed, false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.can_view_donations(UUID) TO authenticated;

-- Tighten public.donations RLS:
-- 1. SELECT: own donations OR super_admin OR explicitly permitted admin
DROP POLICY IF EXISTS "Admins can view all donations" ON public.donations;
DROP POLICY IF EXISTS "Donations readable by owner or authorized super_admin" ON public.donations;
CREATE POLICY "Donations readable by owner or authorized super_admin"
  ON public.donations
  FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'super_admin')
    OR public.can_view_donations(auth.uid())
  );

-- 2. UPDATE: Strictly Super Admin ONLY (regular admins cannot edit or mark paid)
DROP POLICY IF EXISTS "Admins can update any donation" ON public.donations;
DROP POLICY IF EXISTS "Super admins can update donations" ON public.donations;
CREATE POLICY "Super admins can update donations"
  ON public.donations
  FOR UPDATE
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- 3. DELETE: Strictly Super Admin ONLY (regular admins cannot delete even pending donations)
DROP POLICY IF EXISTS "Admins can delete donations" ON public.donations;
DROP POLICY IF EXISTS "Admins can delete pending donations and super admins can delete any" ON public.donations;
DROP POLICY IF EXISTS "Super admins can delete donations" ON public.donations;
CREATE POLICY "Super admins can delete donations"
  ON public.donations
  FOR DELETE
  USING (public.has_role(auth.uid(), 'super_admin'));
