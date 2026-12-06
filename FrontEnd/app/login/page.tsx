"use client";

import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { motion, useAnimationControls } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GoogleIcon } from "@/components/icons";
import { ProductImage, SegmentedControl, btnPrimary, btnSecondary } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { getFeed } from "@/lib/api";
import { auth } from "@/lib/firebase";
import type { ProductSummary } from "@/types/api";

type Mode = "signin" | "signup";

const AUTH_ERRORS: Record<string, string> = {
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/missing-password": "Enter your password.",
  "auth/weak-password": "Use at least 6 characters for your password.",
  "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/user-not-found": "No account with that email. Try creating one.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
  "auth/popup-closed-by-user": "Google sign-in was closed before finishing.",
  "auth/network-request-failed": "Can't reach the sign-in server. Is the Firebase emulator running?",
};

const message = (e: unknown) =>
  e instanceof FirebaseError ? (AUTH_ERRORS[e.code] ?? e.message.replace("Firebase: ", "")) : "Something went wrong.";

/** A failed attempt must register: the fields shake once, 360ms. */
const SHAKE = { x: [0, -10, 10, -6, 6, -3, 0], transition: { duration: 0.36 } };

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [hero, setHero] = useState<ProductSummary[]>([]);
  const fields = useAnimationControls();
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    getFeed(6).then((f) => setHero(f.items)).catch(() => {});
  }, []);

  // Signed in (here, or already when /login was opened): go straight in.
  useEffect(() => {
    if (!loading && user) router.replace("/home");
  }, [loading, user, router]);

  /** Disables at once; shows "Signing in…" only if the wait passes 300ms. */
  const run = async (action: () => Promise<unknown>, shakeOnFail: boolean) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    pendingTimer.current = setTimeout(() => setPending(true), 300);
    try {
      await action();
    } catch (err) {
      setError(message(err));
      if (shakeOnFail) fields.start(SHAKE);
    } finally {
      clearTimeout(pendingTimer.current);
      setPending(false);
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      () =>
        mode === "signin"
          ? signInWithEmailAndPassword(auth, email.trim(), password)
          : createUserWithEmailAndPassword(auth, email.trim(), password),
      true,
    );
  };

  const google = () => run(() => signInWithPopup(auth, new GoogleAuthProvider()), false);

  const reset = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Enter your email first, then tap Forgot password.");
      fields.start(SHAKE);
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(`Reset link sent to ${email.trim()}.`);
    } catch (err) {
      setError(message(err));
    }
  };

  const signin = mode === "signin";
  const inputCls =
    "h-[52px] w-full rounded-[12px] bg-surf px-4 text-base text-ink outline-none shadow-[inset_0_0_0_1px_var(--line)] transition-shadow duration-150 placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--ink),0_0_0_4px_var(--focus-ring)]";

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      {/* Real catalog photos: the product's own content is the doorway. */}
      <div className="relative h-[260px] flex-none overflow-hidden ph-stripes">
        <div className="absolute inset-0 grid grid-cols-3 gap-0.5">
          {hero.slice(0, 3).map((p) => (
            <ProductImage key={p.id} src={p.image_url} alt="" width={480} eager className="h-full" />
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-bg" />
        <div className="pt-safe absolute inset-x-0 top-0 flex justify-center">
          <span className="mt-2 font-display text-[17px] uppercase tracking-[0.08em] text-white">ChicFinder</span>
        </div>
      </div>

      <form onSubmit={submit} className="flex flex-1 flex-col gap-5 px-5 pb-8 pt-4" noValidate>
        <h1 className="font-display text-[40px] uppercase leading-none tracking-[-0.01em]">
          {signin ? "Sign in" : "Create an account"}
        </h1>

        <SegmentedControl<Mode>
          label="Account"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
            setNotice(null);
          }}
          options={[
            { value: "signin", label: "Sign in" },
            { value: "signup", label: "Create account" },
          ]}
        />

        <motion.div animate={fields} className="flex flex-col gap-2">
          <label className="sr-only" htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error || undefined}
            className={inputCls}
          />
          <label className="sr-only" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete={signin ? "current-password" : "new-password"}
            placeholder={signin ? "Password" : "Password, 6 or more characters"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!error || undefined}
            className={inputCls}
          />
          {signin && (
            <button
              type="button"
              onClick={reset}
              className="press -mr-3 h-11 self-end rounded-full px-3 text-[14px] text-muted"
            >
              Forgot password?
            </button>
          )}
        </motion.div>

        {(error || notice) && (
          <p role={error ? "alert" : "status"} className={`-mt-2 text-[14px] ${error ? "text-danger" : "text-muted"}`}>
            {error ?? notice}
          </p>
        )}

        <div className="flex flex-col gap-3">
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
            {pending ? (signin ? "Signing in…" : "Creating account…") : signin ? "Sign in" : "Create account"}
          </button>
          <button type="button" onClick={google} disabled={busy} className={`${btnSecondary} w-full`}>
            <GoogleIcon />
            Continue with Google
          </button>
        </div>

        <p className="mt-auto pt-4 text-center text-[13px] leading-normal text-faint">
          By continuing you agree to ChicFinder&apos;s Terms and Privacy Policy.
        </p>
      </form>
    </main>
  );
}
