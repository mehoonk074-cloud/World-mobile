'use client';

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Crown } from "lucide-react";

export function BrandCrestLogo({
  size = "md",
  subtitle,
  actionLabel,
}: {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  actionLabel?: string;
}) {
  if (size === "sm") {
    return (
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-[#0B1120] border border-[#C9A24D]/70 flex items-center justify-center shadow-sm">
          <Crown className="w-4 h-4 text-[#E5C675]" />
        </div>
        <span className="font-display text-xl font-bold tracking-tight text-[#161922] whitespace-nowrap">
          World Mobile Exchange
        </span>
      </div>
    );
  }

  const isLg = size === "lg";

  return (
    <div
      className={`relative flex flex-col items-center justify-center text-center select-none ${
        isLg ? "px-6 py-6" : "px-4 py-3"
      }`}
    >
      {/* Royal Crown & Crest Medallion Frame */}
      <div
        className={`relative flex flex-col items-center justify-center rounded-t-[2.2rem] rounded-b-[5rem] border-[1.5px] border-[#E5C675]/85 bg-gradient-to-b from-[#17233F] via-[#0C1324] to-[#070B14] shadow-[0_24px_65px_rgba(0,0,0,0.75),0_0_40px_rgba(201,162,77,0.22)] ${
          isLg ? "w-[238px] h-[258px] px-5" : "w-14 h-14 rounded-xl"
        }`}
      >
        {/* Inner filigree border */}
        <div className="absolute inset-[6px] rounded-t-[1.85rem] rounded-b-[4.5rem] border border-[#F2D88E]/30 pointer-events-none" />

        <div className="mb-2.5 flex items-center justify-center w-[52px] h-[52px] rounded-full bg-gradient-to-b from-[#F2D88E]/25 to-[#9A7420]/15 border border-[#E5C675]/60 shadow-[0_0_18px_rgba(229,198,117,0.25)]">
          <Crown className={`${isLg ? "w-7 h-7" : "w-5 h-5"} text-[#F2D88E]`} />
        </div>

        <span className="font-display text-[36px] leading-none font-bold tracking-[0.16em] text-[#F9EED2]">
          WME
        </span>

        <div className="my-2.5 h-px w-24 bg-gradient-to-r from-transparent via-[#E5C675] to-transparent" />

        <span className="font-display text-[17px] leading-tight font-bold tracking-wide text-white">
          World Mobile Exchange
        </span>

        <span className="mt-2 text-[11px] font-semibold tracking-[0.14em] text-[#E8C97A]">
          {subtitle ?? "Bilal · Usama · Rana"}
        </span>

        {actionLabel && (
          <span className="mt-2 text-[10px] font-medium tracking-[0.08em] text-[#C5CBD8]">
            {actionLabel}
          </span>
        )}
      </div>
    </div>
  );
}

interface CurtainProps {
  show: boolean;
  subtitle?: string;
  actionLabel?: string;
  onComplete?: () => void;
}

function CurtainStage({
  subtitle,
  actionLabel,
  onComplete,
}: {
  subtitle?: string;
  actionLabel?: string;
  onComplete?: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const [phase, setPhase] = useState<"closed" | "parting" | "done">("closed");

  useEffect(() => {
    // Allow a clear, readable ~1.35s crest reveal beat before curtains part smoothly
    const startDelay = prefersReduced ? 80 : 1350;
    const endDelay = prefersReduced ? 320 : 2850;

    const t1 = setTimeout(() => setPhase("parting"), startDelay);
    const t2 = setTimeout(() => {
      setPhase("done");
      onComplete?.();
    }, endDelay);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [prefersReduced, onComplete]);

  return (
    <AnimatePresence>
      {phase !== "done" && (
        <motion.div
          key="crest-curtain-stage"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          onClick={() => setPhase("parting")}
          aria-hidden="true"
          className={`fixed inset-0 z-50 overflow-hidden ${
            phase === "parting" ? "pointer-events-none" : "cursor-pointer"
          }`}
        >
          {/* Contrast backdrop scrim while closed so the crown-cut aperture pops clearly on any screen */}
          <motion.div
            initial={{ opacity: 0.92 }}
            animate={{ opacity: phase === "parting" ? 0 : 0.92 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.85, ease: "easeOut" }}
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(247,245,240,0.16)_0%,rgba(201,162,77,0.22)_20%,rgba(7,11,20,0.86)_48%)]"
          />

          {/* LEFT CURTAIN WING — Cut along center seam into left Crown & Crest profile */}
          <motion.div
            initial={{ x: "0%" }}
            animate={{ x: phase === "parting" ? "-106%" : "0%" }}
            transition={{
              duration: prefersReduced ? 0.2 : 1.38,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="fixed top-0 bottom-0 left-0 w-1/2 flex flex-col will-change-transform"
          >
            {/* Upper straight velvet wing */}
            <div className="flex-1 w-full curtain-velvet-left border-r-[2px] border-[#DFBE6F]/85 shadow-[inset_-22px_0_36px_rgba(0,0,0,0.6)]" />

            {/* Center 336px height Crown & Crest cutout seam (fixed ratio, never stretched) */}
            <div className="h-[336px] w-full flex shrink-0">
              <div className="flex-1 h-full curtain-velvet-left shadow-[inset_-12px_0_28px_rgba(0,0,0,0.45)]" />
              <svg
                viewBox="0 0 172 336"
                className="w-[172px] h-[336px] shrink-0 block"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="curtainLeftFill" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#080D1A" />
                    <stop offset="50%" stopColor="#10192E" />
                    <stop offset="100%" stopColor="#070B14" />
                  </linearGradient>
                  <linearGradient id="goldCrestTrimLeft" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A67E2E" />
                    <stop offset="28%" stopColor="#F5DD96" />
                    <stop offset="68%" stopColor="#C9A24D" />
                    <stop offset="100%" stopColor="#9A7420" />
                  </linearGradient>
                </defs>

                {/* Curtain body sculpted around left half of royal crown & heraldic crest */}
                <path
                  d="M 0 0 L 172 0 L 172 16 Q 155 38 137 50 L 112 20 Q 100 44 87 58 L 52 36 L 64 84 C 42 89 26 98 26 112 L 26 174 C 26 240 80 288 172 320 L 172 336 L 0 336 Z"
                  fill="url(#curtainLeftFill)"
                />

                {/* Soft velvet inner drop edge shadow */}
                <path
                  d="M 172 16 Q 155 38 137 50 L 112 20 Q 100 44 87 58 L 52 36 L 64 84 C 42 89 26 98 26 112 L 26 174 C 26 240 80 288 172 320"
                  fill="none"
                  stroke="#000000"
                  strokeOpacity="0.48"
                  strokeWidth="10"
                />

                {/* Burnished gold filigree edge tracing the crown peaks & shield cut */}
                <path
                  d="M 171 0 L 171 16 Q 155 38 137 50 L 112 20 Q 100 44 87 58 L 52 36 L 64 84 C 42 89 26 98 26 112 L 26 174 C 26 240 80 288 171 320 L 171 336"
                  fill="none"
                  stroke="url(#goldCrestTrimLeft)"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Lower straight velvet wing */}
            <div className="flex-1 w-full curtain-velvet-left border-r-[2px] border-[#DFBE6F]/85 shadow-[inset_-22px_0_36px_rgba(0,0,0,0.6)]" />
          </motion.div>

          {/* RIGHT CURTAIN WING — Exact mirror Crown & Crest profile */}
          <motion.div
            initial={{ x: "0%" }}
            animate={{ x: phase === "parting" ? "106%" : "0%" }}
            transition={{
              duration: prefersReduced ? 0.2 : 1.38,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="fixed top-0 bottom-0 right-0 w-1/2 flex flex-col will-change-transform"
          >
            {/* Upper straight velvet wing */}
            <div className="flex-1 w-full curtain-velvet-right border-l-[2px] border-[#DFBE6F]/85 shadow-[inset_22px_0_36px_rgba(0,0,0,0.6)]" />

            {/* Center 336px height Crown & Crest cutout seam */}
            <div className="h-[336px] w-full flex shrink-0">
              <svg
                viewBox="0 0 172 336"
                className="w-[172px] h-[336px] shrink-0 block"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="curtainRightFill" x1="1" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#080D1A" />
                    <stop offset="50%" stopColor="#10192E" />
                    <stop offset="100%" stopColor="#070B14" />
                  </linearGradient>
                  <linearGradient id="goldCrestTrimRight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A67E2E" />
                    <stop offset="28%" stopColor="#F5DD96" />
                    <stop offset="68%" stopColor="#C9A24D" />
                    <stop offset="100%" stopColor="#9A7420" />
                  </linearGradient>
                </defs>

                {/* Curtain body sculpted around right half of royal crown & heraldic crest */}
                <path
                  d="M 172 0 L 0 0 L 0 16 Q 17 38 35 50 L 60 20 Q 72 44 85 58 L 120 36 L 108 84 C 130 89 146 98 146 112 L 146 174 C 146 240 92 288 0 320 L 0 336 L 172 336 Z"
                  fill="url(#curtainRightFill)"
                />

                <path
                  d="M 0 16 Q 17 38 35 50 L 60 20 Q 72 44 85 58 L 120 36 L 108 84 C 130 89 146 98 146 112 L 146 174 C 146 240 92 288 0 320"
                  fill="none"
                  stroke="#000000"
                  strokeOpacity="0.48"
                  strokeWidth="10"
                />

                <path
                  d="M 1 0 L 1 16 Q 17 38 35 50 L 60 20 Q 72 44 85 58 L 120 36 L 108 84 C 130 89 146 98 146 112 L 146 174 C 146 240 92 288 1 320 L 1 336"
                  fill="none"
                  stroke="url(#goldCrestTrimRight)"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="flex-1 h-full curtain-velvet-right shadow-[inset_12px_0_28px_rgba(0,0,0,0.45)]" />
            </div>

            {/* Lower straight velvet wing */}
            <div className="flex-1 w-full curtain-velvet-right border-l-[2px] border-[#DFBE6F]/85 shadow-[inset_22px_0_36px_rgba(0,0,0,0.6)]" />
          </motion.div>

          {/* CENTERED LOGO CREST SITTING CLEARLY INSIDE THE CROWN & CREST APERTURE */}
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 8 }}
            animate={
              phase === "parting"
                ? { opacity: 0, scale: 1.08, y: -14 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            transition={{
              duration: phase === "parting" ? 0.78 : 0.55,
              delay: phase === "parting" ? 0.14 : 0.05,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="fixed inset-0 flex items-center justify-center pointer-events-none will-change-transform"
          >
            <BrandCrestLogo size="lg" subtitle={subtitle} actionLabel={actionLabel} />
          </motion.div>

          {/* Quiet click-to-skip hint during hold beat */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: phase === "parting" ? 0 : 0.72 }}
            transition={{ duration: 0.4, delay: 0.35 }}
            className="fixed bottom-8 inset-x-0 text-center pointer-events-none"
          >
            <span className="text-[11px] font-medium tracking-[0.16em] text-[#D8BE7B]">
              Click anywhere to enter immediately
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CrestCurtainReveal({ show, subtitle, actionLabel, onComplete }: CurtainProps) {
  if (!show) return null;
  return <CurtainStage subtitle={subtitle} actionLabel={actionLabel} onComplete={onComplete} />;
}
