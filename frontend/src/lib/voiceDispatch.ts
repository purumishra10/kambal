import { formatCategoryQty, type Bundle, type BundleMatch, type Location, type Notification } from '@blanket-run/shared';

export type VoiceIntent =
  | 'NEXT_STOP'
  | 'STATUS'
  | 'CLAIM'
  | 'PICKUP'
  | 'DELIVER'
  | 'REROUTE'
  | 'PLAY_SIM'
  | 'PAUSE_SIM'
  | 'READ_ALERTS'
  | 'HELP'
  | 'STOP_LISTENING';

export interface ParsedVoiceCommand {
  intent: VoiceIntent | null;
  normalized: string;
}

export interface VoiceTripContext {
  bundle?: Bundle;
  hub?: Pick<Location, 'name' | 'area' | 'openHours'>;
  target?: Pick<Location, 'name' | 'area' | 'openHours'>;
  topMatch?: BundleMatch & { holdStale?: boolean; staleReason?: string };
  etaSeconds?: number;
  progressPct?: number;
  unreadNotifications?: Notification[];
}

const INTENT_PATTERNS: Array<{ intent: VoiceIntent; patterns: RegExp[] }> = [
  {
    intent: 'STOP_LISTENING',
    patterns: [
      /\b(stop listening|mic off|mute mic|turn off voice|disable voice|voice off)\b/,
    ],
  },
  {
    intent: 'HELP',
    patterns: [
      /\b(help|what can i say|voice commands|list commands|commands)\b/,
    ],
  },
  {
    intent: 'PICKUP',
    patterns: [
      /\b(mark (as )?picked up|marked picked up|mark has picked up|picked up|confirm pickup|record pickup|pickup complete)\b/,
    ],
  },
  {
    intent: 'DELIVER',
    patterns: [
      /\b(mark (as )?delivered|marked delivered|confirm delivery|record delivery|delivery complete|hand ?off complete|delivered)\b/,
    ],
  },
  {
    intent: 'REROUTE',
    patterns: [
      /\b(reroute|re route|we route|choose (a )?(new )?shelter|assign (best |nearest )?(match|shelter)|nearest match|best match|new destination|switch shelter)\b/,
    ],
  },
  {
    intent: 'CLAIM',
    patterns: [
      /\b(claim( this)?( bundle)?|take bundle|accept pickup)\b/,
    ],
  },
  {
    intent: 'NEXT_STOP',
    patterns: [
      /\b(next stop|next top|where next|where am i going|destination|where to|which shelter|which hub)\b/,
    ],
  },
  {
    intent: 'READ_ALERTS',
    patterns: [
      /\b(read alerts|unread alerts|notifications|any alerts|what happened|dispatch alerts)\b/,
    ],
  },
  {
    intent: 'PAUSE_SIM',
    patterns: [
      /\b(pause|stop van|hold van|freeze route)\b/,
    ],
  },
  {
    intent: 'PLAY_SIM',
    patterns: [
      /\b(play( route)?|start van|resume( route)?|move van)\b/,
    ],
  },
  {
    intent: 'STATUS',
    patterns: [
      /\b(status|trip status|current trip|how far|eta|progress|summary|update me)\b/,
    ],
  },
];

