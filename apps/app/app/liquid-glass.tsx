import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';

const PILOT_URL =
  process.env.EXPO_PUBLIC_LIQUID_GLASS_URL ??
  'https://aura-liquid-glass.netlify.app/';

type HostMessage =
  | { type: 'liquid-glass:ready' }
  | { type: 'liquid-glass:range'; value: 'day' | 'week' | 'month' }
  | { type: 'liquid-glass:pressed'; action: string }
  | { type: 'liquid-glass:confirmed' }
  | { type: 'liquid-glass:dialog'; open: boolean };

/**
 * Shared Liquid Glass pilot host (WebView).
 * Native navigation, auth, data, and analytics stay in the Expo shell;
 * the web bundle only renders glass UI and posts typed events back.
 */
export default function LiquidGlassPilotScreen() {
  const [status, setStatus] = useState('Loading the glass surface…');

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as HostMessage;
      switch (message.type) {
        case 'liquid-glass:ready':
          setStatus('Glass surface ready. Native shell remains in control.');
          break;
        case 'liquid-glass:range':
          setStatus(`Selected ${message.value} range in the pilot.`);
          break;
        case 'liquid-glass:pressed':
          setStatus(`Pilot action received: ${message.action}.`);
          break;
        case 'liquid-glass:confirmed':
          setStatus('Pilot confirmation received from the glass surface.');
          break;
        case 'liquid-glass:dialog':
          setStatus(message.open ? 'Pilot review dialog opened.' : 'Pilot dialog closed.');
          break;
        default:
          setStatus('Pilot event received.');
      }
    } catch {
      setStatus('Pilot event received.');
    }
  }, []);

  const source = useMemo(() => ({ uri: PILOT_URL }), []);

  return (
    <View style={styles.container}>
      <WebView
        source={source}
        style={styles.webview}
        originWhitelist={['https://*', 'http://*']}
        onMessage={handleMessage}
        onLoadStart={() => setStatus('Loading the glass surface…')}
        onError={() => setStatus('The pilot surface could not load. Check EXPO_PUBLIC_LIQUID_GLASS_URL.')}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        webviewDebuggingEnabled={__DEV__}
      />
      <View style={styles.statusBar} pointerEvents="none">
        <ActivityIndicator color="#c4b5fd" size="small" />
        <Text style={styles.statusText}>{status}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0028',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0b0028',
  },
  statusBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    minHeight: 44,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(11, 0, 40, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    flex: 1,
    color: '#ede9fe',
    fontSize: 13,
    fontWeight: '600',
  },
});
