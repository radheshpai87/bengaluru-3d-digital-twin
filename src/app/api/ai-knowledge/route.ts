import { NextRequest, NextResponse } from "next/server";
import { retrieveKnowledge } from "@/lib/planning-knowledge";
import { toolSchemas } from "@/lib/naksha-tools";

export async function GET(request: NextRequest) {
  const input = toolSchemas.search_knowledge.safeParse({ query: request.nextUrl.searchParams.get("q") });
  if (!input.success) return NextResponse.json({ error: "Supply a knowledge question (2–500 characters)." }, { status: 400 });
  return NextResponse.json({ passages: retrieveKnowledge(input.data.query), note: "Reference evidence only. Local code is provisional; the supplied PDF covers advertisements/signage and its current legal status is unverified." });
}
