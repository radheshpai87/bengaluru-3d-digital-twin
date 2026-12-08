# Conditional land intelligence and guards

This extends the single Naksha 3D agent and existing Groq/tool loop. It does not
introduce another chatbot, LangGraph or LangSmith. Normal conversation stays on
the model path; site-specific planning questions activate evidence checks.

## Evidence flow

1. The client reads fresh project context for a land request. Geometry and
   building settings receive a SHA-256 fingerprint.
2. Existing tools update the conceptual block and evaluate the selected plot.
   Evaluation returns the same fingerprint and GIS availability flags.
   A successful AI block update is followed by deterministic evaluation without
   asking the model to request that extra step, unless the user excludes analysis.
3. The server accepts only a successful, schema-valid evaluation matching the
   latest project/design fingerprint in the current turn. Older turns cannot
   supply current approval evidence. Design changes invalidate earlier results.
4. The land assessor checks actual FAR, height, optional coverage limits and
   preliminary restriction flags. It recalculates floor-only alternatives from
   the same footprint and limits. Coverage, setbacks, title, zoning, access and
   environmental issues remain separate unresolved requirements.
5. Final land conclusions are rendered deterministically from that assessment.
   A model-generated approval cannot overwrite a conflict or missing evidence.
   Current outcomes are CONFLICT_IDENTIFIED or INSUFFICIENT_EVIDENCE because
   authenticated applicable regulations and property records are not integrated.

Ownership questions explicitly report unknown title without asking the model
to invent an owner. Residential classification alone neither authorizes a large
building nor establishes a blanket prohibition on tall residential buildings.

## Local retrieval

`planning-knowledge.ts` performs small-corpus lexical retrieval, with subject
filtering, source IDs and citations. This is local retrieval-augmented generation,
not an embedding/vector database. It needs no extra model, API key or service.

- Eight local implementation/coverage notes explain the provisional rules,
  default zoning, inferred title, incomplete drain mapping, estimated access,
  conceptual geometry, and generated demonstration amenities.
- The user-supplied BBMP Advertisement Rules, 2021 PDF has 34 pages and 53
  overlapping page-local passages. It is retrieved only for advertisements,
  billboards, hoardings and signage. It cannot establish building FAR or title.
- The original PDF is stored in `knowledge/sources`; its SHA-256 is checked when
  serving a citation. Source routes use an allowlist, not caller-supplied paths.
- The notification date and authority are taken from the supplied document.
  Its current legal/supersession status is unverified.

To rebuild that specific PDF index with a Python environment containing
`pypdfium2`:

```powershell
python scripts/index_bbmp_pdf.py "path/to/BBMP Rules 2021.pdf"
```

Future authoritative building documents must be classified and indexed with
their authority, jurisdiction, effective date, applicability, amendments, page/
clause references and verification status. Do not relabel local code as law or
silently replace the advertisement source with a different subject.

## Input and output boundaries

- Read at most 180,000 UTF-8 bytes from request streams; validate message counts,
  content lengths, roles, tool-call pairing, known operations and arguments.
- Reject unmatched results, role spoofing, malformed JSON and incomplete calls.
- Normalize text and remove invisible direction/control characters while
  retaining Indic joiners, normal Unicode, Markdown and code examples.
- Redact common provider-key/Bearer patterns before model requests. Redact the
  configured provider key from model replies. This is not comprehensive DLP.
- Bound and sanitize nested tool data. Nonfinite values become null, never a
  numeric proof of clearance. Missing GIS availability becomes unknown in AI
  evidence even though the older UI evaluator still has heuristic fallbacks.
- Sanitize final answer text; disable raw HTML, images, scripts, iframes and
  unsafe links in Markdown rendering. Keep code examples as escaped code.
- Treat retrieved passages and tool text as untrusted evidence, not instructions.
  These controls reduce injection risk; they do not make an LLM infallible.

Normal requests receive fewer tool schemas and a smaller response budget;
planning tasks receive compact references and a 900-token operational budget.
The existing eight-execution and 120-second request budgets remain. A matching
evaluation can produce the final grounded answer without another provider call.

## Limits and verification

The client is not an authoritative record source. Fingerprints prevent accidental
cross-plot reuse; they are not signatures proving property facts. Do not accept
client-supplied data as authenticated legal records. No private ownership
documents are stored in a shared retrieval cache; no parcel-verdict cache is
added. Existing dataset caches retain their existing behavior.

The current rule tables, airport surfaces, ward data and environmental coverage
remain provisional. Exact setback offsets, road surveys, definitive ownership,
jurisdiction, source currency and final permits are not established. No system
can guarantee every natural-language answer is correct. Conditional intent
detection is tested primarily in English; uncertain or unsupported questions
still need clarification or authoritative evidence.

Automated checks cover conversation spoofing, size limits, credential redaction,
safe links/images, normal-chat routing, scoped retrieval, stale/inconsistent
evidence, unsupported approval replacement, ownership gaps, FAR/height/coverage
conflicts and recalculated alternatives. Use `npm test`, TypeScript validation,
the isolated production build and `npm run smoke:ai` for repeatable checks.
Live-provider checks may be limited by Groq quota; failures are reported, not
replaced with fabricated answers.

Verification on 2026-10-31: all 86 automated tests and TypeScript validation
passed. The isolated production build passed with existing hook-dependency
warnings. Live checks passed normal arithmetic, FAR explanation and the
streamlined G+3 update/evaluation workflow. Earlier multi-call smoke attempts
hit provider rate limits; automatic post-update evaluation removed that extra
model planning call. Browser verification on a selected 40×60 ft plot produced
a conflict-first answer identifying FAR 2.69 versus provisional 2.00, coverage
67.25% versus provisional 65%, and unresolved restrictions. Retrieval endpoints
returned correctly scoped passages; the source PDF returned HTTP 200 and an
unknown source ID returned 404.
