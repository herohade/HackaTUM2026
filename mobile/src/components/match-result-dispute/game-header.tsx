import { ScreenHeader } from '@/components/screen-header';
import { spotName } from '@/features/courts/format';
import { SPORTS } from '@/features/courts/sports';
import { useCourt } from '@/features/courts/use-courts';
import type { Game } from '@/features/games/results';

type Props = { game: Game; title?: string; backLabel: string; onBack?: () => void };

/** Back button, optional title, and "Westpark tables · best of 3" (or "· decider, one set"). */
export function GameHeader({ game, title, backLabel, onBack }: Props) {
  const court = useCourt(game.courtId);
  const place = court ? spotName(court) : SPORTS[game.sport].label;
  const format = game.bestOf === 1 ? 'decider, one set' : `best of ${game.bestOf}`;
  return <ScreenHeader title={title} subtitle={`${place} · ${format}`} backLabel={backLabel} onBack={onBack} />;
}
