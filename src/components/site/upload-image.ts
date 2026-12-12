"use client";
import { MAX_DATA_URL } from "@/lib/site/config";
import { DEMO_IMAGE_MAX_SIDE, IMAGE_MAX_SIDE, SITE_IMAGE_MAX_BYTES, fitWithin } from "@/lib/site/images";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

async function draw(file: File, max: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Kunne ikke lese bildet"));
      el.src = url;
    });
    const size = fitWithin(image.naturalWidth || 800, image.naturalHeight || 600, max);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0, size.width, size.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Skalerer ned bildet i nettleseren og laster det opp. Logo beholder gjennomsiktighet (PNG),
 * bilder blir WebP (JPEG der nettleseren ikke kan lage WebP). I demomodus, uten lager,
 * returneres en liten data-URL i stedet.
 */
export async function uploadSiteImage(file: File, kind: "logo" | "photo"): Promise<UploadResult> {
  if (!/^image\/(png|jpeg|webp|svg\+xml|gif|avif)$/.test(file.type)) return { ok: false, error: "Velg en bildefil (PNG, JPEG eller WebP)." };
  if (file.size > 20 * 1024 * 1024) return { ok: false, error: "Bildet er for stort (maks 20 MB før nedskalering)." };
  const demo = !isSupabaseConfigured;
  let canvas: HTMLCanvasElement;
  try {
    canvas = await draw(file, (demo ? DEMO_IMAGE_MAX_SIDE : IMAGE_MAX_SIDE)[kind]);
  } catch {
    return { ok: false, error: "Kunne ikke lese bildet. Prøv en annen fil." };
  }

  if (demo) {
    // Demomodus: ingen lagring. Hold data-URL-en liten så siden ikke blir treg.
    for (const q of kind === "logo" ? [undefined] : [0.72, 0.6, 0.45]) {
      const data = canvas.toDataURL(kind === "logo" ? "image/png" : "image/jpeg", q);
      if (data.length <= MAX_DATA_URL) return { ok: true, url: data };
    }
    return { ok: false, error: "Bildet er for stort for demomodus. Prøv et mindre bilde, eller lim inn en bildeadresse." };
  }

  let blob: Blob | null = null;
  if (kind === "logo") blob = await toBlob(canvas, "image/png");
  else {
    for (const q of [0.82, 0.7, 0.55]) {
      blob = await toBlob(canvas, "image/webp", q);
      if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", q);
      if (blob && blob.size <= SITE_IMAGE_MAX_BYTES) break;
    }
  }
  if (!blob) return { ok: false, error: "Kunne ikke behandle bildet." };
  if (blob.size > SITE_IMAGE_MAX_BYTES) return { ok: false, error: "Bildet er for stort også etter nedskalering (maks 2 MB)." };

  const body = new FormData();
  body.set("file", blob, "bilde");
  try {
    const res = await fetch("/app/nettside/upload", { method: "POST", body });
    const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !json.url) return { ok: false, error: json.error || "Kunne ikke laste opp bildet." };
    return { ok: true, url: json.url };
  } catch {
    return { ok: false, error: "Kunne ikke laste opp bildet. Sjekk nettforbindelsen." };
  }
}
