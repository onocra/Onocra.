// Presentation-only transforms. No evidence approval, weighting or release authority.
// Input must originate from the named engine's validated output, not raw evidence.
export function glScorePresentation(method, value) {
  if (!Number.isFinite(value)) return null;
  if (method === 'b52-relative') {
    if (value < 0 || value > 100) return null;
    return { method, original: value, signed: 2 * (value - 50), release: 'internal-pilot', scoringAuthorized: false };
  }
  if (method === 'spad-grade-difference' || method === 'stsd-grade-difference') {
    if (value < -100 || value > 100) return null;
    return { method, original: value, signed: value, release: 'internal-pilot', scoringAuthorized: false };
  }
  return null;
}
