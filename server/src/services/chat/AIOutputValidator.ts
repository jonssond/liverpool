import type { GeminiStructuredOutput, ChatResponse } from "./types.js";
import { STANDARD_REFUSAL_MESSAGE } from "./types.js";
import type { CatalogVinyl } from "./CatalogSelector.js";

export function parseModelOutput(rawText: string): Partial<GeminiStructuredOutput> | null {
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

export function isRefusal(parsed: Partial<GeminiStructuredOutput> | null): boolean {
  return !parsed || parsed.tipo === "RECUSA";
}

export function filterValidIndices(
  indices: any[],
  catalogLength: number
): number[] {
  return Array.from(
    new Set(
      indices.filter(
        (idx): idx is number =>
          typeof idx === "number" &&
          Number.isInteger(idx) &&
          idx >= 0 &&
          idx < catalogLength
      )
    )
  ).slice(0, 3);
}

export function resolveVinyls(
  indices: number[],
  catalog: CatalogVinyl[]
): CatalogVinyl[] {
  return indices.map((idx) => catalog[idx]);
}

export function formatRecommendationMessage(vinyls: CatalogVinyl[]): string {
  const lines = vinyls.map(
    (v) =>
      `• ${v.title} — ${v.artist} (${v.genre}, ${v.year}) — R$ ${Number(v.price).toFixed(2)}`
  );
  return `Aqui estão as recomendações do nosso catálogo de vinis para você:\n${lines.join("\n")}`;
}

export function validate(
  rawText: string,
  catalogForAI: CatalogVinyl[]
): { message: string; suggestedVinylIds: string[] } {
  const parsed = parseModelOutput(rawText);

  if (isRefusal(parsed)) {
    return {
      message: STANDARD_REFUSAL_MESSAGE,
      suggestedVinylIds: [],
    };
  }

  if (parsed!.tipo !== "RECOMENDACAO" || !Array.isArray(parsed!.indices)) {
    return {
      message: STANDARD_REFUSAL_MESSAGE,
      suggestedVinylIds: [],
    };
  }

  const validIndices = filterValidIndices(parsed!.indices, catalogForAI.length);

  if (validIndices.length === 0) {
    return {
      message: STANDARD_REFUSAL_MESSAGE,
      suggestedVinylIds: [],
    };
  }

  const validatedVinyls = resolveVinyls(validIndices, catalogForAI);
  const suggestedVinylIds = validatedVinyls.map((v) => v.id);
  const message = formatRecommendationMessage(validatedVinyls);

  return { message, suggestedVinylIds };
}
