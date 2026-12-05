"use client";

import { useEffect, useRef } from "react";

// ============================================================
//  TURNSTILE WIDGET — YONETIM GIRISI
//
//  MADDE 16.4 — Widget'in gorunmesi koruma SAGLAMAZ.
//  Asil dogrulama sunucuda (adminLoginAction icinde)
//  yapiliyor. Bu bilesen yalnizca "cf-turnstile-response"
//  adinda gizli input'u tarayicida uretir.
// ============================================================

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => void;
    };
  }
}

export function TurnstileWidget() {
  const ref = useRef<HTMLDivElement>(null);
  const rendered = useRef(false);

  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey || rendered.current) return;

    function render() {
      if (window.turnstile && ref.current && !rendered.current) {
        window.turnstile.render(ref.current, {
          sitekey: siteKey,
          theme: "dark",
        });
        rendered.current = true;
      }
    }

    if (window.turnstile) {
      render();
    } else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      script.async = true;
      script.onload = render;
      document.head.appendChild(script);
    }
  }, []);

  return <div ref={ref} />;
}