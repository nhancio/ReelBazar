import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { campaignsApi, creatorsApi } from '@reelbazaar/api';
import { useTheme } from '@/context/ThemeContext';
import { radius, spacing } from '@/theme';
import type { Campaign } from '@reelbazaar/config';
import type { CreatorMatch } from '@reelbazaar/api';

export default function CreatorsScreen() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [creators, setCreators] = useState<CreatorMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    campaignsApi
      .list()
      .then((r) => {
        const live = r.campaigns.filter((c) => c.status === 'live');
        setCampaigns(live);
        setSelected((prev) => prev ?? live[0]?.id ?? null);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const loadCreators = useCallback(async (campaignId: string) => {
    try {
      const res = await creatorsApi.discover({ campaignId });
      setCreators(res.creators);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load creators');
    }
  }, []);

  useEffect(() => {
    if (selected) void loadCreators(selected);
  }, [selected, loadCreators]);

  const invite = useCallback(
    async (creator: CreatorMatch) => {
      if (!selected) return;
      setBusyId(creator.id);
      try {
        await campaignsApi.invite(selected, creator.id);
        setNotes((n) => ({ ...n, [creator.id]: 'Invited' }));
      } catch (e) {
        setNotes((n) => ({ ...n, [creator.id]: e instanceof Error ? e.message : 'Failed' }));
      } finally {
        setBusyId(null);
      }
    },
    [selected],
  );

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingBottom: 120, paddingHorizontal: spacing.lg }}
    >
      <Text style={[styles.title, { color: palette.text }]}>Find creators</Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
        Ranked by fit for the selected campaign.
      </Text>

      {campaigns.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textMuted }]}>
          Launch a live campaign first, then creators will be ranked against it.
        </Text>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {campaigns.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setSelected(c.id)}
                style={[
                  styles.chip,
                  {
                    borderColor: selected === c.id ? palette.accent : palette.border,
                    backgroundColor: selected === c.id ? palette.accentSoft : 'transparent',
                  },
                ]}
              >
                <Text style={{ color: selected === c.id ? palette.accent : palette.textMuted, fontSize: 12, fontWeight: '700' }}>
                  {c.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}

          {creators.map((creator) => (
            <View key={creator.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <View style={styles.between}>
                <Text style={[styles.name, { color: palette.text }]}>
                  {creator.name || creator.username || creator.id.slice(0, 8)}
                </Text>
                <Text style={[styles.score, { color: palette.accent }]}>fit {creator.score}</Text>
              </View>
              {creator.niches.length ? (
                <Text style={[styles.niches, { color: palette.textMuted }]} numberOfLines={1}>
                  {creator.niches.join(' · ')}
                </Text>
              ) : null}
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => void invite(creator)}
                  disabled={busyId === creator.id || notes[creator.id] === 'Invited'}
                  style={[
                    styles.button,
                    {
                      backgroundColor: notes[creator.id] === 'Invited' ? palette.cardElevated : palette.accent,
                      opacity: busyId === creator.id ? 0.5 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.buttonText, { color: notes[creator.id] === 'Invited' ? palette.textMuted : palette.textOnAccent }]}>
                    {notes[creator.id] === 'Invited' ? 'Invited' : busyId === creator.id ? 'Inviting…' : 'Invite'}
                  </Text>
                </Pressable>
                {notes[creator.id] && notes[creator.id] !== 'Invited' ? (
                  <Text style={[styles.note, { color: palette.danger }]} numberOfLines={1}>
                    {notes[creator.id]}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
  empty: { marginTop: spacing.xl, fontSize: 14, lineHeight: 20 },
  error: { marginTop: spacing.md, fontSize: 13 },
  chipRow: { gap: spacing.sm, paddingVertical: spacing.lg },
  chip: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingVertical: 8 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: 15, fontWeight: '700' },
  score: { fontSize: 12, fontWeight: '800' },
  niches: { fontSize: 12, marginTop: 4 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  button: { borderRadius: 999, paddingHorizontal: spacing.lg, paddingVertical: 8 },
  buttonText: { fontSize: 12, fontWeight: '700' },
  note: { fontSize: 11, flex: 1 },
});
