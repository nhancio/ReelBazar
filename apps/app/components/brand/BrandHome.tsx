import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { brandsApi, campaignsApi, dealsApi } from '@reelbazaar/api';
import { useTheme } from '@/context/ThemeContext';
import { radius, spacing } from '@/theme';
import type { Brand, Campaign, Deal, SocialPlatform } from '@reelbazaar/config';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const PLATFORMS: SocialPlatform[] = ['instagram', 'x', 'linkedin'];

export function BrandHome() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();

  const [brand, setBrand] = useState<Brand | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [brandName, setBrandName] = useState('');
  const [form, setForm] = useState<{
    title: string;
    brief: string;
    budgetInr: string;
    type: 'activation' | 'product_launch';
    niches: string;
    platforms: SocialPlatform[];
  }>({ title: '', brief: '', budgetInr: '25000', type: 'activation', niches: '', platforms: ['instagram'] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [b, c, d] = await Promise.allSettled([brandsApi.me(), campaignsApi.list(), dealsApi.list()]);
    if (b.status === 'fulfilled') setBrand(b.value.brand);
    if (c.status === 'fulfilled') setCampaigns(c.value.campaigns);
    if (d.status === 'fulfilled') setDeals(d.value.deals);
    setError(null);
  }, []);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const createBrand = useCallback(async () => {
    if (!brandName.trim()) return;
    setBusy(true);
    try {
      await brandsApi.create({ name: brandName.trim() });
      setBrandName('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create brand');
    } finally {
      setBusy(false);
    }
  }, [brandName, load]);

  const togglePlatform = useCallback((p: SocialPlatform) => {
    setForm((f) => {
      const next = f.platforms.includes(p) ? f.platforms.filter((x) => x !== p) : [...f.platforms, p];
      return { ...f, platforms: next.length ? next : [p] };
    });
  }, []);

  const createCampaign = useCallback(async () => {
    if (!form.title.trim() || !form.brief.trim()) return;
    setBusy(true);
    try {
      const niches = form.niches
        .split(',')
        .map((n) => n.trim().toLowerCase())
        .filter(Boolean);
      await campaignsApi.create({
        title: form.title.trim(),
        brief: form.brief.trim(),
        budgetInr: Number(form.budgetInr) || 0,
        type: form.type,
        status: 'live',
        platforms: form.platforms,
        niches,
      });
      setForm({ title: '', brief: '', budgetInr: '25000', type: 'activation', niches: '', platforms: ['instagram'] });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create campaign');
    } finally {
      setBusy(false);
    }
  }, [form, load]);

  const advance = useCallback(
    async (deal: Deal, stage: string) => {
      try {
        await dealsApi.update(deal.id, { stage });
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not update deal');
      }
    },
    [load],
  );

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }

  const review = deals.filter((d) => d.stage === 'submitted');
  const live = campaigns.filter((c) => c.status === 'live');
  const totalBudget = campaigns.reduce((sum, c) => sum + (c.budgetInr || 0), 0);

  return (
    <ScrollView
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingBottom: 120, paddingHorizontal: spacing.lg }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.accent} />}
    >
      <Text style={[styles.eyebrow, { color: palette.textMuted }]}>BRAND LAUNCH ROOM</Text>
      <Text style={[styles.title, { color: palette.text }]}>{brand?.name || 'Your brand'}</Text>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
        Launch activations, brief creators, approve and pay.
      </Text>

      {!brand ? (
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Create your brand profile</Text>
          <View style={styles.inlineRow}>
            <TextInput
              value={brandName}
              onChangeText={setBrandName}
              placeholder="Brand name"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
            />
            <Pressable
              onPress={() => void createBrand()}
              disabled={busy || !brandName.trim()}
              style={[styles.button, { backgroundColor: palette.accent, opacity: busy || !brandName.trim() ? 0.5 : 1 }]}
            >
              <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Create</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <LinearGradient colors={[...palette.accentGradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroLabel}>Campaign budget</Text>
        <Text style={styles.heroValue}>{inr(totalBudget)}</Text>
        <View style={styles.heroRow}>
          <View style={styles.heroItem}>
            <Text style={styles.heroItemLabel}>Live</Text>
            <Text style={styles.heroItemValue}>{live.length}</Text>
          </View>
          <View style={styles.heroItem}>
            <Text style={styles.heroItemLabel}>Deals</Text>
            <Text style={styles.heroItemValue}>{deals.length}</Text>
          </View>
          <View style={styles.heroItem}>
            <Text style={styles.heroItemLabel}>To review</Text>
            <Text style={styles.heroItemValue}>{review.length}</Text>
          </View>
        </View>
      </LinearGradient>

      {error ? <Text style={[styles.error, { color: palette.danger }]}>{error}</Text> : null}

      {review.length ? (
        <>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Awaiting review</Text>
          {review.map((deal) => (
            <View key={deal.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>Deliverable submitted · {inr(deal.amountInr)}</Text>
              <Text style={[styles.cardDetail, { color: palette.textSecondary }]} numberOfLines={2}>
                {deal.deliverableUrl ?? 'Open the deal to review the deliverable.'}
              </Text>
              <View style={styles.actionRow}>
                <Pressable onPress={() => void advance(deal, 'approved')} style={[styles.button, { backgroundColor: palette.accent }]}>
                  <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>Approve</Text>
                </Pressable>
                <Pressable
                  onPress={() => void advance(deal, 'in_progress')}
                  style={[styles.button, styles.ghost, { borderColor: palette.border }]}
                >
                  <Text style={[styles.buttonText, { color: palette.textSecondary }]}>Changes</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <Text style={[styles.sectionTitle, { color: palette.text }]}>New campaign</Text>
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <TextInput
          value={form.title}
          onChangeText={(v) => setForm((f) => ({ ...f, title: v }))}
          placeholder="Campaign title"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
        />
        <TextInput
          value={form.brief}
          onChangeText={(v) => setForm((f) => ({ ...f, brief: v }))}
          placeholder="Brief: what should creators make?"
          placeholderTextColor={palette.textMuted}
          multiline
          style={[styles.input, styles.multiline, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
        />
        <TextInput
          value={form.niches}
          onChangeText={(v) => setForm((f) => ({ ...f, niches: v }))}
          placeholder="Niches (e.g. fashion, beauty)"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
        />
        <View style={styles.inlineRow}>
          {PLATFORMS.map((p) => {
            const active = form.platforms.includes(p);
            return (
              <Pressable
                key={p}
                onPress={() => togglePlatform(p)}
                style={[
                  styles.chip,
                  {
                    borderColor: active ? palette.accent : palette.border,
                    backgroundColor: active ? palette.accentSoft : 'transparent',
                  },
                ]}
              >
                <Text style={{ color: active ? palette.accent : palette.textMuted, fontSize: 11, fontWeight: '700', textTransform: 'capitalize' }}>
                  {p}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.inlineRow}>
          <TextInput
            value={form.budgetInr}
            onChangeText={(v) => setForm((f) => ({ ...f, budgetInr: v.replace(/[^0-9]/g, '') }))}
            keyboardType="number-pad"
            placeholder="Budget"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, styles.budgetInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
          />
          {(['activation', 'product_launch'] as const).map((type) => (
            <Pressable
              key={type}
              onPress={() => setForm((f) => ({ ...f, type }))}
              style={[
                styles.chip,
                {
                  borderColor: form.type === type ? palette.accent : palette.border,
                  backgroundColor: form.type === type ? palette.accentSoft : 'transparent',
                },
              ]}
            >
              <Text style={{ color: form.type === type ? palette.accent : palette.textMuted, fontSize: 11, fontWeight: '700' }}>
                {type === 'activation' ? 'Activation' : 'Launch'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          onPress={() => void createCampaign()}
          disabled={busy || !form.title.trim() || !form.brief.trim()}
          style={[
            styles.button,
            styles.launchButton,
            { backgroundColor: palette.accent, opacity: busy || !form.title.trim() || !form.brief.trim() ? 0.5 : 1 },
          ]}
        >
          <Text style={[styles.buttonText, { color: palette.textOnAccent }]}>{busy ? 'Launching…' : 'Launch campaign'}</Text>
        </Pressable>
      </View>

      <Text style={[styles.sectionTitle, { color: palette.text }]}>Campaigns</Text>
      {campaigns.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textMuted }]}>Nothing launched yet.</Text>
      ) : (
        campaigns.map((c) => (
          <View key={c.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.between}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{c.title}</Text>
              <Text style={[styles.status, { color: c.status === 'live' ? palette.success : palette.textMuted }]}>
                {c.status.toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.cardDetail, { color: palette.textSecondary }]} numberOfLines={2}>
              {c.brief}
            </Text>
            <Text style={[styles.cardMeta, { color: palette.textMuted }]}>
              {inr(c.budgetInr)} · {c.type.replace('_', ' ')}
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
  hero: { borderRadius: radius.card, padding: spacing.lg, marginTop: spacing.lg },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  heroValue: { color: '#ffffff', fontSize: 40, fontWeight: '800', marginTop: 6 },
  heroRow: { flexDirection: 'row', marginTop: spacing.lg, gap: spacing.lg },
  heroItem: { flex: 1 },
  heroItemLabel: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '600' },
  heroItemValue: { color: '#ffffff', fontSize: 16, fontWeight: '700', marginTop: 2 },
  error: { marginTop: spacing.md, fontSize: 13 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: spacing.xl, marginBottom: spacing.sm },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, gap: spacing.sm },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  cardDetail: { fontSize: 13, lineHeight: 18 },
  cardMeta: { fontSize: 12, fontWeight: '600' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  status: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  empty: { fontSize: 14, lineHeight: 20 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 9, fontSize: 13 },
  multiline: { minHeight: 64, textAlignVertical: 'top', borderRadius: radius.md },
  budgetInput: { flex: 1 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chip: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingVertical: 7 },
  button: { borderRadius: 999, paddingHorizontal: spacing.lg, paddingVertical: 9, alignItems: 'center' },
  buttonText: { fontSize: 13, fontWeight: '700' },
  ghost: { backgroundColor: 'transparent', borderWidth: StyleSheet.hairlineWidth },
  launchButton: { marginTop: spacing.xs },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
});
