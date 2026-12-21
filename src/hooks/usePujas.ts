import { useQuery, QueryClientContext } from "@tanstack/react-query";
import { useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import { normalizePujaRecord, type NormalizedPuja } from "@/lib/pujaCms";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";

const FEATURED_PUJAS_SWR_KEY = "kailash_featured_pujas_swr";

export async function fetchActivePujas(): Promise<NormalizedPuja[]> {
  const { data, error } = await (supabase.from("pujas" as any) as any)
    .select("*, puja_categories(*), puja_details(*), puja_booking_settings(*), puja_seo(*), puja_media(*), puja_benefits(*)")
    .eq("is_active", true);

  if (error) throw error;
  const rows = (data || []) as Array<Record<string, unknown>>;
  const normalized = rows
    .map((row) => normalizePujaRecord(row as any))
    .filter((puja) => puja.active !== false)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  writeSwrCache(FEATURED_PUJAS_SWR_KEY, normalized);
  return normalized;
}

export function selectFeaturedPujas(pujas: NormalizedPuja[], limit = 4): NormalizedPuja[] {
  if (!Array.isArray(pujas) || pujas.length === 0) return [];
  const sorted = [...pujas].sort(
    (a, b) => Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
  return sorted.slice(0, limit);
}

export function useFeaturedPujas(limit = 4) {
  const queryClient = useContext(QueryClientContext);

  if (!queryClient) {
    return {
      data: [] as NormalizedPuja[],
      isLoading: false,
      isError: false,
      error: null,
    };
  }

  return useQuery({
    queryKey: ["pujas", "featured", limit],
    initialData: () => {
      const cached = readSwrCache<NormalizedPuja[]>(FEATURED_PUJAS_SWR_KEY);
      return cached ? selectFeaturedPujas(cached, limit) : undefined;
    },
    queryFn: async () => {
      const all = await fetchActivePujas();
      return selectFeaturedPujas(all, limit);
    },
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });
}
