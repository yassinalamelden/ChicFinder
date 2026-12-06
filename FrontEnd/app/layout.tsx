import type { Metadata, Viewport } from "next";
import { Anton, DM_Sans } from "next/font/google";
import "./globals.css";
import { MotionProvider, Toaster } from "@/components/motion";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider, THEME_BOOT_SCRIPT } from "@/contexts/ThemeContext";

// One pairing: Anton for the one big line on each screen, DM Sans for everything else.
const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton" });
const dmSans = DM_Sans({ weight: ["400", "500", "600"], subsets: ["latin"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: "ChicFinder",
  description: "Photograph an outfit and see which Egyptian stores sell the pieces.",
  appleWebApp: { capable: true, title: "ChicFinder", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edeae2" },
    { media: "(prefers-color-scheme: dark)", color: "#171613" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${anton.variable} ${dmSans.variable} h-full antialiased`}
    >
      <head>
        {/* Apply the saved theme before first paint (no light→dark flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-bg text-ink">
        <ThemeProvider>
          <MotionProvider>
            <AuthProvider>{children}</AuthProvider>
            <Toaster />
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
