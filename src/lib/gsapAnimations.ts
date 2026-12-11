import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  gsap.defaults({ force3D: true });
  ScrollTrigger.config({
    ignoreMobileResize: true,
  });
} else {
  gsap.registerPlugin(useGSAP);
}

/**
 * Returns true only in a real browser environment when reduced motion is not preferred.
 * Prevents JSDOM unit tests or reduced-motion users from starting with GSAP-hidden elements.
 */
export function shouldRunGsapAnimations(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) return false;
  if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }
  return true;
}

/**
 * Syncs Lenis smooth inertia wheel scrolling with GSAP's ticker and ScrollTrigger.
 * Calls ScrollTrigger.refresh() after initialization so trigger offsets align accurately.
 */
export function useSmoothScroll() {
  useEffect(() => {
    if (!shouldRunGsapAnimations()) return;

    const lenis = new Lenis({
      duration: 0.95,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const rafRefresh = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    const handleAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;
      const target = document.querySelector(hash);
      if (target instanceof HTMLElement) {
        e.preventDefault();
        lenis.scrollTo(target, { offset: -76 });
      }
    };

    document.addEventListener("click", handleAnchorClick);

    return () => {
      cancelAnimationFrame(rafRefresh);
      document.removeEventListener("click", handleAnchorClick);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
}

/**
 * Runs a GSAP `from()` tween while temporarily disabling competing CSS transitions
 * on the target nodes so hover transitions never stutter against GSAP frames.
 */
export function gsapReveal(targets: gsap.TweenTarget, vars: gsap.TweenVars) {
  const elements = gsap.utils.toArray<HTMLElement>(targets);
  if (elements.length === 0) return null;

  const userOnStart = vars.onStart;
  const userOnComplete = vars.onComplete;
  const userOnReverseComplete = vars.onReverseComplete;

  return gsap.from(elements, {
    ...vars,
    force3D: true,
    onStart: function (...args) {
      elements.forEach((el) => el.classList.add("gsap-lock"));
      if (typeof userOnStart === "function") userOnStart.apply(this, args);
    },
    onComplete: function (...args) {
      elements.forEach((el) => el.classList.remove("gsap-lock"));
      if (typeof userOnComplete === "function") userOnComplete.apply(this, args);
    },
    onReverseComplete: function (...args) {
      elements.forEach((el) => el.classList.remove("gsap-lock"));
      if (typeof userOnReverseComplete === "function") userOnReverseComplete.apply(this, args);
    },
  });
}

export { gsap, ScrollTrigger, useGSAP };
