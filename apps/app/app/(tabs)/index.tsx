import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import Ionicons from '@expo/vector-icons/Ionicons';
import { conductorApi, dealsApi, ledgerApi, socialApi } from '@reelbazaar/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { BrandHome } from '@/components/brand/BrandHome';
import { formatActionSummary } from '@/lib/conductorFormat';
import { radius, spacing } from '@/theme';
import type { ConductorAction, Deal, LedgerEntry, SocialPlatform } from '@reelbazaar/config';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const MIN_PAYOUT = 100;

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
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [actions, setActions] = useState<ConductorAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Payout modal state
  const [showPayouts, setShowPayouts] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'upi' | 'bank'>('upi');
  const [upiId, setUpiId] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => Crypto.randomUUID());
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [payoutMessage, setPayoutMessage] = useState<string | null>(null);

  // Social connect modal state
  const [activePlatform, setActivePlatform] = useState<SocialPlatform | null>(null);
  const [handleInput, setHandleInput] = useState('');
  const [socialBusy, setSocialBusy] = useState(false);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [d, l, s, a] = await Promise.allSettled([
      dealsApi.list(),
      ledgerApi.get(),
      socialApi.list(),
      conductorApi.actions('proposed'),
    ]);
    if (d.status === 'fulfilled') setDeals(d.value.deals);
    if (l.status === 'fulfilled') {
      setBalance(l.value.balance);
      setEntries(l.value.entries);
    }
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

  const resolveAction = useCallback(async (action: ConductorAction, approve: boolean) => {
    setActions((list) => list.filter((a) => a.id !== action.id));
    try {
      if (approve) await conductorApi.approve(action.id);
      else await conductorApi.reject(action.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }, []);

  const submitPayout = useCallback(async () => {
    const amt = Number(payoutAmount);
    if (!Number.isInteger(amt) || amt < MIN_PAYOUT) {
      setPayoutMessage(`Enter a whole amount of at least ₹${MIN_PAYOUT}.`);
      return;
    }
    if (amt > balance.available) {
      setPayoutMessage(`Exceeds available balance of ${inr(balance.available)}.`);
      return;
    }
    if (payoutMethod === 'upi' && !/^[^@\s]+@[^@\s]+$/.test(upiId.trim())) {
      setPayoutMessage('Enter a valid UPI ID (e.g. name@upi).');
      return;
    }
    setPayoutBusy(true);
    setPayoutMessage(null);
    try {
      await ledgerApi.requestPayout(amt, idempotencyKey, {
        method: payoutMethod,
        ...(payoutMethod === 'upi' ? { upiId: upiId.trim() } : {}),
      });
      setPayoutAmount('');
      setUpiId('');
      setIdempotencyKey(Crypto.randomUUID());
      setPayoutMessage('Payout request submitted.');
      await load();
    } catch (e) {
      setPayoutMessage(e instanceof Error ? e.message : 'Payout request failed');
    } finally {
      setPayoutBusy(false);
    }
  }, [payoutAmount, balance.available, payoutMethod, upiId, idempotencyKey, load]);

  const startSocialOAuth = useCallback(async (platform: SocialPlatform) => {
    setSocialBusy(true);
    setSocialNotice(null);
    try {
      const res = await socialApi.authorize(platform);
      if (res.url) {
        await WebBrowser.openBrowserAsync(res.url);
        await load();
        return;
      }
      setSocialNotice(`OAuth for ${platform} is not configured yet — link your handle manually below.`);
    } catch (e) {
      setSocialNotice(e instanceof Error ? e.message : 'Could not start OAuth');
    } finally {
      setSocialBusy(false);
    }
  }, [load]);

  const linkManualHandle = useCallback(async () => {
    if (!activePlatform || !handleInput.trim()) return;
    setSocialBusy(true);
    setSocialNotice(null);
    try {
      await socialApi.manual(activePlatform, handleInput.trim());
      setHandleInput('');
      setActivePlatform(null);
      await load();
    } catch (e) {
      setSocialNotice(e instanceof Error ? e.message : 'Could not link account');
    } finally {
      setSocialBusy(false);
    }
  }, [activePlatform, handleInput, load]);

  const disconnectSocial = useCallback(async (platform: SocialPlatform) => {
    setSocialBusy(true);
    try {
      await socialApi.disconnect(platform);
      setActivePlatform(null);
      await load();
    } catch (e) {
      setSocialNotice(e instanceof Error ? e.message : 'Could not disconnect');
    } finally {
      setSocialBusy(false);
    }
  }, [load]);

  const activeDeals = deals.filter((d) => !['paid', 'declined'].includes(d.stage));
  const payouts = entries.filter((e) => e.type === 'payout');
  const activeAccount = activePlatform ? accounts.find((a) => a.platform === activePlatform) : undefined;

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
        <View style={styles.balanceHeader}>
          <View>
            <Text style={styles.balanceLabel}>Available to withdraw</Text>
            <Text style={styles.balanceValue}>{inr(balance.available)}</Text>
          </View>
          <Pressable
            onPress={() => {
              setPayoutMessage(null);
              setShowPayouts(true);
            }}
            style={styles.withdrawPill}
          >
            <Text style={styles.withdrawPillText}>Withdraw</Text>
          </Pressable>
        </View>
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
        actions.slice(0, 3).map((action) => {
          const view = formatActionSummary(action);
          return (
            <View key={action.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{view.title}</Text>
              <Text style={[styles.cardDetail, { color: palette.textSecondary }]} numberOfLines={2}>
                {view.detail}
              </Text>
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => void resolveAction(action, true)}
                  style={[styles.actionButton, { backgroundColor: palette.accent }]}
                >
                  <Text style={[styles.actionButtonText, { color: palette.textOnAccent }]}>{view.approveLabel}</Text>
                </Pressable>
                <Pressable
                  onPress={() => void resolveAction(action, false)}
                  style={[styles.actionButton, styles.actionGhost, { borderColor: palette.border }]}
                >
                  <Text style={[styles.actionButtonText, { color: palette.textSecondary }]}>Dismiss</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Connected accounts</Text>
        <Text style={[styles.sectionCount, { color: palette.textMuted }]}>Tap to connect</Text>
      </View>
      <View style={styles.accountRow}>
        {(['instagram', 'x', 'linkedin'] as const).map((platform) => {
          const connected = accounts.find((a) => a.platform === platform);
          return (
            <Pressable
              key={platform}
              onPress={() => {
                setSocialNotice(null);
                setHandleInput('');
                setActivePlatform(platform);
              }}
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
                {connected ? `@${String(connected.handle)}` : platform}
              </Text>
            </Pressable>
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

      <Modal visible={showPayouts} animationType="slide" transparent onRequestClose={() => setShowPayouts(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.dealRow}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Withdraw earnings</Text>
              <Pressable onPress={() => setShowPayouts(false)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </Pressable>
            </View>
            <Text style={[styles.cardDetail, { color: palette.textSecondary }]}>
              Available: {inr(balance.available)} · Min ₹{MIN_PAYOUT}
            </Text>
            <TextInput
              value={payoutAmount}
              onChangeText={(v) => {
                setPayoutAmount(v.replace(/[^0-9]/g, ''));
                setIdempotencyKey(Crypto.randomUUID());
              }}
              keyboardType="number-pad"
              placeholder="Amount in INR"
              placeholderTextColor={palette.textMuted}
              style={[styles.modalInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
            />
            <View style={styles.actionRow}>
              {(['upi', 'bank'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => {
                    setPayoutMethod(m);
                    setIdempotencyKey(Crypto.randomUUID());
                  }}
                  style={[
                    styles.actionButton,
                    {
                      backgroundColor: payoutMethod === m ? palette.accent : 'transparent',
                      borderWidth: StyleSheet.hairlineWidth,
                      borderColor: payoutMethod === m ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.actionButtonText, { color: payoutMethod === m ? palette.textOnAccent : palette.textSecondary }]}>
                    {m.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
            {payoutMethod === 'upi' ? (
              <TextInput
                value={upiId}
                onChangeText={(v) => {
                  setUpiId(v);
                  setIdempotencyKey(Crypto.randomUUID());
                }}
                autoCapitalize="none"
                placeholder="you@upi"
                placeholderTextColor={palette.textMuted}
                style={[styles.modalInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
              />
            ) : null}
            {payoutMessage ? <Text style={[styles.cardDetail, { color: palette.accent }]}>{payoutMessage}</Text> : null}
            <Pressable
              onPress={() => void submitPayout()}
              disabled={payoutBusy || balance.available < MIN_PAYOUT}
              style={[styles.actionButton, { backgroundColor: palette.accent, alignItems: 'center', paddingVertical: 11, opacity: payoutBusy || balance.available < MIN_PAYOUT ? 0.45 : 1 }]}
            >
              <Text style={[styles.actionButtonText, { color: palette.textOnAccent }]}>
                {payoutBusy ? 'Requesting…' : 'Request payout'}
              </Text>
            </Pressable>
            {payouts.length > 0 ? (
              <View style={{ marginTop: spacing.md, gap: 6 }}>
                <Text style={[styles.cardDetail, { color: palette.textMuted }]}>Recent payouts</Text>
                {payouts.slice(0, 4).map((p) => (
                  <View key={p.id} style={styles.dealRow}>
                    <Text style={[styles.cardDetail, { color: palette.text }]}>
                      {inr(Math.abs(p.amountInr))}{p.method ? ` · ${p.method.toUpperCase()}` : ''}
                    </Text>
                    <Text style={[styles.cardDetail, { color: palette.textMuted }]}>{p.state}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal visible={activePlatform !== null} animationType="slide" transparent onRequestClose={() => setActivePlatform(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.dealRow}>
              <Text style={[styles.sectionTitle, { color: palette.text, textTransform: 'capitalize' }]}>
                {activePlatform}
              </Text>
              <Pressable onPress={() => setActivePlatform(null)}>
                <Ionicons name="close" size={22} color={palette.textSecondary} />
              </Pressable>
            </View>
            {activeAccount ? (
              <>
                <Text style={[styles.cardDetail, { color: palette.textSecondary }]}>
                  Connected as @{String(activeAccount.handle)} · {Number(activeAccount.followers || 0).toLocaleString('en-IN')} followers
                </Text>
                <Pressable
                  onPress={() => activePlatform && void disconnectSocial(activePlatform)}
                  disabled={socialBusy}
                  style={[styles.actionButton, styles.actionGhost, { borderColor: palette.danger, alignItems: 'center', paddingVertical: 10 }]}
                >
                  <Text style={[styles.actionButtonText, { color: palette.danger }]}>Disconnect</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  onPress={() => activePlatform && void startSocialOAuth(activePlatform)}
                  disabled={socialBusy}
                  style={[styles.actionButton, { backgroundColor: palette.accent, alignItems: 'center', paddingVertical: 11 }]}
                >
                  <Text style={[styles.actionButtonText, { color: palette.textOnAccent }]}>
                    {socialBusy ? 'Opening…' : `Connect ${activePlatform} with OAuth`}
                  </Text>
                </Pressable>
                <Text style={[styles.cardDetail, { color: palette.textMuted }]}>Or link your handle manually:</Text>
                <TextInput
                  value={handleInput}
                  onChangeText={setHandleInput}
                  autoCapitalize="none"
                  placeholder="@handle"
                  placeholderTextColor={palette.textMuted}
                  style={[styles.modalInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
                />
                <Pressable
                  onPress={() => void linkManualHandle()}
                  disabled={socialBusy || !handleInput.trim()}
                  style={[styles.actionButton, styles.actionGhost, { borderColor: palette.border, alignItems: 'center', paddingVertical: 10, opacity: socialBusy || !handleInput.trim() ? 0.5 : 1 }]}
                >
                  <Text style={[styles.actionButtonText, { color: palette.text }]}>Link handle</Text>
                </Pressable>
              </>
            )}
            {socialNotice ? <Text style={[styles.cardDetail, { color: palette.accent }]}>{socialNotice}</Text> : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 2.2 },
  title: { fontSize: 30, fontWeight: '700', marginTop: 6 },
  subtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
  balanceCard: { borderRadius: radius.card, padding: spacing.lg, marginTop: spacing.lg },
  balanceHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  balanceLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  balanceValue: { color: '#ffffff', fontSize: 40, fontWeight: '800', marginTop: 6 },
  withdrawPill: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 8 },
  withdrawPillText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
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
  cardTitle: { fontSize: 15, fontWeight: '700' },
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
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  modalSheet: { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.sm },
  modalInput: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 10, fontSize: 14 },
});
