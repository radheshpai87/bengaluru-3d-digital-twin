// Optional live-provider check. Uses public example coordinates and synthetic
// project data; it never changes the map, database, or real user projects.
import { loadEnvConfig } from "@next/env";
import { NextRequest } from "next/server";
import assert from "node:assert/strict";
import { POST } from "../src/app/api/ai-chat/route";
import { runAgentTurn } from "../src/lib/naksha-agent-client";
import { toolSchemas } from "../src/lib/naksha-tools";
import { projectFingerprint } from "../src/lib/land-assessment";

async function main() {
  loadEnvConfig(process.cwd());
  let floors = 2;
  let evaluated = false;
  const syntheticPlot = { name: "Synthetic test plot", areaSqFt: 2400, widthFt: 40, depthFt: 60, type: "preset" };
  const config = () => ({ floors, buildingType: "residential", roadWidthM: 12 });
  const request: Parameters<typeof runAgentTurn>[0]["request"] = async (messages, toolsEnabled) => {
    const response = await POST(new NextRequest("http://localhost/api/ai-chat", {
      method: "POST", body: JSON.stringify({ messages, toolsEnabled }),
    }));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
    return data;
  };
  if (!process.argv.includes("--land-only")) {
  const general = await runAgentTurn({ history: [], query: "What is 17 times 23? Explain briefly.", request,
    execute: async () => { throw Error("General arithmetic must not operate the map"); },
  });
  assert.equal(general.operations.length, 0);
  assert.match(general.reply, /391/);
  console.log("PASS: normal answer without map tools");

  const concept = await runAgentTurn({ history: [], query: "What does FAR mean in architecture? Explain without changing the map.", request,
    execute: async () => { throw Error("Concept explanation must not operate the map"); },
  });
  assert.equal(concept.operations.length, 0);
  assert.match(concept.reply.toLowerCase(), /floor area ratio/);
  console.log("PASS: architecture explanation without map side effects");
  }

  const design = await runAgentTurn({ history: [], query: "Use my selected plot. Change the block to G+3 residential, then evaluate it.", request, readProjectBeforePlanning: true, evaluateAfterDesignChange: true,
    execute: async call => {
      if (call.function.name === "read_project") return { ok: true, data: {
        site: { lat: 12.9854, lon: 77.7289 },
        plot: syntheticPlot, fingerprint: await projectFingerprint(syntheticPlot, config()),
        building: config(),
        note: "Synthetic data for testing only. Road width is an assumption.",
      } };
      if (call.function.name === "update_building") {
        const input = toolSchemas.update_building.parse(JSON.parse(call.function.arguments));
        floors = input.floors ?? floors;
        return { ok: true, data: { floors, fingerprint: await projectFingerprint(syntheticPlot, config()), heightM: floors * 3.5, note: "Synthetic block updated." } };
      }
      if (call.function.name === "evaluate_plot") {
        assert.equal(floors, 4, "Evaluation must follow the four-storey update");
        evaluated = true;
        return { ok: true, data: {
          fingerprint: await projectFingerprint(syntheticPlot, config()),
          configuredBuilding: config(), plotAreaSqFt: 2400, estimatedFar: 2, estimatedMaxHeightM: 30,
          conceptualBlock: { footprintAreaSqFt: 1614, totalFloorAreaSqFt: 1614 * floors },
          screeningRestriction: null, lakeScreening: { status: "unknown" }, drainScreening: { status: "unknown" },
          note: "Synthetic preliminary screening. Ownership and legal approval unknown.",
        } };
      }
      return { ok: false, error: "Not needed for this synthetic test." };
    },
  });
  if (!evaluated) throw new Error(`Live workflow did not complete: ${design.reply}`);
  assert.equal(floors, 4, "G+3 must result in four total storeys");
  assert.equal(evaluated, true);
  assert.ok(design.operations.every(operation => operation.ok));
  assert.match(design.reply, /preliminary screening conflict/);
  console.log("PASS: real model reads project, sets G+3 to four storeys, and evaluates after the update");
  console.log(design.reply);
}

main().catch(error => { console.error(error instanceof Error ? error.message : "Live smoke check failed"); process.exitCode = 1; });
