export function normalizeText(text: string): string {
  return text.toLowerCase();
}

export interface SearchTerms {
  terms: string[];
  yearRange: { start: number; end: number } | null;
}

export function extractSearchTerms(message: string): SearchTerms {
  const messageLower = message.toLowerCase();
  const terms = messageLower
    .split(/[\s,;.!?]+/)
    .filter((w) => w.length > 0 && w.length < 50);

  const decadeMatch = messageLower.match(/(\d{4}s?|anos? (\d0)s?)/i);
  let yearRange: { start: number; end: number } | null = null;
  if (decadeMatch) {
    const year = parseInt(decadeMatch[1] || decadeMatch[2] || '');
    if (!isNaN(year) && year >= 1900 && year <= 2100) {
      const decade = Math.floor(year / 10) * 10;
      yearRange = { start: decade, end: decade + 9 };
    }
  }

  return { terms, yearRange };
}
