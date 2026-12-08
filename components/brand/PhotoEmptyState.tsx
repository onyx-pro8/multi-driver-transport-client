import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * An empty list shown as a photo and a short note on what will appear and how to get it there.
 * The photo sits on the left from sm up and on top on phones.
 */
export function PhotoEmptyState({
  photo,
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  photo: StaticImageData;
  icon?: LucideIcon;
  title: string;
  text: string;
  action?: { label: string; href: string; icon?: LucideIcon; variant?: "primary" | "outline" };
  className?: string;
}) {
  const ActionIcon = action?.icon;
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="relative h-40 sm:h-auto sm:min-h-[240px]">
          <Image
            src={photo}
            alt=""
            fill
            placeholder="blur"
            sizes="(min-width: 1280px) 400px, (min-width: 640px) 40vw, 100vw"
            className="object-cover"
          />
        </div>
        <div className="flex flex-col items-start justify-center gap-2 p-6 sm:p-8">
          {Icon ? (
            <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Icon className="h-5 w-5" />
            </span>
          ) : null}
          <p className="text-lg font-semibold">{title}</p>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{text}</p>
          {action ? (
            <Link
              href={action.href}
              className={cn(
                "mt-3 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium transition-colors",
                action.variant === "outline"
                  ? "border border-border bg-card hover:bg-muted"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              )}
            >
              {ActionIcon ? <ActionIcon className="h-4 w-4" /> : null}
              {action.label}
            </Link>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
