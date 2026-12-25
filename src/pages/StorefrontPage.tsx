import { Snowflake } from "lucide-react";
import { ChristmasBanner } from "../components/ChristmasBanner";
import { HeroBanner } from "../components/HeroBanner";
import { LiveActivityTicker } from "../components/LiveActivityTicker";
import { TrustStrip } from "../components/TrustStrip";
import { GameGrid } from "../components/GameGrid";
import { FaqSection } from "../components/FaqSection";

function Snowfall() {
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

interface StorefrontPageProps {
  christmas: boolean;
  onCloseChristmas: () => void;
  searchQuery: string;
  onClearSearch: () => void;
}

export function StorefrontPage({ searchQuery, onClearSearch, christmas, onCloseChristmas }: StorefrontPageProps) {
  return (
    <>
      {christmas && <Snowfall />}
      <main className="mx-auto max-w-6xl px-3.5 sm:px-6 py-5 sm:py-7 space-y-5 sm:space-y-7">
        {!searchQuery.trim() && (
          christmas ? <ChristmasBanner onClose={onCloseChristmas} /> : <HeroBanner />
        )}
        {!searchQuery.trim() && <TrustStrip />}
        <GameGrid searchQuery={searchQuery} onClearSearch={onClearSearch} />
        {!searchQuery.trim() && <LiveActivityTicker />}
        <FaqSection />
      </main>
    </>
  );
}
