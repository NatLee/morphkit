/** The MorphKit mark: a round station, a line, a square station — one thing becoming another. */
export function BrandMark() {
  return (
    <svg className="brand-svg" viewBox="0 0 34 22" aria-hidden="true">
      <path d="M6 11h22" stroke="var(--accent)" strokeWidth="5" />
      <circle cx="6.5" cy="11" r="4.5" fill="var(--bar)" stroke="var(--bar-ink)" strokeWidth="3" />
      <rect x="23" y="6.5" width="9" height="9" fill="var(--bar)" stroke="var(--bar-ink)" strokeWidth="3" />
    </svg>
  );
}
