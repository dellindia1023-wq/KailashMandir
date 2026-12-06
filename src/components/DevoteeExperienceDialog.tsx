import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { submitDevoteeTestimonial, type TestimonialSourceType } from "@/lib/devoteeTestimonials";

interface DevoteeExperienceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceType: TestimonialSourceType;
  bookingId?: string | null;
  donationId?: string | null;
  defaultName?: string;
  contextLabel?: string;
  onSubmitted?: () => void;
}

export function DevoteeExperienceDialog({
  open,
  onOpenChange,
  sourceType,
  bookingId,
  donationId,
  defaultName,
  contextLabel,
  onSubmitted,
}: DevoteeExperienceDialogProps) {
  const { user } = useAuth();
  const [name, setName] = useState(
    defaultName || (user?.user_metadata?.full_name as string) || ""
  );
  const [location, setLocation] = useState("Agra");
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) {
      toast.error("Please sign in to submit your testimonial");
      return;
    }
    if (!name.trim() || !reviewText.trim()) {
      toast.error("Please enter your name and experience");
      return;
    }

    setSubmitting(true);
    try {
      await submitDevoteeTestimonial({
        user_id: user.id,
        booking_id: bookingId || null,
        donation_id: donationId || null,
        source_type: sourceType,
        devotee_name: name.trim(),
        location: location.trim() || "Agra",
        rating,
        review_text: reviewText.trim(),
      });
      toast.success("Thank you! Your experience has been submitted for temple review. 🙏");
      setReviewText("");
      onOpenChange(false);
      onSubmitted?.();
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit experience");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">Share Your Temple Experience</DialogTitle>
          <DialogDescription>
            {contextLabel
              ? `Reflect on "${contextLabel}" — approved stories appear under Voices of Devotion.`
              : "Your blessings & feedback inspire fellow devotees visiting Kailash Mahadev Mandir."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rev-name">Your Name *</Label>
              <Input
                id="rev-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Devotee Name"
                required
              />
            </div>
            <div>
              <Label htmlFor="rev-city">City / Location</Label>
              <Input
                id="rev-city"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Agra"
              />
            </div>
          </div>

          <div>
            <Label>Rating *</Label>
            <div className="flex items-center gap-1.5 mt-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 rounded-md hover:bg-muted transition-colors"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating ? "fill-amber-400 text-amber-500" : "text-muted-foreground"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="rev-text">Your Experience / Review *</Label>
            <Textarea
              id="rev-text"
              rows={4}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share how your darshan, puja sankalp, or temple seva experience went..."
              required
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="w-full bg-gradient-saffron text-primary-foreground"
          >
            {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Submit Devotee Experience
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
