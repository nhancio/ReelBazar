import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { conductorApi } from '@reelbazaar/api';
import { useTheme } from '@/context/ThemeContext';
import { formatActionSummary } from '@/lib/conductorFormat';
import { radius, spacing } from '@/theme';
import type { ConductorAction } from '@reelbazaar/config';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function ConductorScreen() {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [threadId, setThreadId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [actions, setActions] = useState<ConductorAction[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { threads } = await conductorApi.threads();
        const latest = threads[0];
        if (!latest || cancelled) return;
        const { messages: saved } = await conductorApi.messages(latest.id);
        if (cancelled) return;
        setThreadId(latest.id);
        setMessages(
          saved.map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          })),
        );
      } catch {
        // Start with an empty chat if thread history is unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const startNewChat = useCallback(() => {
    setThreadId(undefined);
    setMessages([]);
    setActions([]);
    setError(null);
  }, []);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setError(null);
    setMessages((m) => [...m, { role: 'user', content: text }]);
    try {
      const res = await conductorApi.chat(text, threadId);
      setThreadId(res.threadId);
      setMessages((m) => [...m, { role: 'assistant', content: res.reply }]);
      if (res.proposedActions.length) setActions((a) => [...res.proposedActions, ...a]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Conductor failed');
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }, [input, busy, threadId]);

  const resolve = useCallback(async (action: ConductorAction, approve: boolean) => {
    setActions((a) => a.filter((x) => x.id !== action.id));
    try {
      if (approve) await conductorApi.approve(action.id);
      else await conductorApi.reject(action.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }, []);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
    >
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.lg }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: palette.text }]}>Conductor</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Same agent, same memory, on web, WhatsApp and LinkedIn.
          </Text>
        </View>
        {messages.length > 0 ? (
          <Pressable
            onPress={startNewChat}
            style={[styles.newButton, { borderColor: palette.border }]}
          >
            <Text style={[styles.newButtonText, { color: palette.textSecondary }]}>New</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      >
        {messages.length === 0 ? (
          <Text style={[styles.empty, { color: palette.textMuted }]}>
            Ask about deals, payouts, campaigns or compliance. I can draft outreach and propose actions that wait for
            your approval.
          </Text>
        ) : null}

        {messages.map((m, i) => (
          <View
            key={i}
            style={[
              styles.bubble,
              m.role === 'user'
                ? { alignSelf: 'flex-end', backgroundColor: palette.accent }
                : { alignSelf: 'flex-start', backgroundColor: palette.card, borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth },
            ]}
          >
            <Text style={{ color: m.role === 'user' ? palette.textOnAccent : palette.text, fontSize: 14, lineHeight: 20 }}>
              {m.content}
            </Text>
          </View>
        ))}

        {busy ? (
          <View style={styles.thinking}>
            <ActivityIndicator size="small" color={palette.accent} />
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>Conductor is thinking…</Text>
          </View>
        ) : null}

        {actions.map((action) => {
          const view = formatActionSummary(action);
          return (
            <View key={action.id} style={[styles.actionCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={[styles.actionKind, { color: palette.textMuted }]}>
                NEEDS APPROVAL · {view.title.toUpperCase()}
              </Text>
              <Text style={[styles.actionPayload, { color: palette.textSecondary }]} numberOfLines={3}>
                {view.detail}
              </Text>
              <View style={styles.actionRow}>
                <Pressable onPress={() => void resolve(action, true)} style={[styles.actionButton, { backgroundColor: palette.accent }]}>
                  <Text style={[styles.actionText, { color: palette.textOnAccent }]}>{view.approveLabel}</Text>
                </Pressable>
                <Pressable
                  onPress={() => void resolve(action, false)}
                  style={[styles.actionButton, { borderWidth: StyleSheet.hairlineWidth, borderColor: palette.border }]}
                >
                  <Text style={[styles.actionText, { color: palette.textSecondary }]}>Dismiss</Text>
                </Pressable>
              </View>
            </View>
          );
        })}

        {error ? <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text> : null}
      </ScrollView>

      <View
        style={[
          styles.composer,
          { borderTopColor: palette.border, backgroundColor: palette.chrome, paddingBottom: Math.max(insets.bottom, spacing.md) },
        ]}
      >
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask Conductor…"
          placeholderTextColor={palette.textMuted}
          multiline
          style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.inputBg }]}
        />
        <Pressable
          onPress={() => void send()}
          disabled={busy || !input.trim()}
          accessibilityLabel="Send message"
          style={[styles.sendButton, { backgroundColor: palette.accent, opacity: busy || !input.trim() ? 0.4 : 1 }]}
        >
          <Ionicons name="arrow-up" size={18} color={palette.textOnAccent} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  newButton: { borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingVertical: 6, marginTop: 6 },
  newButtonText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 30, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 4, lineHeight: 19 },
  empty: { fontSize: 14, lineHeight: 21 },
  bubble: { maxWidth: '86%', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10 },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actionCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md },
  actionKind: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  actionPayload: { fontSize: 12, marginTop: 6, lineHeight: 17 },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  actionButton: { borderRadius: 999, paddingHorizontal: spacing.lg, paddingVertical: 8 },
  actionText: { fontSize: 12, fontWeight: '700' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
  },
  sendButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
