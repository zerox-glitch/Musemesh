/**
 * Holographic reactor core for the command deck. Pure CSS/SVG decoration;
 * the numbers and status around it always come from real data.
 */
export function ReactorCore({ className }: { className?: string }) {
  return (
    <div className={`hq-core ${className ?? ""}`} aria-hidden>
      <div className="hq-core-aura" />
      <div className="hq-core-ring hq-core-ring-outer">
        <span />
      </div>
      <div className="hq-core-ring hq-core-ring-mid" />
      <div className="hq-core-ring hq-core-ring-inner">
        <span />
      </div>
      <div className="hq-core-crosshair" />
      <div className="hq-core-sphere">
        <span className="hq-core-glyph">M</span>
      </div>
      <div className="hq-core-orbit">
        <span />
      </div>
    </div>
  );
}
