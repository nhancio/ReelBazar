import { instagramConnector } from './instagram';
import { xConnector } from './x';
import { linkedinConnector } from './linkedin';
import type { Connector } from './types';

export { simulateStats } from './types';
export type { Connector, SocialStats, Platform } from './types';

const registry: Connector[] = [instagramConnector, xConnector, linkedinConnector];

export function getConnector(platform: string): Connector {
  const found = registry.find((c) => c.platform === platform);
  if (!found) throw new Error(`Unsupported platform: ${platform}`);
  return found;
}
