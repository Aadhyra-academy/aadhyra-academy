declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const ACADEMY_WHATSAPP_NUMBER = (
  import.meta.env.VITE_ACADEMY_WHATSAPP || "919876543210"
).replace(/\D/g, "");

export const ACADEMY_PUBLIC_URL = (
  import.meta.env.VITE_ACADEMY_PUBLIC_URL || "https://aadhyraacademy.in"
).replace(/\/$/, "");

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${ACADEMY_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
