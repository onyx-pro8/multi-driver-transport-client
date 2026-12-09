import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The MDTMS logo: the original hexagon route mark from `public/logo.png`
 * (also the favicon). It has a transparent background, so it reads on
 * light pages and on the dark sidebar, footer and photo panels alike.
 */
export function BrandMark({ className, title = "MDTMS" }: { className?: string; title?: string }) {
  return (
    <Image
      src="/logo.png"
      alt={title}
      width={48}
      height={48}
      className={cn("h-11 w-11 shrink-0", className)}
    />
  );
}

export function BrandWordmark({
  className,
  textClassName,
  inverted = false,
}: {
  className?: string;
  /** Classes for the name beside the logo, e.g. to hide it in the minimised sidebar. */
  textClassName?: string;
  inverted?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <BrandMark />
      <span className={cn("leading-tight", textClassName)}>
        <span className={cn("block text-sm font-bold tracking-tight", inverted ? "text-white" : "text-foreground")}>
          MDTMS
        </span>
        <span className={cn("block text-[11px]", inverted ? "text-white/60" : "text-muted-foreground")}>
          Multi-Driver Transport
        </span>
      </span>
    </span>
  );
}
