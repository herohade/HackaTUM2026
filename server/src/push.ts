/** Expo push notifications ("Lena is at Basketball"). */

const EMOJI: Record<string, string> = {
  table_tennis: '🏓',
  basketball: '🏀',
  soccer: '⚽',
  beachvolleyball: '🏐',
  volleyball: '🏐',
  tennis: '🎾',
  skateboard: '🛹',
  boules: '⚪',
};
const LABEL: Record<string, string> = {
  table_tennis: 'Table tennis',
  basketball: 'Basketball',
  soccer: 'Football',
  beachvolleyball: 'Beach volleyball',
  volleyball: 'Volleyball',
  tennis: 'Tennis',
  skateboard: 'Skate spot',
  boules: 'Boules',
};

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export async function sendPush(
  tokens: string[],
  court: { id: string; sport: string; name: string | null },
  who: string,
  url = EXPO_PUSH_URL,
) {
  const messages = tokens.map((to) => ({
    to,
    title: `${EMOJI[court.sport] ?? '📍'} ${who} is at ${court.name ?? LABEL[court.sport] ?? 'your court'}`,
    body: 'Just checked in. Head over and play.',
    data: { courtId: court.id },
    sound: 'default',
  }));
  // Expo accepts up to 100 messages per request.
  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
    if (!res.ok) console.error('Expo push failed', res.status, await res.text());
  }
}
