import Link from "next/link";
import { BrandWordmark } from "@/components/brand/BrandMark";
import { JOIN_LINKS, PUBLIC_LINKS } from "./publicLinks";

/** The dark footer under the homepage and every public page. */
export function PublicFooter() {
  return (
    <footer className="bg-charcoal text-white dark:bg-[#090b09]">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-6 py-12 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 lg:col-span-1">
          <Link href="/" aria-label="MDTMS home" className="inline-block">
            <BrandWordmark inverted />
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
            Multi-driver delivery for local sellers: each order relayed from driver to driver, with Pit-Stops on the
            way.
          </p>
        </div>
        <FooterColumn title="Explore">
          {PUBLIC_LINKS.map((link) => (
            <FooterLink key={link.href} href={link.href}>
              {link.label}
            </FooterLink>
          ))}
        </FooterColumn>
        <FooterColumn title="Join as">
          {JOIN_LINKS.map(({ role, label }) => (
            <FooterLink key={role} href={`/register?role=${role}`}>
              {label}
            </FooterLink>
          ))}
        </FooterColumn>
        <FooterColumn title="Account">
          <FooterLink href="/login">Sign in</FooterLink>
          <FooterLink href="/register">Create account</FooterLink>
          <FooterLink href="/forgot-password">Reset password</FooterLink>
        </FooterColumn>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-6 py-5 text-[13px] text-white/50">
          &copy; {new Date().getFullYear()} MDTMS · Multi-Driver Transport Management System
        </p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-white">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-white/60">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="transition-colors hover:text-white">
        {children}
      </Link>
    </li>
  );
}
