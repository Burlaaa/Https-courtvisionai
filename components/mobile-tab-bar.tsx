"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Oggi", icon: "today" as const },
  { href: "/notte", label: "Notte", icon: "night" as const },
  { href: "/teams", label: "Squadre", icon: "teams" as const },
  { href: "/players", label: "Giocatori", icon: "players" as const },
  { href: "/insights", label: "Insights", icon: "insights" as const },
  { href: "/market", label: "Probabilità", icon: "market" as const },
  { href: "/picks", label: "Migliori", icon: "market" as const },
  { href: "/analyst", label: "AI", icon: "ai" as const },
];

function Icon({ name }: { name: (typeof TABS)[number]["icon"] }) {
  const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

  switch (name) {
    case "today":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 1.8" />
        </svg>
      );
    case "night":
      return (
        <svg {...common}>
          <path d="M20 14.6A8.6 8.6 0 0 1 9.4 4 8.6 8.6 0 1 0 20 14.6Z" />
        </svg>
      );
    case "teams":
      return (
        <svg {...common}>
          <path d="M12 3.2 19 6v5.4c0 4.2-2.8 7.5-7 9.4-4.2-1.9-7-5.2-7-9.4V6l7-2.8Z" />
          <path d="M9.5 12.2 11.4 14l3.4-3.6" />
        </svg>
      );
    case "players":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.6" />
          <path d="M5 20c.6-3.7 3.3-5.8 7-5.8s6.4 2.1 7 5.8" />
        </svg>
      );
    case "insights":
      return (
        <svg {...common}>
          <path d="M4 18.5h16" />
          <path d="M6 18V13" />
          <path d="M10.5 18V9.5" />
          <path d="M15 18V6.5" />
          <path d="M19.5 18V11" />
        </svg>
      );
    case "market":
      return (
        <svg {...common}>
          <path d="M4 19V5" />
          <path d="M4 19h16" />
          <path d="M7 15.5 11 11l3 2.6L20 7" />
        </svg>
      );
    case "ai":
      return (
        <svg {...common}>
          <path d="M12 3.5 13.6 9l5.4 1.7-5.4 1.7L12 18l-1.6-5.6L5 10.7 10.4 9 12 3.5Z" />
          <path d="M18.5 15.5 19.3 18l2.2.8-2.2.8-.8 2.4-.8-2.4-2.2-.8 2.2-.8.8-2.5Z" />
        </svg>
      );
  }
}

export function MobileTabBar() {
  const pathname = usePathname() || "/";

  return (
    <nav
      aria-label="Navigazione principale"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#0a0705]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-8">
        {TABS.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 px-0.5 py-2.5 text-[9px] font-medium tracking-wide transition ${
                active ? "text-[#c8ff4a]" : "text-white/45 active:text-white/80"
              }`}
            >
              <span
                className={`grid h-8 w-8 place-items-center rounded-xl transition ${
                  active ? "bg-[#c8ff4a]/12" : ""
                }`}
              >
                <Icon name={tab.icon} />
              </span>
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
