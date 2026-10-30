import { z } from "zod";
import { AgentMessage } from "./naksha-tools";

export type LandIntent = "none" | "ownership" | "purchase" | "availability" | "planning" | "adjustment" | "constraints";
export function landIntent(query: string, previousQuery = ""): LandIntent {
  const q = query.toLowerCase();
  if (/^\s*undo\b/.test(q)) return "none";
  if (/\b(?:free|vacant|available|empty|open)\s+(?:plot|plots|land|space|site|property|area)\b|\b(?:plot|land|site|property)\s+(?:is\s+)?(?:free|vacant|available)\b|\bany\s+(?:free|vacant|available)\b/.test(q)) return "availability";
  const specific = /\b(here|this (?:plot|land|site|property|area|location)|my (?:plot|land|site)|selected (?:plot|site)|g\s*\+\s*\d+)\b/.test(q);
  if (/^(?:what (?:is|are|does)|explain|define)\b/.test(q) && !specific) return "none";
  if (/\b(own(?:s|er|ership)?|government land|private land|title|khata|kharab)\b/.test(q) && (specific || /\b(is this|is it|who|check|verify)\b/.test(q))) return "ownership";
  if (/\b(buy|purchase|sell|selling)\b/.test(q) && /\b(plot|land|property|site)\b/.test(q)) return "purchase";
  if (/\b(reduce|increase|adjust|modify|resize|move|change|make|set|smaller|bigger|compare)\b/.test(q) && (specific || /\b(block|building|footprint|floors?|storeys?)\b/.test(q))) return "adjustment";
  if (/\b(can (?:i|we)|could (?:i|we)|is it possible to|allowed to)\s+(?:build|construct|develop)\b/.test(q)
    || /\b(create|generate|build|construct|evaluate|check|assess)\b/.test(q) && (specific || /\b(building|tower|house|apartment|complex|mall|feasibility|construction|plot|g\s*\+)\b/.test(q))
    || specific && /\b(approved|approvable|approval|permitted|buildable|suitable|feasible)\b/.test(q)) return "planning";
  if (specific && /\b(lake|drain|buffer|setbacks?|far|height|zoning|road|restrictions?|flood)\b/.test(q)) return "constraints";
  if (/\b(what about|make it|what can i change|another option|what else)\b/.test(q) && landIntent(previousQuery) !== "none") return "adjustment";
  const previousIntent = previousQuery ? landIntent(previousQuery) : "none";
  if (previousIntent !== "none" && /^(?:yes\b|ok(?:ay)?\b|sure\b|is (?:it|that) (?:safe|approved|allowed|possible)|can i (?:do that|go ahead|proceed)|what should i do)/.test(q)) return previousIntent;
  return "none";
}

export async function projectFingerprint(plot: unknown, building: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ plot, building, version: "local-provisional-rules-v1" }));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

const screeningSchema = z.object({
  fingerprint: z.string().length(64),
  plotAreaSqFt: z.number().positive().max(1e10),
  estimatedFar: z.number().positive().max(50),
  estimatedMaxHeightM: z.number().nonnegative().max(2000),
  estimatedMaxCoveragePct: z.number().positive().max(100).optional(),
  configuredBuilding: z.object({ floors: z.number().int().min(1).max(30), buildingType: z.enum(["residential", "commercial", "mixed"]), roadWidthM: z.number().positive().max(100) }),
  conceptualBlock: z.object({ footprintAreaSqFt: z.number().positive(), totalFloorAreaSqFt: z.number().positive() }),
  screeningRestriction: z.string().nullable(),
  lakeScreening: z.object({ status: z.enum(["pass", "warning", "violation", "unknown"]) }),
  drainScreening: z.object({ status: z.enum(["pass", "warning", "violation", "unknown"]) }),
});

export interface LandAssessment {
  intent: LandIntent;
  outcome: "CONFLICT_IDENTIFIED" | "INSUFFICIENT_EVIDENCE";
  conclusion: string;
  findings: string[];
  nextSteps: string[];
  evidenceLevel: "PROVISIONAL";
}

