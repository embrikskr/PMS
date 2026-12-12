import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SITE_IMAGE_BUCKET, SITE_IMAGE_MAX_BYTES, sniffImageType } from "@/lib/site/images";

export const runtime = "nodejs";

/**
 * Laster opp et bilde til nettsiden (logo, toppbilde, «om oss») til Supabase Storage.
 * Nettleseren skalerer ned først. Her sjekkes innlogging, rolle, størrelse og at filen faktisk er et bilde.
 * I demomodus finnes det ikke noe lager: da bruker byggeren en liten data-URL i stedet.
 */
export async function POST(req: Request) {
  if (!isSupabaseConfigured) return NextResponse.json({ error: "Opplasting krever at lagring er satt opp." }, { status: 503 });
  try {
    const { getCurrentOrg } = await import("@/lib/auth");
    const me = await getCurrentOrg();
    if (!me) return NextResponse.json({ error: "Du er ikke logget inn." }, { status: 401 });
    // Samme rolle som publisering av nettsiden: eier og admin.
    if (me.role !== "owner" && me.role !== "admin") {
      return NextResponse.json({ error: "Bare eier og administrator kan endre nettsiden." }, { status: 403 });
    }

    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof Blob)) return NextResponse.json({ error: "Mangler fil." }, { status: 400 });
    if (file.size > SITE_IMAGE_MAX_BYTES) return NextResponse.json({ error: "Bildet er for stort (maks 2 MB)." }, { status: 413 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImageType(bytes);
    if (!type) return NextResponse.json({ error: "Bare PNG, JPEG og WebP kan lastes opp." }, { status: 415 });

    const { createClient } = await import("@/lib/supabase/server");
    const supabase = await createClient();
    const path = `${me.organization.id}/${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${type.ext}`;
    const { error } = await supabase.storage.from(SITE_IMAGE_BUCKET).upload(path, bytes, { contentType: type.mime, cacheControl: "31536000", upsert: false });
    if (error) {
      await reportError(error, { area: "site" });
      return NextResponse.json({ error: "Kunne ikke lagre bildet. Prøv igjen." }, { status: 502 });
    }
    return NextResponse.json({ url: supabase.storage.from(SITE_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl });
  } catch (err) {
    await reportError(err, { area: "site" });
    return NextResponse.json({ error: "Kunne ikke laste opp bildet." }, { status: 500 });
  }
}
