"use client";

/* eslint-disable @next/next/no-img-element -- previews are local object URLs */

import { AnimatePresence, motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { CloseIcon, FlipIcon, GalleryIcon } from "@/components/icons";
import { EASE_OUT } from "@/components/motion";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { ApiError, matchOutfit } from "@/lib/api";
import { captureFrame, downscale, thumbnailDataUrl } from "@/lib/image";
import { addRecent, takePendingPhoto } from "@/lib/stores";

const STEPS = ["Reading the outfit", "Describing each piece", "Searching every partner store", "Ranking the closest pieces"];

type Phase = "camera" | "scanning" | "error";

function ScanScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastPhoto = useRef<Blob | null>(null);
  const alive = useRef(true);
  const handoffDone = useRef(false);

  // Coming from "Upload Photo": skip the camera entirely (no permission prompt).
  const [phase, setPhase] = useState<Phase>(() => (params.get("upload") ? "scanning" : "camera"));
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [camState, setCamState] = useState<"starting" | "live" | "unavailable">("starting");
  const [camError, setCamError] = useState<string>("");
  const [preview, setPreview] = useState<string | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string>("");

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // ---- camera lifecycle
  useEffect(() => {
    if (phase !== "camera") return;
    let cancelled = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamState("unavailable");
        setCamError("This browser can't open the camera here. Upload a photo instead.");
        return;
      }
      setCamState("starting");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCamState("live");
      } catch (e) {
        if (cancelled) return;
        setCamState("unavailable");
        const name = (e as DOMException)?.name;
        setCamError(
          name === "NotAllowedError"
            ? "Camera access was blocked. Allow it in the browser, or upload a photo."
            : name === "NotFoundError"
              ? "No camera found on this device. Upload a photo instead."
              : "Couldn't start the camera. Upload a photo instead.",
        );
      }
    })();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [phase, facing, stopCamera]);

  // ---- run the search
  const runScan = useCallback(
    async (photo: Blob) => {
      lastPhoto.current = photo;
      stopCamera();
      setError("");
      setStepIdx(0);
      setPhase("scanning");
      setPreview(URL.createObjectURL(photo)); // previous URL revoked by the effect below

      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const started = Date.now();
      try {
        const small = await downscale(photo, 1280);
        const [result, thumb] = await Promise.all([matchOutfit(small, ctrl.signal), thumbnailDataUrl(small)]);
        // Let the scan animation breathe a little even when the API is instant.
        const minMs = 1800 - (Date.now() - started);
        if (minMs > 0) await new Promise((r) => setTimeout(r, minMs));
        if (ctrl.signal.aborted || !alive.current) return; // user cancelled / left
        const id = Date.now().toString(36);
        addRecent({ id, createdAt: Date.now(), thumb, result });
        router.replace(`/results?r=${id}`);
      } catch (e) {
        if (ctrl.signal.aborted || !alive.current) return;
        setError(
          e instanceof ApiError || e instanceof Error ? e.message : "Something went wrong while searching.",
        );
        setPhase("error");
      }
    },
    [router, stopCamera],
  );

  // Photo handed over from Home's "Upload Photo". Refs survive Strict Mode's
  // dev double-mount, so the photo is consumed exactly once.
  useEffect(() => {
    alive.current = true;
    if (params.get("upload") && !handoffDone.current) {
      handoffDone.current = true;
      const pending = takePendingPhoto();
      if (pending) runScan(pending);
      else setPhase("camera"); // page was refreshed: the photo is gone
    }
    return () => {
      alive.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Step ticker while scanning (last step waits for the response)
  useEffect(() => {
    if (phase !== "scanning") return;
    const t = setInterval(() => setStepIdx((i) => Math.min(i + 1, STEPS.length - 1)), 900);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const capture = async () => {
    const v = videoRef.current;
    if (!v || camState !== "live" || !v.videoWidth) return;
    try {
      runScan(await captureFrame(v, facing === "user"));
    } catch (e) {
      setError((e as Error).message);
      setPhase("error");
    }
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) runScan(file);
  };

  const close = () => {
    abortRef.current?.abort();
    stopCamera();
    if (window.history.length > 1) router.back();
    else router.replace("/home");
  };

  const picker = <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPick} />;

  // ---------------------------------------------------------------- scanning
  if (phase === "scanning" || phase === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-7 px-6">
        {picker}
        <div className="relative h-[256px] w-[192px] overflow-hidden rounded-[16px] border border-line ph-stripes shadow-float">
          {preview && <img src={preview} alt="Your outfit" className="absolute inset-0 h-full w-full object-cover" />}
          {phase === "scanning" && (
            <div
              aria-hidden
              className="animate-scan absolute inset-x-0 top-2.5 h-0.5"
              style={
                {
                  "--scan-travel": "234px",
                  // a light line with a dark hairline under it, so it reads on white and dark photos
                  background: "linear-gradient(90deg, transparent, #faf9f6 18%, #faf9f6 82%, transparent)",
                  boxShadow: "0 1px 0 rgba(0,0,0,0.22)",
                } as React.CSSProperties
              }
            />
          )}
        </div>
        {phase === "scanning" ? (
          <div className="grid h-6 w-full place-items-center" aria-live="polite">
            {/* Each step replaces the last in place: old and new cross-fade through a blur. */}
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={stepIdx}
                initial={{ opacity: 0, filter: "blur(4px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(4px)" }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="col-start-1 row-start-1 text-[17px] font-medium"
              >
                {STEPS[stepIdx]}
              </motion.p>
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex w-full flex-col items-center gap-3 text-center">
            <p className="text-[17px] font-medium">The search didn&apos;t finish</p>
            <p role="alert" className="max-w-[300px] text-[14px] leading-relaxed text-danger">{error}</p>
            <div className="flex w-full gap-3 pt-3">
              <button type="button" onClick={() => setPhase("camera")} className={`${btnSecondary} flex-1`}>
                New photo
              </button>
              <button
                type="button"
                onClick={() => lastPhoto.current && runScan(lastPhoto.current)}
                className={`${btnPrimary} flex-1`}
              >
                Try again
              </button>
            </div>
          </div>
        )}
        {phase === "scanning" && (
          <button type="button" onClick={close} className="press h-11 rounded-full px-4 text-[14px] text-muted">
            Cancel
          </button>
        )}
      </main>
    );
  }

  // ---------------------------------------------------------------- camera
  return (
    <main className="relative h-dvh overflow-hidden bg-[#1a1917] text-[#edeae2]">
      {picker}
      <video
        ref={videoRef}
        playsInline
        muted
        className="absolute inset-0 h-full w-full object-cover"
        style={{ transform: facing === "user" ? "scaleX(-1)" : undefined, opacity: camState === "live" ? 1 : 0 }}
      />
      {camState !== "live" && (
        <div
          className="absolute inset-0 flex items-center justify-center px-10 text-center"
          style={{ background: "repeating-linear-gradient(118deg,#1f1e1b 0 14px,#26241f 14px 28px)" }}
        >
          {camState === "starting" ? (
            <span className="appear-late text-[14px] text-[#edeae2]/70">Starting the camera…</span>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <p className="text-[14px] leading-relaxed text-[#edeae2]/80">{camError}</p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="press h-12 rounded-full bg-[#edeae2] px-6 text-[15px] font-medium text-[#141414]"
              >
                Choose a photo
              </button>
            </div>
          )}
        </div>
      )}

      {/* framing guide */}
      <div className="pointer-events-none absolute inset-x-[34px] bottom-[190px] top-[120px] rounded-[18px] shadow-[0_0_0_1px_rgba(237,234,226,.3),0_0_0_100vmax_rgba(0,0,0,.18)]" />
      <div className="pt-safe absolute inset-x-0 top-0 flex items-start justify-between px-5">
        <button
          type="button"
          onClick={close}
          aria-label="Close camera"
          className="liquid-glass-dark press mt-1 flex h-11 w-11 items-center justify-center rounded-full"
        >
          <CloseIcon />
        </button>
        <span className="mt-4 text-[14px] text-[#edeae2]/85">Frame the whole outfit</span>
        <span className="h-11 w-11" />
      </div>

      <div
        className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-[26px]"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 42px)" }}
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Choose from library"
          className="liquid-glass-dark press flex h-12 w-12 items-center justify-center rounded-full"
        >
          <GalleryIcon />
        </button>
        <button
          type="button"
          onClick={capture}
          disabled={camState !== "live"}
          aria-label="Capture photo"
          className="press flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#edeae2] disabled:opacity-40"
        >
          <span className="block h-[60px] w-[60px] rounded-full border-4 border-[rgba(20,20,20,.28)]" />
        </button>
        <button
          type="button"
          onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
          disabled={camState === "unavailable"}
          aria-label="Flip camera"
          className="liquid-glass-dark press flex h-12 w-12 items-center justify-center rounded-full disabled:opacity-40"
        >
          <FlipIcon />
        </button>
      </div>
    </main>
  );
}

export default function ScanPage() {
  return (
    <Suspense>
      <ScanScreen />
    </Suspense>
  );
}
