import { cn } from "@/lib/utils";

interface TempleLogoProps {
  className?: string;
  sizeClass?: string;
  highRes?: boolean;
  alt?: string;
}

/**
 * Official Shri Kailash Mahadev Mandir, Agra emblem.
 * Uses transparent circular PNG assets generated from the official logo.
 */
export function TempleLogo({
  className,
  sizeClass = "w-10 h-10",
  highRes = false,
  alt = "Kailash Mahadev Mandir Agra Official Logo",
}: TempleLogoProps) {
  return (
    <img
      src={highRes ? "/logo.png?v=4" : "/icons/icon-192x192.png?v=4"}
      alt={alt}
      className={cn(
        "rounded-full object-cover shrink-0 shadow-sm ring-1 ring-gold/40 bg-[#1a0b0e]",
        sizeClass,
        className
      )}
    />
  );
}

export default TempleLogo;
