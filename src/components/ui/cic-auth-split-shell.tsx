import * as React from "react";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { siteConfig } from "@/config/site";

export interface AuthHighlightItem {
  icon: LucideIcon;
  title: string;
  description: string;
}

export interface CicAuthSplitShellProps {
  portalSubLabel: string;
  heroWhiteLine: string;
  heroBrandLine: string;
  heroSubtitle: string;
  highlights: AuthHighlightItem[];
  heading: string;
  subheading: string;
  children: React.ReactNode;
}

export function CicAuthSplitShell({
  portalSubLabel,
  heroWhiteLine,
  heroBrandLine,
  heroSubtitle,
  highlights,
  heading,
  subheading,
  children,
}: CicAuthSplitShellProps) {
  return (
    <div className="grid min-h-screen w-full grid-cols-1 bg-white lg:grid-cols-2">
      {/* Left 50% Dark Navy Brand Showcase (Single Logo, Borderless Highlights, Single Footer) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-[440px] w-[440px] rounded-full border border-white/[0.04]" />
        <div className="pointer-events-none absolute -right-10 -top-10 h-[320px] w-[320px] rounded-full border border-white/[0.03]" />

        {/* Single Official Logo (Top Left) */}
        <div className="relative z-10 flex items-center gap-3.5">
          <Image
            src="/images/cic-logo.png"
            alt={siteConfig.companyFullName}
            width={180}
            height={108}
            priority
            className="h-10 w-auto object-contain"
          />
          <div>
            <div className="text-lg font-bold tracking-tight text-white">
              {siteConfig.brandName.toUpperCase()}
            </div>
            <div className="text-xs text-slate-400">{portalSubLabel}</div>
          </div>
        </div>

        {/* Center Hero + Borderless Timeline Highlights (Zero False-Affordance Boxes) */}
        <div className="relative z-10 my-auto max-w-lg space-y-10 py-8">
          <div>
            <h2 className="text-[40px] font-bold leading-[1.15] tracking-tight text-white">
              {heroWhiteLine}
              <span className="block text-brand-500">{heroBrandLine}</span>
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-400">
              {heroSubtitle}
            </p>
          </div>

          <div className="relative space-y-6 pl-1">
            {/* Subtle vertical connector line */}
            <div className="pointer-events-none absolute bottom-4 left-[19px] top-4 w-px bg-white/10" />

            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="relative flex items-start gap-4">
                  <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-brand-400 ring-1 ring-white/10">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  </div>
                  <div className="pt-0.5">
                    <div className="text-sm font-semibold text-white">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[13px] leading-relaxed text-slate-400">
                      {item.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Single Copyright & Support Footer */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-5 text-xs text-slate-400">
          <span>© 2026 {siteConfig.companyFullName}</span>
          <span>Hotline hỗ trợ: {siteConfig.contact.hotline}</span>
        </div>
      </div>

      {/* Right 50% Clean Left-Aligned Auth Workspace (Zero Duplicate Logo / Footer / Divider) */}
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 py-12 sm:px-12">
        <div className="w-full max-w-[400px] space-y-7">
          {/* Mobile-only Logo (hidden on Desktop where left column shows Logo) */}
          <div className="lg:hidden">
            <Image
              src="/images/cic-logo.png"
              alt="CIC Since 1990"
              width={160}
              height={96}
              priority
              className="h-9 w-auto object-contain"
            />
          </div>

          <div className="space-y-1.5 text-left">
            <h1 className="text-[26px] font-bold tracking-tight text-slate-900">
              {heading}
            </h1>
            <p className="text-[13px] text-slate-500">{subheading}</p>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
