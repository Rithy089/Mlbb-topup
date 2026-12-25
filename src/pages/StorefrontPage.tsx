import { ChristmasBanner } from "../components/ChristmasBanner";
import { HeroBanner } from "../components/HeroBanner";
import { LiveActivityTicker } from "../components/LiveActivityTicker";
import { TrustStrip } from "../components/TrustStrip";
import { GameGrid } from "../components/GameGrid";
import { FaqSection } from "../components/FaqSection";

interface StorefrontPageProps {
  christmas: boolean;
  onCloseChristmas: () => void;
  searchQuery: string;
  onClearSearch: () => void;
}

export function StorefrontPage({ searchQuery, onClearSearch, christmas, onCloseChristmas }: StorefrontPageProps) {
  return (
    <main className="mx-auto max-w-6xl px-3.5 sm:px-6 py-5 sm:py-7 space-y-5 sm:space-y-7">
      {!searchQuery.trim() && (
        christmas ? <ChristmasBanner onClose={onCloseChristmas} /> : <HeroBanner />
      )}
      {!searchQuery.trim() && <TrustStrip />}
      <GameGrid searchQuery={searchQuery} onClearSearch={onClearSearch} />
      {!searchQuery.trim() && <LiveActivityTicker />}
      <FaqSection />
    </main>
  );
}
