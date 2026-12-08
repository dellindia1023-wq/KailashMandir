import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Megaphone } from "lucide-react";
import { format } from "date-fns";

interface Notice {
  id: string;
  title: string;
  description: string;
  priority: string;
  publish_date: string;
}

const PriestNotices = () => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNotices = async () => {
      const { data } = await supabase
        .from("notices")
        .select("id, title, description, priority, publish_date")
        .eq("is_active", true)
        .order("publish_date", { ascending: false });
      setNotices(data || []);
      setLoading(false);
    };
    void fetchNotices();
  }, []);

  const getPriorityBadge = (p: string) => {
    if (p === "urgent") return "bg-destructive/15 text-destructive border-destructive/30";
    if (p === "important") return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    return "bg-muted text-muted-foreground border-border";
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xs">
        <h2 className="font-heading text-2xl font-bold text-foreground">Temple Notice Board</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Active announcements, festival dates, and priest duty instructions from Temple Administration.
        </p>
      </div>
      <div className="space-y-4">
        {notices.length === 0 ? (
          <Card className="rounded-3xl border border-border/70 text-center py-14 shadow-sm">
            <CardContent>
              <Megaphone className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No active notices right now.</p>
            </CardContent>
          </Card>
        ) : (
          notices.map((n) => (
            <Card key={n.id} className="rounded-2xl border border-border/70 hover:border-primary/30 transition-colors shadow-xs">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="font-heading text-lg">{n.title}</CardTitle>
                  <Badge variant="outline" className={`capitalize ${getPriorityBadge(n.priority)}`}>
                    {n.priority}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground/90 whitespace-pre-wrap mb-3">{n.description}</p>
                <p className="text-xs text-muted-foreground">
                  Published: {format(new Date(n.publish_date), "dd MMM yyyy")}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default PriestNotices;
