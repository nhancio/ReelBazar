import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { conductorApi, dealsApi, ledgerApi, socialApi } from '@reelbazaar/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { BrandHome } from '@/components/brand/BrandHome';
import { radius, spacing } from '@/theme';
import type { ConductorAction, Deal } from '@reelbazaar/config';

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

/** One Home route, two apps: brands get the launch room, creators get the studio. */
export default function HomeScreen() {
  const { user } = useAuth();
  const isBrand = user?.role === 'brand' || user?.persona === 'Brand';
  return isBrand ? <BrandHome /> : <CreatorHome />;
}

function CreatorHome() {
  const { user } = useAuth();
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [deals, setDeals] = useState<Deal[]>([]);
  const [balance, setBalance] = useState({ pending: 0, available: 0, paid: 0 });
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [actions, setActions] = useState<ConductorAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [d, l, s, a] = await Promise.allSettled([
      dealsApi.list(),
      ledgerApi.get(),
      socialApi.list(),
      conductorApi.actions('proposed'),
    ]);
    if (d.status === 'fulfilled') setDeals(d.value.deals);
    if (l.status === 'fulfilled') setBalance(l.value.balance);
    if (s.status === 'fulfilled') setAccounts(s.value.accounts);
    if (a.status === 'fulfilled') setActions(a.value.actions);
    const failure = [d, l, s, a].find((r) => r.status === 'rejected');
    setError(failure && failure.status === 'rejected' ? String(failure.reason?.message ?? 'Some data could not load') : null);
  }, []);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const resolveAction = useCallback(
    async (action: ConductorAction, approve: boolean) => {
      setActions((list) => list.filter((a) => a.id !== action.id));
      try {
        if (approve) await conductorApi.approve(action.id);
        else await conductorApi.reject(action.id);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Action failed');
      }
    },
    [],
  );

  const activeDeals = deals.filter((d) => !['paid', 'declined'].includes(d.stage));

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
      <Text style={[styles.eyebrow, { color: palette.textMuted }]}>CREATOR STUDIO</Text>
      <Text style={[styles.title, { color: palette.text }]}>
        Hey {user?.name?.split(' ')[0] || 'creator'}.
      </Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
        Deals, money and compliance, with Conductor keeping watch.
      </Text>

      <LinearGradient
        colors={[...palette.accentGradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.balanceCard}
      >
        <Text style={styles.balanceLabel}>Available to withdraw</Text>
        <Text style={styles.balanceValue}>{inr(balance.available)}</Text>
        <View style={styles.balanceRow}>
          <View style={styles.balanceItem}>
            <Text style={styles.balanceItemLabel}>Pending</Text>
            <Text style={styles.balanceItemValue}>{inr(balance.pending)}</Text>
          </View>
          <View style={styles.balanceItem}>
            <Text style={styles.balanceItemLabel}>Paid out</Text>
            <Text style={styles.balanceItemValue}>{inr(balance.paid)}</Text>
          </View>
          <View style={styles.balanceItem}>
            <Text style={styles.balanceItemLabel}>Active deals</Text>
            <Text style={styles.balanceItemValue}>{activeDeals.length}</Text>
          </View>
        </View>
      </LinearGradient>

      {error ? (
        <Text style={[styles.error, { color: palette.danger }]}>{error}</Text>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Needs your call</Text>
        <Text style={[styles.sectionCount, { color: palette.textMuted }]}>{actions.length}</Text>
      </View>
      {actions.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textMuted }]}>
          Nothing waiting. Conductor files suggestions here as they come up.
        </Text>
      ) : (
        actions.slice(0, 3).map((action) => (
          <View key={action.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>{action.kind.replace(/_/g, ' ')}</Text>
            <Text style={[styles.cardDetail, { color: palette.textSecondary }]} numberOfLines={2}>
              {JSON.stringify(action.payload)}
            </Text>
            <View style={styles.actionRow}>
              <Pressable
                onPress={() => void resolveAction(action, true)}
                style={[styles.actionButton, { backgroundColor: palette.accent }]}
              >
                <Text style={[styles.actionButtonText, { color: palette.textOnAccent }]}>Approve</Text>
              </Pressable>
              <Pressable
                onPress={() => void resolveAction(action, false)}
                style={[styles.actionButton, styles.actionGhost, { borderColor: palette.border }]}
              >
                <Text style={[styles.actionButtonText, { color: palette.textSecondary }]}>Reject</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Connected accounts</Text>
        <Pressable onPress={() => router.push('/(tabs)/profile')}>
          <Text style={[styles.sectionLink, { color: palette.accent }]}>Manage</Text>
        </Pressable>
      </View>
      <View style={styles.accountRow}>
        {(['instagram', 'x', 'linkedin'] as const).map((platform) => {
          const connected = accounts.find((a) => a.platform === platform);
          return (
            <View
              key={platform}
              style={[
                styles.accountChip,
                { backgroundColor: connected ? palette.accentSoft : palette.card, borderColor: connected ? palette.accent : palette.border },
              ]}
            >
              <Ionicons
                name={platform === 'instagram' ? 'logo-instagram' : platform === 'x' ? 'logo-twitter' : 'logo-linkedin'}
                size={16}
                color={connected ? palette.accent : palette.textMuted}
              />
              <Text style={[styles.accountText, { color: connected ? palette.accent : palette.textMuted }]}>
                {connected ? String(connected.handle) : platform}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Recent deals</Text>
        <Pressable onPress={() => router.push('/(tabs)/deals')}>
          <Text style={[styles.sectionLink, { color: palette.accent }]}>See all</Text>
        </Pressable>
      </View>
      {deals.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textMuted }]}>
          No deals yet. Matching brand campaigns will show up here.
        </Text>
      ) : (
        deals.slice(0, 3).map((deal) => (
          <View key={deal.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.dealRow}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{stageLabel[deal.stage] ?? deal.stage}</Text>
              <Text style={[styles.dealAmount, { color: palette.accent }]}>{inr(deal.amountInr)}</Text>
            </View>
            <Text style={[styles.cardDetail, { color: palette.textSecondary }]}>
              {deal.deadline ? `Due ${new Date(deal.deadline).toLocaleDateString()}` : 'Flexible deadline'} ·{' '}
              {deal.deliverables?.length ?? 0} deliverables
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 2.2 },
  title: { fontSize: 30, fontWeight: '700', marginTop: 6 },
  subtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
  balanceCard: { borderRadius: radius.card, padding: spacing.lg, marginTop: spacing.lg },
  balanceLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  balanceValue: { color: '#ffffff', fontSize: 40, fontWeight: '800', marginTop: 6 },
  balanceRow: { flexDirection: 'row', marginTop: spacing.lg, gap: spacing.lg },
  balanceItem: { flex: 1 },
  balanceItemLabel: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '600' },
  balanceItemValue: { color: '#ffffff', fontSize: 16, fontWeight: '700', marginTop: 2 },
  error: { marginTop: spacing.md, fontSize: 13 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.sm },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  sectionCount: { fontSize: 13, fontWeight: '600' },
  sectionLink: { fontSize: 13, fontWeight: '700' },
  empty: { fontSize: 14, lineHeight: 20 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  cardTitle: { fontSize: 15, fontWeight: '700', textTransform: 'capitalize' },
  cardDetail: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  actionButton: { borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 7 },
  actionGhost: { backgroundColor: 'transparent', borderWidth: StyleSheet.hairlineWidth },
  actionButtonText: { fontSize: 12, fontWeight: '700' },
  accountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  accountText: { fontSize: 12, fontWeight: '600', maxWidth: 110 },
  dealRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dealAmount: { fontSize: 15, fontWeight: '800' },
});
