export default function Avatar({
  name,
  hue,
  size = 96,
}: {
  name: string;
  hue: number;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const h2 = (hue + 45) % 360;
  const style: React.CSSProperties = {
    width: size,
    height: size,
    fontSize: size * 0.38,
    background: `linear-gradient(135deg, hsl(${hue} 72% 55%), hsl(${h2} 72% 45%))`,
  };
  return (
    <div
      style={style}
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-lg shadow-black/40 ring-2 ring-white/15 select-none"
    >
      {initials}
    </div>
  );
}
