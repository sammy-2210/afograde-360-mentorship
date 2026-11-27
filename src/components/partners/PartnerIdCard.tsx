"use client";

import { useEffect, useRef, useState } from "react";
import { BRAND_CONFIG } from "@/config/programme";
import styles from "./Partners.module.css";

interface PartnerIdCardProps {
  fullName: string;
  partnerId: string;
  photoDataUrl: string;
}

const W = 1012;
const H = 638;

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Digital Partner ID card drawn on a canvas, downloadable as PNG. */
export function PartnerIdCard({ fullName, partnerId, photoDataUrl }: PartnerIdCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const [photo, logo] = await Promise.all([loadImg(photoDataUrl), loadImg(BRAND_CONFIG.logoSrc)]);
      if (cancelled) return;

      ctx.clearRect(0, 0, W, H);
      roundRect(ctx, 0, 0, W, H, 36);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#0a4a0a";
      ctx.fillRect(0, 0, W, 150);
      ctx.fillStyle = "#d10000";
      ctx.fillRect(0, 150, W, 10);
      ctx.fillStyle = "#0a4a0a";
      ctx.fillRect(0, H - 70, W, 70);

      if (logo) {
        ctx.fillStyle = "#fff";
        roundRect(ctx, 36, 25, 100, 100, 18);
        ctx.fill();
        ctx.drawImage(logo, 44, 33, 84, 84);
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 46px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.fillText("AFOGRADE", 160, 78);
      ctx.font = "600 26px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.fillText("360+ Mentorship Series · UTME 2027", 160, 116);

      // Photo
      const px = 48;
      const py = 200;
      const pw = 250;
      const ph = 310;
      ctx.fillStyle = "#eaf6ea";
      roundRect(ctx, px, py, pw, ph, 20);
      ctx.fill();
      if (photo) {
        ctx.save();
        roundRect(ctx, px, py, pw, ph, 20);
        ctx.clip();
        const scale = Math.max(pw / photo.naturalWidth, ph / photo.naturalHeight);
        const dw = photo.naturalWidth * scale;
        const dh = photo.naturalHeight * scale;
        ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
        ctx.restore();
      }
      ctx.strokeStyle = "#0a4a0a";
      ctx.lineWidth = 6;
      roundRect(ctx, px, py, pw, ph, 20);
      ctx.stroke();

      // Text
      const tx = 340;
      ctx.fillStyle = "#4a5a4a";
      ctx.font = "700 24px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.fillText("NAME", tx, 230);
      ctx.fillStyle = "#0a1a0a";
      let size = 48;
      ctx.font = `800 ${size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
      while (ctx.measureText(fullName).width > W - tx - 40 && size > 26) {
        size -= 2;
        ctx.font = `800 ${size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
      }
      ctx.fillText(fullName, tx, 285);

      ctx.fillStyle = "#4a5a4a";
      ctx.font = "700 24px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.fillText("PARTNER ID", tx, 350);
      ctx.fillStyle = "#d10000";
      ctx.font = "800 64px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.fillText(partnerId, tx, 415);

      ctx.fillStyle = "#0a4a0a";
      roundRect(ctx, tx, 445, 470, 60, 30);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 28px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.fillText("✓ Approved AFOGRADE Partner", tx + 24, 485);

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 26px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
      ctx.fillText("Verify at afogradementorshipseries.com/verify", 48, H - 26);
      ctx.restore();
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [fullName, partnerId, photoDataUrl]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `AFOGRADE-Partner-${partnerId}.png`;
    a.click();
  }

  return (
    <div className={styles.field}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className={styles.idCardCanvas}
        role="img"
        aria-label={`AFOGRADE Partner ID card for ${fullName}, ${partnerId}`}
      />
      <div className={styles.ctaRow}>
        <button type="button" className={styles.submit} onClick={download} disabled={!ready}>
          Download ID card
        </button>
      </div>
    </div>
  );
}
