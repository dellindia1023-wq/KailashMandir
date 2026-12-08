import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Heart, Clock, ArrowRight, Loader2, Trash2, BookOpen } from "lucide-react";

interface FavoritePuja {
  id: string;
  puja_id: string;
  created_at: string;
  pujas: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    duration_minutes: number | null;
    category: string | null;
    puja_seo?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
  } | null;
}

const getPujaHref = (puja: FavoritePuja["pujas"]) => {
  if (!puja) return "/dashboard/pujas";
  const seo = Array.isArray(puja.puja_seo) ? puja.puja_seo[0] : puja.puja_seo;
  return seo?.slug ? `/dashboard/pujas/${seo.slug}` : "/dashboard/pujas";
};

const UserFavorites = () => {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<FavoritePuja[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("favorite_pujas")
      .select("id, puja_id, created_at, pujas (id, name, description, price, duration_minutes, category, puja_seo (slug))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setFavorites(((data as unknown as FavoritePuja[]) || []).filter((f) => Boolean(f.pujas)));
        setLoading(false);
      });
  }, [user]);

  const removeFavorite = async (id: string) => {
    const { error } = await supabase.from("favorite_pujas").delete().eq("id", id);
    if (error) {
      toast.error("Failed to remove");
    } else {
      toast.success("Removed from favorites");
      setFavorites((f) => f.filter((x) => x.id !== id));
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (favorites.length === 0) {
    return (
      <Card className="rounded-3xl border border-border/70 text-center py-14 shadow-sm">
        <CardContent>
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
            <Heart className="h-7 w-7" />
          </div>
          <h3 className="font-heading text-xl font-semibold mb-2">No Favorite Pujas Yet</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-5">
            Save your preferred rituals to revisit and book auspicious dates quickly.
          </p>
          <Link to="/dashboard/pujas">
            <Button className="bg-gradient-saffron hover:opacity-90 text-primary-foreground">
              Browse Pujas <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs">
        <div>
          <h2 className="font-heading text-2xl font-bold text-foreground">Favorite Pujas</h2>
          <p className="text-sm text-muted-foreground">
            Your curated collection of sacred pujas ({favorites.length} saved).
          </p>
        </div>
        <Link to="/dashboard/pujas">
          <Button variant="outline" className="border-primary/30 text-primary hover:bg-primary/5">
            <BookOpen className="h-4 w-4 mr-2" />
            Explore All Pujas
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {favorites.map((fav) => {
          if (!fav.pujas) return null;
          const pujaHref = getPujaHref(fav.pujas);
          return (
            <Card
              key={fav.id}
              className="rounded-2xl border border-border/70 hover:border-primary/40 hover:shadow-lg transition-all flex flex-col justify-between"
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <Badge className="bg-primary/10 text-primary border border-primary/20 text-xs">
                    {fav.pujas.category || "Sacred Puja"}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${fav.pujas.name} from favorites`}
                    onClick={() => removeFavorite(fav.id)}
                    className="text-destructive hover:bg-destructive/10 h-8 w-8 rounded-full"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <CardTitle className="font-heading text-lg pt-1">{fav.pujas.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {fav.pujas.description || "Book this auspicious Vedic ritual with temple priests."}
                </p>
                <div className="flex items-center justify-between border-t border-border/60 pt-3">
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4 text-primary" />
                    <span>{fav.pujas.duration_minutes || 60} mins</span>
                  </div>
                  <p className="font-heading font-bold text-lg text-primary">
                    ₹{Number(fav.pujas.price || 0).toLocaleString("en-IN")}
                  </p>
                </div>
                <Link to={pujaHref} className="block">
                  <Button className="w-full bg-gradient-saffron hover:opacity-90 text-primary-foreground">
                    Book Now <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default UserFavorites;
