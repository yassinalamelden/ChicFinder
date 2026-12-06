"use client";

import { useRouter } from "next/navigation";
import { AutoIcon, MoonIcon, SunIcon } from "@/components/icons";
import { RollingNumber } from "@/components/motion";
import { PageHeader, SegmentedControl, btnSecondary } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemePref } from "@/contexts/ThemeContext";
import { recentsStore, savedStore, searchCountStore } from "@/lib/stores";
import { showToast } from "@/lib/toast";

/** Clears a store at once and offers Undo, instead of asking first. */
function clearWithUndo<T>(store: { get: () => T[]; set: (v: T[]) => void }, noun: [string, string]) {
  const before = store.get();
  store.set([]);
  showToast(`Cleared ${before.length} ${before.length === 1 ? noun[0] : noun[1]}`, {
    label: "Undo",
    run: () => store.set(before),
  });
}

function Row({ label, value, action }: { label: string; value: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
      <div className="flex min-w-0 flex-col">
        <span className="text-[15px]">{label}</span>
        {action && <span className="text-[13px] text-muted">{value}</span>}
      </div>
      {action ?? <span className="text-[15px] text-muted">{value}</span>}
    </div>
  );
}

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const { pref, setPref } = useTheme();
  const router = useRouter();
  const searches = searchCountStore.use();
  const saved = savedStore.use();
  const recents = recentsStore.use();

  const email = user?.email ?? (user?.isAnonymous ? "Guest" : "Signed in");
  const initial = (user?.displayName ?? user?.email ?? "C").trim()[0]?.toUpperCase();
  const since = user?.metadata.creationTime ? new Date(user.metadata.creationTime).getFullYear() : null;

  const logout = async () => {
    await signOut();
    router.replace("/login");
  };

  const clearBtn = (onClick: () => void) => (
    <button type="button" onClick={onClick} className="press -mr-2 h-11 rounded-full px-3 text-[15px] text-danger">
      Clear
    </button>
  );

  return (
    <>
      <PageHeader title="Profile" large />
      <div className="flex flex-col gap-8 px-5 pb-8 pt-4">
        <div className="flex items-center gap-4">
          <div className="flex size-14 flex-none items-center justify-center rounded-full bg-raised text-[20px] font-medium">
            {initial}
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-[16px] font-medium">{email}</span>
            {since && <span className="text-[13px] text-muted">Member since {since}</span>}
          </div>
        </div>

        <div className="flex gap-10 px-1">
          {[
            { n: searches, label: searches === 1 ? "Search" : "Searches" },
            { n: saved.length, label: "Saved" },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-1">
              <RollingNumber value={s.n} className="text-[30px] font-medium leading-none" />
              <span className="text-[13px] text-muted">{s.label}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="px-1 text-[13px] text-muted">On this phone</h2>
          <div className="flex flex-col rounded-[16px] bg-surf py-1">
            <Row label="Currency" value="EGP" />
            <Row label="Region" value="Egypt" />
            <Row
              label="Search history"
              value={recents.length ? `${recents.length} ${recents.length === 1 ? "scan" : "scans"}` : "Empty"}
              action={recents.length ? clearBtn(() => clearWithUndo(recentsStore, ["search", "searches"])) : undefined}
            />
            <Row
              label="Saved items"
              value={saved.length ? `${saved.length} ${saved.length === 1 ? "piece" : "pieces"}` : "Empty"}
              action={saved.length ? clearBtn(() => clearWithUndo(savedStore, ["saved piece", "saved pieces"])) : undefined}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="px-1 text-[13px] text-muted">Appearance</h2>
          <SegmentedControl<ThemePref>
            label="Appearance"
            value={pref}
            onChange={setPref}
            options={[
              { value: "light", label: "Light", icon: <SunIcon /> },
              { value: "dark", label: "Dark", icon: <MoonIcon /> },
              { value: "system", label: "Auto", icon: <AutoIcon /> },
            ]}
          />
        </div>

        <button type="button" onClick={logout} className={`${btnSecondary} w-full text-muted`}>
          Sign out
        </button>
      </div>
    </>
  );
}
