"use client";

import { LayoutGroup, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TabIcon, type TabKind } from "@/components/icons";
import { MORPH } from "@/components/motion";
import { cn } from "@/lib/utils";

const TABS: { kind: TabKind; label: string; href: string }[] = [
  { kind: "home", label: "Home", href: "/home" },
  { kind: "stores", label: "Stores", href: "/stores" },
  { kind: "saved", label: "Saved", href: "/saved" },
  { kind: "profile", label: "Profile", href: "/profile" },
];

function Tab({ kind, label, href, active }: (typeof TABS)[number] & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="press relative flex h-14 flex-1 flex-col items-center justify-center gap-1"
    >
      {/* The glass lozenge is one element that slides to whichever tab is current. */}
      {active && (
        <motion.span
          layoutId="tab-lozenge"
          transition={MORPH}
          className="absolute inset-x-1 inset-y-0 bg-[var(--glass-lozenge)]"
          style={{ borderRadius: 22 }}
        />
      )}
      <span className={cn("relative transition-colors duration-150", active ? "text-ink" : "text-faint")}>
        <TabIcon kind={kind} filled={active} size={22} />
      </span>
      <span
        className={cn(
          "relative whitespace-nowrap text-[11px] leading-none transition-colors duration-150",
          active ? "font-medium text-ink" : "text-faint",
        )}
      >
        {label}
      </span>
    </Link>
  );
}

export function TabBar() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px] px-3"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 16px)", viewTransitionName: "tabbar" }}
    >
      <LayoutGroup id="tabbar">
        <div
          className="liquid-glass pointer-events-auto flex items-center gap-1 rounded-[36px] p-2"
          style={{ "--side": "72px" } as React.CSSProperties}
        >
          {TABS.slice(0, 2).map((t) => (
            <Tab key={t.kind} {...t} active={isActive(t.href)} />
          ))}
          {/* The shutter: the app's one primary action, drawn as the camera's own button. */}
          <Link
            href="/scan"
            aria-label="Scan an outfit"
            className="press mx-1 flex h-14 w-14 flex-none items-center justify-center rounded-full bg-primary shadow-raised hover:bg-primary-hover"
          >
            <span className="block h-[42px] w-[42px] rounded-full border-2 border-on-primary/45" />
          </Link>
          {TABS.slice(2).map((t) => (
            <Tab key={t.kind} {...t} active={isActive(t.href)} />
          ))}
        </div>
      </LayoutGroup>
    </nav>
  );
}
