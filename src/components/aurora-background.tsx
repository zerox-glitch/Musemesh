/**
 * Slow-drifting aurora mesh: teal, violet, and soft gold light behind the
 * entire product. Uses only transforms/opacity for smooth mobile rendering.
 */
export function AuroraBackground() {
  return (
    <div className="aurora-scene" aria-hidden>
      <span className="aurora-blob aurora-teal" />
      <span className="aurora-blob aurora-violet" />
      <span className="aurora-blob aurora-gold" />
      <span className="aurora-mesh" />
    </div>
  );
}
