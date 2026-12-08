# Naksha 3D AI

The current [conditional land evidence, local retrieval and guardrails](AI_LAND_INTELLIGENCE.md)
extend this baseline. The default viewer now exposes twelve tools including
`search_knowledge`. General web research remains unavailable; local reference
retrieval is available with subject and verification labels.

Naksha 3D uses one conversational model with validated tools. Ordinary questions
receive direct answers. Project tasks use a bounded loop: model tool request →
browser execution → tool result → model explanation or next operation.

## Configuration

Set server-only `GROQ_API_KEY` in `.env.local`. Optionally set `GROQ_MODEL` to a
Groq model supporting function calling; the default is `openai/gpt-oss-120b`.
Other providers' keys are never sent to Groq. No key is exposed to the browser.
Missing credentials and upstream failures produce explicit errors rather than
synthetic answers. Provider requests have a 25-second timeout; the browser turn
has a 120-second request budget and a maximum of eight tool executions.

## Tools in the 3D Digital Twin Viewer

- `read_project`: selected site, actual plot and current building configuration.
- `search_location`: bounded Bengaluru place search through Nominatim, cached
  for a day. It finds places, not property listings or parcel boundaries.
- `navigate`: move to coordinates when no plot is selected. Clear the current
  plot with the UI before changing sites to avoid mixing plot and site data.
- `inspect_map`: sample up to 40 currently rendered geographic features. This
  does not establish complete coverage or whether land is available.
- `set_view`, `set_basemap`, `set_layer_visibility`: explicit map controls.
- `create_concept_plot`: hypothetical rectangle from supplied dimensions.
- `update_building`: floor count, use, and assumed road width. G+3 means four
  total storeys; the visual assumes 3.5 metres per storey.
- `evaluate_plot`: existing preliminary screening using plot-centre coordinates
  and current settings. Ownership is always returned to the AI as unverified.
- `undo_design_change`: reverse the latest AI plot creation or building update
  in the current mounted viewer. Navigation and manual UI edits are not undone.

Tools are validated on both server and client. The model gets execution results
before writing its final answer. Failed steps and partial completion remain in
the conversation and operation log. Old turns are dropped at complete turn
boundaries to preserve tool-call/result pairing. Reset clears conversation
history; it does not clear the map or undo history. The Cesium backup currently
supports conversation without these new map tools.

## Try it

1. “Explain recursion in two sentences.”
2. “Go to Whitefield.” (Clarify the candidate if needed.)
3. “At this site create a hypothetical 40 by 60 ft plot and a G+3 residential
   block, then evaluate it.”
4. “Reduce it to G+2 and evaluate again.”
5. “Undo the last building change.”
6. “Inspect the visible map features.”

## Limits

The 3D block is conceptual, with a percentage-scaled footprint, not a computed
legal setback envelope. Site evaluation uses the existing heuristic rules and
bundled GIS coverage. Its outputs do not verify property title, applicable law,
soil bearing capacity, foundation suitability or construction permission.
Detailed interiors, verified vacant-plot discovery, live web research, BIM
authoring and new save/export tools are outside this upgrade. Conversation and
undo history are in-memory, not persistent project storage.

## Verification

```powershell
npx tsx --test tests/*.test.ts
npx tsc --noEmit --incremental false
npm run build
```

The optional live-provider smoke check uses synthetic project data, calls the
configured provider, and verifies general answers plus the G+3 tool sequence:

```powershell
npx tsx scripts/smoke_naksha_ai.ts
```

To verify production while a development server is running, use an isolated
build directory in both commands. The default `npm run dev` remains unchanged.

```powershell
$env:NAKSHA_PREVIEW_BUILD = '1'
npm run build
npm run start -- --port 3108
```
