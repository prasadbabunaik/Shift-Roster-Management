/* Official circular loader with the Grid-India seal (ported from the FTC Communication Portal). */
const SIZES = {
  page: { ring: 160, r: 70, stroke: 2.5, seal: 100, gap: 32, plate: 48 },
  inline: { ring: 96, r: 42, stroke: 2, seal: 60, gap: 16, plate: 24 },
  button: { ring: 18, r: 7, stroke: 2, seal: 0, gap: 0, plate: 0 },
};

export function GovLoader({
  size = "page",
  theme = "navy",
  overlay = false,
  label = "Loading",
  sublabel = "Please wait…",
}: {
  size?: keyof typeof SIZES;
  theme?: "navy" | "paper";
  overlay?: boolean;
  label?: string;
  sublabel?: string;
}) {
  const s = SIZES[size];
  const cx = s.ring / 2;
  if (size === "button") {
    return (
      <span className={`gov-loader gov-loader--button gov-loader--${theme}`} role="status" aria-label={label}>
        <svg width={s.ring} height={s.ring} viewBox={`0 0 ${s.ring} ${s.ring}`} aria-hidden>
          <circle cx={cx} cy={cx} r={s.r} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth={s.stroke} />
          <circle className="gov-loader__ring-active" cx={cx} cy={cx} r={s.r} fill="none" stroke="currentColor" strokeWidth={s.stroke} strokeLinecap="round" strokeDasharray={`${s.r * 1.5} ${s.r * 5}`} transform={`rotate(-90 ${cx} ${cx})`} />
        </svg>
      </span>
    );
  }
  const cls = ["gov-loader", `gov-loader--${size}`, `gov-loader--${theme}`, overlay ? "gov-loader--overlay" : ""].filter(Boolean).join(" ");
  return (
    <div className={cls} role="status" aria-live="polite">
      <div className="gov-loader__plate" style={{ padding: s.plate, gap: s.gap }}>
        <div className="gov-loader__ring-wrap" style={{ width: s.ring, height: s.ring }}>
          <svg className="gov-loader__ring" width={s.ring} height={s.ring} viewBox={`0 0 ${s.ring} ${s.ring}`} aria-hidden>
            <circle cx={cx} cy={cx} r={s.r} fill="none" stroke="var(--gov-loader-track)" strokeWidth={s.stroke} />
            <circle className="gov-loader__ring-active" cx={cx} cy={cx} r={s.r} fill="none" stroke="var(--brand-saffron)" strokeWidth={s.stroke} strokeLinecap="round" strokeDasharray={`${s.r * 1.5} ${s.r * 5}`} transform={`rotate(-90 ${cx} ${cx})`} />
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="gov-loader__seal" src="/logo-icon.png" alt="" width={s.seal} height={s.seal} draggable={false} />
        </div>
        <div className="gov-loader__copy">
          <div className="gov-loader__label">{label}</div>
          {sublabel ? <div className="gov-loader__sublabel">{sublabel}</div> : null}
        </div>
      </div>
    </div>
  );
}
