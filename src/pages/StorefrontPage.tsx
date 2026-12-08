import { HeroBanner } from "../components/HeroBanner";
import { LiveActivityTicker } from "../components/LiveActivityTicker";
import { TrustStrip } from "../components/TrustStrip";
import { GameGrid } from "../components/GameGrid";
import { FaqSection } from "../components/FaqSection";

interface StorefrontPageProps {
  searchQuery: string;
  onClearSearch: () => void;
}

export function StorefrontPage({ searchQuery, onClearSearch }: StorefrontPageProps) {
  return (
    <main className="mx-auto max-w-6xl px-3.5 sm:px-6 py-5 sm:py-7 space-y-5 sm:space-y-7">
      {!searchQuery.trim() && (
        <>
          <HeroBanner />
          <LiveActivityTicker />
        </>
      )}
      <TrustStrip />
      <GameGrid searchQuery={searchQuery} onClearSearch={onClearSearch} />
      <FaqSection />
    </main>
  );
}
