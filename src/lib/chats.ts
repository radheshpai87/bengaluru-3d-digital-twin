import { z } from "zod";
/** A saved chat keeps only what was said, not the data that was read on the way. */
export const Line = z.object({ who: z.enum(["me", "copilot"]), text: z.string().min(1).max(8000), did: z.array(z.string().max(60)).max(12).optional() });
export const ChatInput = z.object({ title: z.string().trim().min(1).max(120), lines: z.array(Line).min(1).max(200) });
export type Line = z.infer<typeof Line>;
