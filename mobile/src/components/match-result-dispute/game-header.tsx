import { ScreenHeader } from '@/components/screen-header';
import { spotName } from '@/features/courts/format';
import { useCourt } from '@/features/courts/use-courts';
import { formatLabel, scoreFormat } from '@/features/games/format';
import type { Game } from '@/features/games/results';
import { inSentence, sportLabel } from '@/features/i18n';

type Props = { game: Game; title?: string; backLabel: string; onBack?: () => void };

/** Back button, optional title, and "Westpark tables · best of 3" (or "· decider, one set", "· one game"). */
export function GameHeader({ game, title, backLabel, onBack }: Props) {
  const court = useCourt(game.courtId);
  const place = court ? spotName(court) : sportLabel(game.sport);
  const format = inSentence(formatLabel(scoreFormat(game.sport, game.bestOf)));
  return <ScreenHeader title={title} subtitle={`${place} · ${format}`} backLabel={backLabel} onBack={onBack} />;
}
