import advertisement from "../data/bbmp-advertisement-2021.json";
import { localPlanningKnowledge } from "../data/local-planning-knowledge";

export interface KnowledgePassage {
  id: string; sourceId: string; title: string; text: string; page?: number;
  topic: string; verification: string; citation: string;
}
const localPassages: KnowledgePassage[] = localPlanningKnowledge.map(item => ({
  ...item, sourceId: item.id, verification: "LOCAL_IMPLEMENTATION_UNVERIFIED_AS_LAW",
  citation: `/api/ai-knowledge/source?id=${item.id}`,
}));
const advertisementPassages: KnowledgePassage[] = advertisement.chunks.map(chunk => ({
  ...chunk, sourceId: advertisement.id, title: advertisement.title,
  topic: advertisement.topic, verification: advertisement.verificationStatus,
  citation: `/api/ai-knowledge/source?id=${advertisement.id}#page=${chunk.page}`,
}));
const stopWords = new Set("the a an is are can i we on in of to for my this that it and or with do does what how me please".split(" "));
function tokens(text: string) { return Array.from(new Set(text.toLowerCase().match(/[a-z0-9\u0900-\u0dff]+/g) || [])).filter(token => token.length > 1 && !stopWords.has(token)); }

// Small-corpus lexical retrieval. Subject filters prevent the advertisement PDF
// from being used as general building law. No external embedding service.
export function retrieveKnowledge(query: string, limit = 4): KnowledgePassage[] {
  const signage = /\b(advertis\w*|signage|billboards?|hoardings?|banners?)\b/i.test(query);
  const corpus = signage ? advertisementPassages : localPassages;
  const terms = tokens(query);
  if (!terms.length) return [];
  return corpus.map(passage => {
    const titleTokens = tokens(passage.title);
    const bodyTokens = new Set(tokens(passage.text));
    const score = terms.reduce((sum, term) => sum + (bodyTokens.has(term) ? 1 : 0) + (titleTokens.includes(term) ? 3 : 0), 0);
    return { passage, score };
  }).filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.passage.id.localeCompare(b.passage.id))
    .slice(0, Math.max(1, Math.min(5, limit))).map(item => item.passage);
}

export function localSource(id: string) { return localPlanningKnowledge.find(source => source.id === id); }
export const advertisementMetadata = {
  id: advertisement.id, title: advertisement.title, sha256: advertisement.sha256,
  pageCount: advertisement.pageCount, verificationStatus: advertisement.verificationStatus,
};
