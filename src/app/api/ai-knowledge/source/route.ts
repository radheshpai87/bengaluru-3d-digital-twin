import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { advertisementMetadata, localSource } from "@/lib/planning-knowledge";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") || "";
  if (id === advertisementMetadata.id) {
    try {
      const pdf = await readFile(join(process.cwd(), "knowledge/sources/bbmp-advertisement-2021.pdf"));
      if (createHash("sha256").update(pdf).digest("hex") !== advertisementMetadata.sha256) return NextResponse.json({ error: "The PDF changed. Re-index it before citing this version." }, { status: 409 });
      return new Response(new Uint8Array(pdf), { headers: {
        "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="bbmp-advertisement-2021.pdf"',
        "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600",
      } });
    } catch { return NextResponse.json({ error: "The source PDF is unavailable." }, { status: 404 }); }
  }
  const source = localSource(id);
  if (!source) return NextResponse.json({ error: "Unknown source." }, { status: 404 });
  return new Response(`${source.title}\n\nEvidence: local implementation reference, not authenticated law.\n\n${source.text}`, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" },
  });
}