export function normalizeTranscript(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[-_/]+/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\b(hey|hi|okay|ok|kambal|please|now)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseVoiceCommand(raw: string): ParsedVoiceCommand {
  const normalized = normalizeTranscript(raw);
  if (!normalized) {
    return { intent: null, normalized };
  }

  for (const entry of INTENT_PATTERNS) {
    if (entry.patterns.some((re) => re.test(normalized))) {
      return { intent: entry.intent, normalized };
    }
  }

  return { intent: null, normalized };
}

export function buildRerouteAlertSpeech(
  bundle: Bundle,
  reason?: string,
  topMatch?: BundleMatch & { holdStale?: boolean; staleReason?: string },
): string {
  const item = formatCategoryQty(bundle.category, bundle.qty);
  const cause = reason?.trim() ? reason.trim().replace(/\.$/, '') : 'The destination shelter updated its need';
  if (!topMatch) {
    return `Reroute required for ${item}. ${cause}. Open destination selector to check available shelters.`;
  }
  if (topMatch.holdStale) {
    return `Reroute required for ${item}. ${cause}. Nearest candidate is ${topMatch.shelterName}, ${topMatch.distanceKm.toFixed(1)} kilometers away, currently flagged hold on stale data. Review before assigning.`;
  }
  return `Reroute required for ${item}. ${cause}. Nearest match is ${topMatch.shelterName}, ${topMatch.distanceKm.toFixed(1)} kilometers away. Say reroute to assign.`;
}

export function buildNextStopSpeech(ctx: VoiceTripContext): string {
  const { bundle, hub, target, topMatch } = ctx;
  if (!bundle) {
    return 'No active trip selected. Open the Pickup Board to claim a bundle.';
  }
  const item = formatCategoryQty(bundle.category, bundle.qty);
  if (bundle.status === 'AVAILABLE') {
    const hubPart = hub ? `${hub.name} in ${hub.area}` : bundle.collectionPointId;
    const matchPart = topMatch
      ? ` Suggested shelter is ${topMatch.shelterName}, ${topMatch.distanceKm.toFixed(1)} kilometers away.`
      : '';
    return `Previewing ${item} at ${hubPart}.${matchPart} Say claim bundle to take this run.`;
  }
  if (bundle.rerouteNeeded) {
    return buildRerouteAlertSpeech(bundle, bundle.rerouteReason, topMatch);
  }
  if (!bundle.requestId || !target) {
    if (topMatch) {
      return `Destination not chosen yet for ${item}. Top match is ${topMatch.shelterName} (${topMatch.distanceKm.toFixed(1)} kilometers). Say choose shelter to assign.`;
    }
    return `Destination not chosen yet for ${item}. Choose a shelter destination before pickup.`;
  }
  if (bundle.status === 'CLAIMED') {
    const hubName = hub ? `${hub.name} (${hub.area})` : bundle.collectionPointId;
    return `Next stop is pickup hub ${hubName} for ${item}, then deliver to ${target.name}. Say mark picked up once loaded.`;
  }
  if (bundle.status === 'IN_TRANSIT') {
    return `Next stop is ${target.name} in ${target.area} with ${item}. Say mark delivered after handoff.`;
  }
  return `Trip complete for ${item}. Delivered to ${target?.name ?? 'the shelter'}.`;
}

export function buildStatusSpeech(ctx: VoiceTripContext): string {
  const { bundle, hub, target, topMatch, etaSeconds, progressPct } = ctx;
  if (!bundle) {
    return 'You have no active bundle selected right now.';
  }
  const item = formatCategoryQty(bundle.category, bundle.qty);
  if (bundle.status === 'AVAILABLE') {
    return `${item} is available at ${hub?.name ?? bundle.collectionPointId}. Say claim bundle to start.`;
  }
  if (bundle.rerouteNeeded) {
    return buildRerouteAlertSpeech(bundle, bundle.rerouteReason, topMatch);
  }
  if (bundle.status === 'CLAIMED') {
    const dest = target ? `reserved for ${target.name}` : 'awaiting shelter selection';
    return `${item} is claimed at ${hub?.name ?? bundle.collectionPointId}, ${dest}.`;
  }
  if (bundle.status === 'IN_TRANSIT') {
    const progressPart =
      typeof progressPct === 'number' && target
        ? ` Route simulation is ${Math.round(progressPct)} percent complete` +
          (typeof etaSeconds === 'number' && etaSeconds > 0
            ? `, about ${Math.max(1, Math.round(etaSeconds))} seconds left in playback.`
            : '.')
        : '';
    return `${item} is in transit to ${target?.name ?? 'destination shelter'}.${progressPart}`;
  }
  if (bundle.status === 'DELIVERED') {
    const receipt =
      bundle.receivedQty !== undefined
        ? `Shelter confirmed ${bundle.receivedQty} received.`
        : 'Awaiting shelter receipt confirmation.';
    return `${item} has been delivered to ${target?.name ?? 'the shelter'}. ${receipt}`;
  }
  return `${item} status is ${bundle.status.toLowerCase()}.`;
}

export function buildHelpSpeech(): string {
  return 'Say next stop, status, claim bundle, choose shelter, reroute, mark picked up, mark delivered, read alerts, play, pause, or stop listening.';
}
