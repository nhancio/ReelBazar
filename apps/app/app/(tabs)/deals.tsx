import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dealsApi } from '@reelbazaar/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { radius, spacing } from '@/theme';
import type { Deal } from '@reelbazaar/config';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const stageLabel: Record<string, string> = {
  invited: 'Invited',
  negotiating: 'Negotiating',
  accepted: 'Accepted',
  in_progress: 'In progress',
  submitted: 'Submitted',
  approved: 'Approved',
  paid: 'Paid',
  declined: 'Declined',
};

const stageColor = (stage: string, palette: ReturnType<typeof useTheme>['palette']) => {
  if (stage === 'declined') return palette.danger;
  if (stage === 'paid' || stage === 'approved') return palette.success;
  if (stage === 'invited' || stage === 'submitted') return palette.warning;
  return palette.accent;
};

export default function CreatorDealsScreen() {
  const { palette } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const isBrand = user?.role === 'brand' || user?.persona === 'Brand';

  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [deliverableUrl, setDeliverableUrl] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await dealsApi.list();
      setDeals(res.deals);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load deals');
    }
  }, []);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const move = useCallback(
    async (deal: Deal, stage: string) => {
      setBusyId(deal.id);
      try {
        await dealsApi.update(deal.id, { stage });
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not update deal');
      } finally {
        setBusyId(null);
      }
    },
    [load],
  );

  const submit = useCallback(async () => {
    if (!submittingId || !deliverableUrl.trim()) return;
    setBusyId(submittingId);
    try {
      await dealsApi.submitDeliverable(submittingId, deliverableUrl.trim());
      setSubmittingId(null);
      setDeliverableUrl('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit deliverable');
    } finally {
      setBusyId(null);
    }
  }, [submittingId, deliverableUrl, load]);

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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.accent} />}
    >
      <Text style={[styles.title, { color: palette.text }]}>Deals</Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
        Every brand collaboration, from invite to payout.
      </Text>

      {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}

      {deals.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textMuted }]}>
          No deals yet. When a brand invites you, it lands here.
        </Text>
      ) : (
        deals.map((deal) => {
          const color = stageColor(deal.stage, palette);
          return (
            <View key={deal.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <View style={styles.row}>
                <View style={[styles.pill, { backgroundColor: `${color}22`, borderColor: `${color}44` }]}>
                  <Text style={[styles.pillText, { color }]}>{stageLabel[deal.stage] ?? deal.stage}</Text>
                </View>
                <Text style={[styles.amount, { color: palette.text }]}>{inr(deal.amountInr)}</Text>
              </View>
              <Text style={[styles.meta, { color: palette.textSecondary }]}>
                {deal.deadline ? `Due ${new Date(deal.deadline).toLocaleDateString()}` : 'Flexible deadline'} ·{' '}
                {deal.deliverables?.length ?? 0} deliverables
              </Text>

              {deal.deliverableUrl ? (
                <Pressable onPress={() => void Linking.openURL(deal.deliverableUrl!)} style={{ marginTop: 6 }}>
                  <Text style={{ color: palette.accent, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>
                    View deliverable →
                  </Text>
                </Pressable>
              ) : null}

              {deal.stage === 'invited' && !isBrand ? (
                <View style={styles.actions}>
                  <Pressable
                    disabled={busyId === deal.id}
                    onPress={() => void move(deal, 'accepted')}
                    style={[styles.button, { backgroundColor: palette.accent }]}
                  >
                    <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Accept</Text>
                  </Pressable>
                  <Pressable
                    disabled={busyId === deal.id}
                    onPress={() => void move(deal, 'declined')}
                    style={[styles.button, styles.ghost, { borderColor: palette.border }]}
                  >
                    <Text style={[styles.buttonText, { color: palette.textSecondary }]}>Decline</Text>
                  </Pressable>
                </View>
              ) : null}

              {deal.stage === 'accepted' && !isBrand ? (
                <Pressable
                  disabled={busyId === deal.id}
                  onPress={() => void move(deal, 'in_progress')}
                  style={[styles.button, styles.wide, { backgroundColor: palette.accent }]}
                >
                  <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Start work</Text>
                </Pressable>
              ) : null}

              {deal.stage === 'submitted' && isBrand ? (
                <View style={styles.actions}>
                  <Pressable
                    disabled={busyId === deal.id}
                    onPress={() => void move(deal, 'approved')}
                    style={[styles.button, { backgroundColor: palette.accent }]}
                  >
                    <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Approve</Text>
                  </Pressable>
                  <Pressable
                    disabled={busyId === deal.id}
                    onPress={() => void move(deal, 'in_progress')}
                    style={[styles.button, styles.ghost, { borderColor: palette.border }]}
                  >
                    <Text style={[styles.buttonText, { color: palette.textSecondary }]}>Changes</Text>
                  </Pressable>
                </View>
              ) : null}

              {deal.stage === 'approved' && isBrand ? (
                <Pressable
                  disabled={busyId === deal.id}
                  onPress={() => void move(deal, 'paid')}
                  style={[styles.button, styles.wide, { backgroundColor: palette.accent }]}
                >
                  <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Mark paid</Text>
                </Pressable>
              ) : null}

              {deal.stage === 'in_progress' && !isBrand ? (
                submittingId === deal.id ? (
                  <View style={styles.submitBox}>
                    <TextInput
                      value={deliverableUrl}
                      onChangeText={setDeliverableUrl}
                      placeholder="Deliverable link"
                      placeholderTextColor={palette.textMuted}
                      autoCapitalize="none"
                      style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
                    />
                    <Pressable
                      disabled={busyId === deal.id || !deliverableUrl.trim()}
                      onPress={() => void submit()}
                      style={[styles.button, { backgroundColor: palette.accent, opacity: deliverableUrl.trim() ? 1 : 0.5 }]}
                    >
                      <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Submit</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => {
                      setSubmittingId(deal.id);
                      setDeliverableUrl('');
                    }}
                    style={[styles.button, styles.wide, { backgroundColor: palette.accent }]}
                  >
                    <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Submit deliverable</Text>
                  </Pressable>
                )
              ) : null}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
  error: { marginTop: spacing.md, fontSize: 13 },
  empty: { marginTop: spacing.xl, fontSize: 14, lineHeight: 20 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  amount: { fontSize: 17, fontWeight: '800' },
  meta: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  button: { borderRadius: 999, paddingHorizontal: spacing.lg, paddingVertical: 9, alignItems: 'center' },
  wide: { marginTop: spacing.md },
  ghost: { backgroundColor: 'transparent', borderWidth: StyleSheet.hairlineWidth },
  buttonText: { fontSize: 13, fontWeight: '700' },
  submitBox: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  input: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8, fontSize: 13 },
});
