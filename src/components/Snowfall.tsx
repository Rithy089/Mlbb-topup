import { Snowflake } from "lucide-react";

export function Snowfall() {
  return (
    <div className="store-snow" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => {
        const duration = 9 + (i * 7) % 10;
        return (
          <span key={i} style={{
            left: `${(i * 37 + 2) % 100}%`,
            animationDuration: `${duration}s`,
            animationDelay: `-${duration * ((i * 13) % 36) / 36}s`,
            opacity: 0.35 + (i % 5) * 0.1,
          }}>
            {i % 3 === 0 && <Snowflake size={12 + (i % 7)} />}
          </span>
        );
      })}
    </div>
  );
}
