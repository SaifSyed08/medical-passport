export function fold(s: string): string;
export function romanizeDevanagari(s: string): string;
export function stripDose(s: string): string;
export function findMentions(text: string, meds: { id: string; name: string; generic: string }[]): {
  start: number; end: number; surface: string; name: string; entry: unknown; med: (Record<string, unknown> & { id: string }) | null; family: string;
}[];
