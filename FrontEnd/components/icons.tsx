import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 22) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

// Tab icons — paths from the prototype
const TAB_PATHS = {
  home: ["M3.6 10.4 12 3.8l8.4 6.6v8.4a1.4 1.4 0 0 1-1.4 1.4h-4.2v-5.6H9.2v5.6H5A1.4 1.4 0 0 1 3.6 18.8z"],
  stores: ["M4.2 9.6h15.6v9.2a1.4 1.4 0 0 1-1.4 1.4H5.6a1.4 1.4 0 0 1-1.4-1.4z", "M3.4 9.6 5.7 4.2h12.6l2.3 5.4", "M9.7 20.2v-4.8h4.6v4.8"],
  saved: ["M7 3.8h10a1.2 1.2 0 0 1 1.2 1.2v15.2L12 16.9l-6.2 3.3V5a1.2 1.2 0 0 1 1.2-1.2z"],
  profile: ["M12 4.6a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4z", "M4.8 20.2c0-3.7 3.2-5.8 7.2-5.8s7.2 2.1 7.2 5.8"],
} as const;

export type TabKind = keyof typeof TAB_PATHS;

export function TabIcon({ kind, filled, size = 23, ...rest }: P & { kind: TabKind; filled?: boolean }) {
  return (
    <svg {...base(size)} strokeWidth={filled ? 1.1 : 1.6} {...rest}>
      {TAB_PATHS[kind].map((d, i) => (
        <path key={i} d={d} fill={filled && i === 0 ? "currentColor" : "none"} />
      ))}
    </svg>
  );
}

export const BookmarkIcon = ({ filled, size, ...r }: P & { filled?: boolean }) => (
  <svg {...base(size ?? 18)} viewBox="0 0 22 23" {...r}>
    <path d="M6 3.2h10a1 1 0 0 1 1 1v15.6L11 15.6 5 19.8V4.2a1 1 0 0 1 1-1z" fill={filled ? "currentColor" : "none"} />
  </svg>
);

export const CloseIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 18)} viewBox="0 0 22 22" {...r}>
    <path d="M5 5l12 12M17 5L5 17" />
  </svg>
);

export const BackIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 18)} {...r}>
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </svg>
);

export const FlipIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 20)} viewBox="0 0 22 22" {...r}>
    <rect x="3" y="6.5" width="16" height="11.5" rx="2" />
    <path d="M8 6.5l1.4-2.5h3.2L14 6.5" />
    <path d="M8.6 12.6a2.6 2.6 0 0 1 4.6-1.6M13.4 11.8a2.6 2.6 0 0 1-4.6 1.6" />
    <path d="M13.4 9.6V11h-1.4M8.6 14.4V13H10" />
  </svg>
);

export const GalleryIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 20)} {...r}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.2" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="m20.5 16-4.6-4.6L7 19.5" />
  </svg>
);

export const ArrowUpRight = ({ size, ...r }: P) => (
  <svg {...base(size ?? 16)} {...r}>
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
);

export const ArrowRight = ({ size, ...r }: P) => (
  <svg {...base(size ?? 14)} {...r}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const SearchIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 18)} {...r}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </svg>
);

export const SunIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 17)} {...r}>
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6" />
  </svg>
);

export const MoonIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 17)} {...r}>
    <path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z" />
  </svg>
);

export const AutoIcon = ({ size, ...r }: P) => (
  <svg {...base(size ?? 17)} {...r}>
    <circle cx="12" cy="12" r="8.2" />
    <path d="M12 3.8v16.4" />
    <path d="M12 3.8a8.2 8.2 0 0 1 0 16.4z" fill="currentColor" stroke="none" />
  </svg>
);

export const CheckIcon = ({ size, ...r }: P) => (
  <svg width={size ?? 30} height={size ?? 30} viewBox="0 0 20 20" fill="currentColor" aria-hidden {...r}>
    <path fillRule="evenodd" clipRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
  </svg>
);

export const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);