export function assessLand(messages: AgentMessage[]): LandAssessment | null {
  const userIndex = messages.findLastIndex(message => message.role === "user");
  const earlierUser = messages.slice(0, userIndex).findLast(message => message.role === "user");
  const intent = landIntent(messages[userIndex]?.content || "", earlierUser?.content || "");
  if (intent === "none") return null;
  const base: LandAssessment = {
    intent, outcome: "INSUFFICIENT_EVIDENCE", evidenceLevel: "PROVISIONAL",
    conclusion: "Construction feasibility is not established from the available evidence.",
    findings: [], nextSteps: [],
  };
  if (intent === "availability") {
    base.conclusion = "I inspected the map features currently visible, but the map cannot confirm which land is vacant, privately owned, or available to buy.";
    const mapCallIds = new Set<string>();
    let inspection: { bounds?: unknown; features?: unknown[] } | undefined;
    for (const message of messages.slice(userIndex + 1)) {
      for (const call of message.tool_calls || []) if (call.function.name === "inspect_map") mapCallIds.add(call.id);
      if (message.role !== "tool" || !mapCallIds.has(message.tool_call_id || "")) continue;
      try {
        const result = JSON.parse(message.content || "{}");
        if (result.ok === true && Array.isArray(result.data?.features)) inspection = result.data;
      } catch { /* Invalid map output is not evidence. */ }
    }
    if (inspection) {
      const categories = Array.from(new Set((inspection.features || []).map((feature: any) => typeof feature?.category === "string" ? feature.category : null).filter(Boolean)));
      base.findings.push(`The current map viewport returned ${(inspection.features || []).length} rendered feature sample(s)${categories.length ? ` across ${categories.join(", ")}` : ""}.`);
      base.findings.push("This map has no verified vacant-parcel, ownership, or property-listing feed. Empty-looking ground may be private, restricted, already allocated, or simply unmapped.");
      base.nextSteps.push("To check a specific property, provide its parcel boundary or address and verify ownership, land use and availability with the relevant official records or seller.");
    } else {
      base.findings.push("No current map inspection result was supplied, so I have not identified or inferred any vacant land.");
      base.nextSteps.push("Inspect the desired area on the map or provide a specific address/parcel; the current data still cannot establish sale availability or title.");
    }
    return base;
  }
  if (intent === "ownership" || intent === "purchase") {
    base.conclusion = intent === "ownership" ? "Ownership is unverified; I cannot establish whether this is government or private land." : "I cannot recommend purchasing this land from the available evidence.";
    base.findings.push("Coordinates, mapped land use, nearby institutions and tax/khata information do not establish clear title. No authenticated title records are connected.");
    base.nextSteps.push("Provide the parcel identifier and relevant ownership, encumbrance, conversion and approval records for review.");
    if (intent === "ownership") return base;
  }
  const calls = new Map<string, string>();
  let latestFingerprint: string | undefined;
  let evaluation: z.infer<typeof screeningSchema> | undefined;
  for (const message of messages.slice(userIndex + 1)) {
    for (const call of message.tool_calls || []) calls.set(call.id, call.function.name);
    if (message.role !== "tool" || !message.tool_call_id) continue;
    try {
      const result = JSON.parse(message.content || "{}");
      if (result.ok !== true) continue;
      const name = calls.get(message.tool_call_id);
      if (["read_project", "create_concept_plot", "update_building", "undo_design_change"].includes(name || "")) {
        latestFingerprint = typeof result.data?.fingerprint === "string" ? result.data.fingerprint : undefined;
        evaluation = undefined; // Any design/context change invalidates earlier analysis.
      }
      if (name === "evaluate_plot") {
        const parsed = screeningSchema.safeParse(result.data);
        if (parsed.success && latestFingerprint === parsed.data.fingerprint) evaluation = parsed.data;
      }
    } catch { /* A malformed tool result is never evidence of approval. */ }
  }
  if (!evaluation) {
    base.findings.push("No fresh, matching plot evaluation is available for this request.");
    base.nextSteps.push("Identify the plot and evaluate its current building configuration. A camera position alone is insufficient for parcel-specific checks.");
    return base;
  }
  const e = evaluation;
  const achieved = e.conceptualBlock.totalFloorAreaSqFt / e.plotAreaSqFt;
  const expectedArea = e.conceptualBlock.footprintAreaSqFt * e.configuredBuilding.floors;
  if (Math.abs(expectedArea - e.conceptualBlock.totalFloorAreaSqFt) > Math.max(2, expectedArea * 0.001)) {
    base.findings.push("The returned building measurements are inconsistent; the calculation needs to be rerun.");
    base.nextSteps.push("Re-evaluate the selected plot before relying on these measurements.");
    return base;
  }
  const farConflict = achieved > e.estimatedFar + 0.005;
  const heightConflict = e.configuredBuilding.floors * 3.5 > e.estimatedMaxHeightM;
  const coverage = e.conceptualBlock.footprintAreaSqFt / e.plotAreaSqFt * 100;
  const coverageConflict = e.estimatedMaxCoveragePct !== undefined && coverage > e.estimatedMaxCoveragePct + 0.01;
  const environmentalFlag = [e.lakeScreening.status, e.drainScreening.status].includes("violation");
  const conflict = farConflict || heightConflict || coverageConflict || environmentalFlag || Boolean(e.screeningRestriction);
  if (conflict) {
    base.outcome = "CONFLICT_IDENTIFIED";
    base.conclusion = "The current proposal has a preliminary screening conflict. Buildability is not established.";
  }
  base.findings.push(`Selected plot: ${e.plotAreaSqFt.toLocaleString("en-IN")} sq ft. Conceptual ${e.configuredBuilding.buildingType} block: ${e.configuredBuilding.floors} total storeys (G+${e.configuredBuilding.floors - 1}), ${e.configuredBuilding.floors * 3.5} m high using a 3.5 m/storey assumption.`);
  base.findings.push(`Calculated block FAR: ${achieved.toFixed(2)}. Provisional screening allowance: ${e.estimatedFar.toFixed(2)}.${farConflict ? " The block exceeds that allowance." : " The block is within that allowance; this alone does not establish feasibility."}`);
  if (heightConflict) base.findings.push("The proposed height exceeds the provisional height estimate.");
  if (coverageConflict) base.findings.push(`Calculated ground coverage ${coverage.toFixed(2)}% exceeds the provisional coverage allowance of ${e.estimatedMaxCoveragePct}%. Reducing floors alone does not reduce this footprint.`);
  if (environmentalFlag || e.screeningRestriction) base.findings.push("A possible environmental or land-use restriction was flagged. Its boundary, applicable rule and legal effect remain unverified.");
  base.findings.push(`Road width is configured as ${e.configuredBuilding.roadWidthM} m; it is not a verified legal access survey. Zoning, jurisdiction and applicable rule versions remain unverified.`);
  base.findings.push("A residential-area label alone does not permit a large building. Use compatibility, density/FAR, coverage, setbacks, height, road access, parking and fire access must all be established.");
  if (farConflict || heightConflict) {
    const candidate = Math.min(e.configuredBuilding.floors - 1,
      Math.floor(e.estimatedFar * e.plotAreaSqFt / e.conceptualBlock.footprintAreaSqFt), Math.floor(e.estimatedMaxHeightM / 3.5));
    if (candidate >= 1) {
      const candidateFar = e.conceptualBlock.footprintAreaSqFt * candidate / e.plotAreaSqFt;
      base.nextSteps.push(`Modeled floor-only alternative: ${candidate} total storeys (G+${candidate - 1}), FAR ${candidateFar.toFixed(2)}, height ${(candidate * 3.5).toFixed(1)} m. This fits only the provisional FAR/height estimates; it does not resolve ownership, zoning, footprint coverage, setbacks, access or environmental restrictions.`);
    } else base.nextSteps.push("No floor-only alternative fits these provisional limits; a revised footprint and a fresh evaluation are needed.");
  }
  base.nextSteps.push("Verify applicable planning rules, land-use classification, ownership and surveyed access before seeking approval or making a purchase decision.");
  return base;
}

export function renderLandAssessment(assessment: LandAssessment): string {
  return `**${assessment.conclusion}**\n\n${assessment.findings.map(finding => `- ${finding}`).join("\n")}\n\n**Next steps**\n\n${assessment.nextSteps.map(step => `- ${step}`).join("\n")}\n\n*Evidence level: provisional local data and calculations; not an official approval or refusal.*`;
}
