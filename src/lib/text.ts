export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9_\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function groupMatched(text: string, group: string[]): boolean {
  const normText = normalize(text);
  if (!normText) return false;
  return group.some((keyword) => {
    const normKw = normalize(keyword);
    return normKw.length > 0 && normText.includes(normKw);
  });
}

export function countWords(s: string): number {
  const trimmed = s.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
