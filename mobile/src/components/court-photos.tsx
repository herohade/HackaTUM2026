import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

import { requireAccount } from '@/components/auth/require-account';
import { Button, tap } from '@/components/ui';
import { addPhoto, ME, removePhoto, useCourtPhotos } from '@/features/community/store';
import type { Court } from '@/features/courts/osm';
import { SPORTS } from '@/features/courts/sports';
import { useFlag } from '@/features/flags/flags';
import { useT } from '@/features/i18n';
import { WIKIMEDIA_HEADERS, useOsmPhoto } from '@/features/photos/osm-photo';
import { pickPhoto } from '@/features/photos/pick';
import { radius, space, type, useTokens } from '@/theme/tokens';

type Slide = { key: string; uri: string; credit: string; source?: string; mineId?: string; headers?: Record<string, string> };

/**
 * Photos of a court: members' photos first, then the one OpenStreetMap links
 * (if any). Behind the `courtPhotos` feature flag (Developer settings).
 */
export function CourtPhotos({ court, isMember }: { court: Court; isMember: boolean }) {
  const enabled = useFlag('courtPhotos');
  if (!enabled) return null;
  return <Gallery court={court} isMember={isMember} />;
}

function Gallery({ court, isMember }: { court: Court; isMember: boolean }) {
  const t = useTokens();
  const tr = useT();
  const photos = useCourtPhotos(court.id);
  const { data: osm } = useOsmPhoto(court);
  // Measured box size: '100%' heights inside a horizontal ScrollView can resolve to 0.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const sport = SPORTS[court.sport];

  const slides: Slide[] = [
    ...photos.map((p) => ({
      key: p.id,
      uri: p.uri,
      credit: p.user.id === ME.id ? tr('photos.yours') : tr('photos.byName', { name: p.user.name }),
      mineId: p.user.id === ME.id ? p.id : undefined,
    })),
    // Browsers forbid setting User-Agent, so the Wikimedia headers are for phones only.
    ...(osm ? [{ key: 'osm', uri: osm.uri, credit: osm.credit, source: osm.source, headers: process.env.EXPO_OS === 'web' ? undefined : WIKIMEDIA_HEADERS }] : []),
  ];
  const current = slides[Math.min(page, Math.max(0, slides.length - 1))];

  const add = async (source: 'camera' | 'library') => {
    setError(null);
    try {
      const photo = await pickPhoto(source);
      if (photo) {
        addPhoto(court.id, photo);
        setPage(0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : tr('photos.cantAdd'));
    }
  };
  const chooseSource = () => {
    if (!requireAccount()) return;
    if (process.env.EXPO_OS === 'web') return add('library');
    Alert.alert(tr('photos.addTitle'), undefined, [
      { text: tr('photos.take'), onPress: () => add('camera') },
      { text: tr('photos.library'), onPress: () => add('library') },
      { text: tr('common.cancel'), style: 'cancel' },
    ]);
  };
  const remove = (id: string) => {
    // Alert.alert shows nothing in a browser.
    if (process.env.EXPO_OS === 'web') {
      if (globalThis.confirm?.(tr('photos.removeTitle')) ?? true) removePhoto(id);
      return;
    }
    Alert.alert(tr('photos.removeTitle'), undefined, [
      { text: tr('photos.remove'), style: 'destructive', onPress: () => removePhoto(id) },
      { text: tr('common.cancel'), style: 'cancel' },
    ]);
  };

  return (
    <View style={{ gap: space.sm }}>
      <View
        onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        // Empty: a short band, so a court without photos doesn't open with a big empty box.
        style={[{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: sport.color }, slides.length ? { aspectRatio: 4 / 3 } : { height: 104 }]}
      >
        {slides.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm }}>
            <Text style={{ fontSize: 40 }}>{sport.emoji}</Text>
            <Text style={[type.chip, { color: t.inverse }]}>{tr('photos.none')}</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => width && setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {slides.map((s) => (
              <Image
                key={s.key}
                source={{ uri: s.uri, headers: s.headers }}
                style={{ width, height }}
                contentFit="cover"
                transition={150}
                accessibilityLabel={s.credit}
              />
            ))}
          </ScrollView>
        )}

        {current && (
          <Pressable
            disabled={!current.source}
            onPress={() => current.source && Linking.openURL(current.source)}
            style={{
              position: 'absolute',
              left: space.sm,
              bottom: space.sm,
              right: space.sm,
              flexDirection: 'row',
            }}
          >
            <Text
              numberOfLines={1}
              style={[type.small, { color: t.inverse, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.sm, overflow: 'hidden' }]}
            >
              {current.credit}
              {current.source ? ' ↗' : ''}
            </Text>
          </Pressable>
        )}
        {slides.length > 1 && (
          <Text
            style={[type.small, { position: 'absolute', top: space.sm, right: space.sm, color: t.inverse, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.sm, overflow: 'hidden', fontVariant: ['tabular-nums'] }]}
          >
            {page + 1} / {slides.length}
          </Text>
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {isMember ? (
          <Button label={slides.length === 0 ? tr('photos.addFirst') : tr('photos.add')} variant="outline" size="sm" style={{ paddingHorizontal: space.lg }} onPress={chooseSource} />
        ) : null /* non-members: the Join button right below says it all */}
        {current?.mineId && (
          <Button
            label={tr('photos.remove')}
            variant="danger"
            size="sm"
            style={{ paddingHorizontal: space.lg }}
            onPress={() => {
              tap();
              remove(current.mineId!);
            }}
          />
        )}
      </View>
      {error && (
        <Text selectable style={[type.small, { color: t.danger }]}>
          {error}
        </Text>
      )}
    </View>
  );
}
