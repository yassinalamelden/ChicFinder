"use client";

/**
 * Motion primitives. Every duration and curve here is named, and the CSS
 * tokens in globals.css (--ease-out, --ease-in-out) carry the same values.
 * State changes that CSS can do stay CSS; Motion handles what it can't:
 * exits on unmount, shared-layout highlights and per-digit rolls.
 */

import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Transition } from "framer-motion";
import { useEffect, useRef } from "react";
import { dismissToast, useToast } from "@/lib/toast";

export const EASE_OUT = [0.32, 0.72, 0, 1] as const;
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
/** Shared-layout highlights (tab lozenge, chip, segmented thumb): a spring, no bounce. */
export const MORPH: Transition = { type: "spring", duration: 0.35, bounce: 0 };
/** Icon swaps: scale 0.3 → 1 through a 2px blur. */
export const SWAP: Transition = { type: "spring", duration: 0.35, bounce: 0 };

export function MotionProvider({ children }: { children: React.ReactNode }) {
  // Motion's default ignores the OS setting; "user" honours prefers-reduced-motion.
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

// --------------------------------------------------------------------------- icon swap

const swap = {
  away: { opacity: 0, scale: 0.3, filter: "blur(2px)" },
  here: { opacity: 1, scale: 1, filter: "blur(0px)" },
};

/** Cross-fades between two icons in one spot, so the swap never shifts the layout. */
export function IconSwap({ state, children }: { state: string; children: React.ReactNode }) {
  return (
    <span className="inline-grid">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          className="col-start-1 row-start-1 flex items-center justify-center"
          variants={swap}
          initial="away"
          animate="here"
          exit="away"
          transition={SWAP}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

// --------------------------------------------------------------------------- rolling number

const ROLL_EASE = [0.33, 1, 0.68, 1] as const;
const ROLL: Transition = { duration: 0.34, ease: ROLL_EASE };
const GLIDE: Transition = { duration: 0.22, ease: ROLL_EASE };

const roll = {
  enter: (dir: number) => ({ y: `${0.6 * dir}em`, opacity: 0, filter: "blur(0.1em)" }),
  center: { y: "0em", opacity: 1, filter: "blur(0em)" },
  leave: (dir: number) => ({
    y: `${-0.6 * dir}em`,
    opacity: 0,
    filter: "blur(0.1em)",
    transition: { ...ROLL, opacity: { duration: 0.34 * 0.7, ease: ROLL_EASE } },
  }),
};
const fade = { enter: { opacity: 0 }, center: { opacity: 1 }, leave: { opacity: 0 } };

/** A number that rolls only the digits that change, up when it grows, down when it shrinks. */
export function RollingNumber({
  value,
  format = (n: number) => n.toLocaleString("en-US"),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const last = useRef(value);
  const dir = value >= last.current ? 1 : -1;
  useEffect(() => {
    last.current = value;
  }, [value]);
  const text = format(value);
  // Cells are keyed by their place counted from the right, so ones always replace ones.
  const cells = text.split("");

  return (
    <span className={`whitespace-nowrap tabular-nums ${className ?? ""}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {cells.map((ch, k) => (
          <motion.span
            key={cells.length - k}
            className="relative inline-block"
            layout={reduce ? false : "position"}
            transition={GLIDE}
          >
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.span
                key={ch}
                className="inline-block"
                custom={dir}
                variants={reduce ? fade : roll}
                initial="enter"
                animate="center"
                exit="leave"
                transition={reduce ? { duration: 0.15 } : ROLL}
              >
                {ch}
              </motion.span>
            </AnimatePresence>
          </motion.span>
        ))}
      </span>
    </span>
  );
}

// --------------------------------------------------------------------------- toast

/** Rises 16px from above the tab bar in 240ms, leaves in 170ms. Liquid glass. */
export function Toaster() {
  const toast = useToast();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 mx-auto flex w-full max-w-[480px] justify-center px-4"
      style={{ bottom: "calc(max(env(safe-area-inset-bottom), 16px) + 84px)" }}
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: 16, transition: { duration: 0.17, ease: EASE_OUT } }}
            className="liquid-glass pointer-events-auto flex min-h-12 w-full items-center justify-between gap-3 rounded-[24px] py-1.5 pl-5 pr-1.5 text-[14px]"
            style={{ "--side": "48px" } as React.CSSProperties}
          >
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.run();
                  dismissToast();
                }}
                className="press h-9 rounded-full px-4 text-[14px] font-medium hover:bg-[var(--glass-lozenge)]"
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
