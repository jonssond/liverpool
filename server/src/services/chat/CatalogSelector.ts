import type { Vinyl } from "../../entities/Vinyl.entity.js";
import { extractSearchTerms } from "./textNormalization.js";

const CHAT_MAX_CATALOG = 80;

export interface CatalogVinyl {
  id: string;
  title: string;
  artist: string;
  genre: string;
  year: number;
  price: number;
  stock: number;
  coverUrl: string;
  styles?: string[];
}

async function getPurchasedVinylIds(
  customerId: string,
  orderRepository: any
): Promise<Set<string>> {
  const orders = await orderRepository.findByCustomerId(customerId);
  const purchased = new Set<string>();
  for (const order of orders) {
    if (order.items && Array.isArray(order.items)) {
      for (const item of order.items) {
        if (item.vinylId) purchased.add(item.vinylId);
      }
    }
  }
  return purchased;
}

function scoreVinyl(
  vinyl: CatalogVinyl,
  terms: string[],
  purchasedIds: Set<string>
): number {
  let score = 0;

  for (const term of terms) {
    if (vinyl.title.toLowerCase().includes(term)) score += 10;
    if (vinyl.artist.toLowerCase().includes(term)) score += 8;
    if (vinyl.genre.toLowerCase().includes(term)) score += 5;
    if ((vinyl.styles || []).some((s: string) => s.toLowerCase().includes(term)))
      score += 3;
  }

  if (purchasedIds.has(vinyl.id)) score -= 2;
  if (vinyl.stock > 0) score += 0.5;

  return score;
}

function matchByTerms(
  candidates: CatalogVinyl[],
  terms: string[]
): CatalogVinyl[] {
  if (terms.length === 0) return candidates;

  const scored = candidates.map((v) => ({
    vinyl: v,
    score: scoreVinyl(v, terms, new Set()),
  }));

  return scored.sort((a, b) => b.score - a.score).map((s) => s.vinyl);
}

function rankByProfile(
  candidates: CatalogVinyl[],
  purchasedIds: Set<string>
): CatalogVinyl[] {
  const scored = candidates.map((v) => ({
    vinyl: v,
    score: scoreVinyl(v, [], purchasedIds),
  }));

  return scored.sort((a, b) => b.score - a.score).map((s) => s.vinyl);
}

function mergeAndLimit(candidates: CatalogVinyl[], limit: number): CatalogVinyl[] {
  return candidates.slice(0, Math.min(limit, candidates.length));
}

export async function selectCandidates(
  message: string,
  customerId: string,
  allVinyls: CatalogVinyl[],
  orderRepository: any
): Promise<CatalogVinyl[]> {
  const { terms, yearRange } = extractSearchTerms(message);
  const purchasedIds = await getPurchasedVinylIds(customerId, orderRepository);

  let candidates = allVinyls;

  if (yearRange) {
    candidates = candidates.filter(
      (v) => v.year >= yearRange.start && v.year <= yearRange.end
    );
  }

  if (terms.length > 0) {
    candidates = matchByTerms(candidates, terms);
  } else {
    candidates = rankByProfile(candidates, purchasedIds);
  }

  return mergeAndLimit(candidates, CHAT_MAX_CATALOG);
}
