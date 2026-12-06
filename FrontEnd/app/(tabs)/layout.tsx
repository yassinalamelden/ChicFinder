import { RequireAuth } from "@/components/RequireAuth";
import { TabBar } from "@/components/TabBar";

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <div className="relative mx-auto min-h-dvh w-full max-w-[480px] pb-[120px] min-[520px]:border-x min-[520px]:border-line">
        {children}
      </div>
      <TabBar />
    </RequireAuth>
  );
}
