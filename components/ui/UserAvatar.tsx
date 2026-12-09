"use client";

import { useState } from "react";
import { cn, userInitials } from "@/lib/utils";

interface UserAvatarProps {
  name: string;
  /** Profile photo address; the initials show when it is empty or fails to load. */
  src?: string | null;
  /** Size, shape and text size, e.g. "h-9 w-9 rounded-full text-sm". */
  className?: string;
  /** Colours or a shadow for the initials tile, e.g. "bg-accent text-primary"; a photo is shown without them. */
  initialsClassName?: string;
}

/**
 * A person's profile photo, or their initials on the brand colour. The photo
 * has no background of its own, so a transparent picture sits straight on the page.
 */
export function UserAvatar({ name, src, className, initialsClassName }: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const photo = src && src !== failedSrc ? src : null;

  // `flex`, not `inline-flex`: inline, it would sit on the text baseline of the
  // link or box around it and leave a gap underneath, pushing it off-centre.
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden font-semibold",
        !photo && cn("bg-primary text-primary-foreground", initialsClassName),
        className
      )}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- profile photos come from Cloudinary, not the Next image pipeline
        <img src={photo} alt="" className="h-full w-full object-cover" onError={() => setFailedSrc(photo)} />
      ) : (
        <span aria-hidden>{userInitials(name)}</span>
      )}
    </span>
  );
}
