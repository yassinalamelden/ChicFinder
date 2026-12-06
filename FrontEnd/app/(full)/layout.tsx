import { RequireAuth } from "@/components/RequireAuth";

/** Full-screen flows (camera, product detail): no tab bar. */
export default function FullLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <div className="relative mx-auto min-h-dvh w-full max-w-[480px] min-[520px]:border-x min-[520px]:border-line">
        {children}
      </div>
    </RequireAuth>
  );
}
