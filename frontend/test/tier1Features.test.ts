import {
  assessFreshness,
  evaluateMatchFreshness,
  type Bundle,
  type Location,
  type ShelterRequest,
} from '@blanket-run/shared';
import { describe, expect, it } from 'vitest';
import {
  buildReverseCommands,
  parseAdbDevices,
  parsePhoneArgs,
} from '../../scripts/connect-phone.mjs';
import { assessNeedFreshness, detectDiscrepancies, rankNeeds } from '../src/lib/commandCenter';
import {
  buildNextStopSpeech,
  buildRerouteAlertSpeech,
  buildStatusSpeech,
  parseVoiceCommand,
} from '../src/lib/voiceDispatch';

describe('Tier 1 features — unit verification', () => {
  it('parses volunteer hands-free voice commands and generates hold-aware spoken cues', () => {
    expect(parseVoiceCommand('Hey Kambal, please tell me my next stop!').intent).toBe('NEXT_STOP');
    expect(parseVoiceCommand('where am I going').intent).toBe('NEXT_STOP');
    expect(parseVoiceCommand('trip status').intent).toBe('STATUS');
    expect(parseVoiceCommand('marked picked up').intent).toBe('PICKUP');
    expect(parseVoiceCommand('mark as delivered').intent).toBe('DELIVER');
    expect(parseVoiceCommand('reroute now').intent).toBe('REROUTE');
    expect(parseVoiceCommand('choose new shelter').intent).toBe('REROUTE');
    expect(parseVoiceCommand('claim bundle').intent).toBe('CLAIM');
    expect(parseVoiceCommand('read alerts').intent).toBe('READ_ALERTS');
    expect(parseVoiceCommand('stop listening').intent).toBe('STOP_LISTENING');
    expect(parseVoiceCommand('random unrelated sentence').intent).toBeNull();

    const bundle: Bundle = {
      bundleId: 'b-voice-1',
      city: 'Hyderabad',
      collectionPointId: 'cp-begumpet',
      category: 'BLANKET',
      qty: 10,
      status: 'IN_TRANSIT',
      claimedBy: 'priya',
      rerouteNeeded: true,
      rerouteReason: 'Sahara Night Home cancelled its request',
      createdBy: 'hyd-ananya',
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:30:00.000Z',
    };

    const speech = buildRerouteAlertSpeech(bundle, bundle.rerouteReason, {
      requestId: 'r-sneha',
      shelterId: 'sh-sneha',
      shelterName: 'Sneha Shelter',
      category: 'BLANKET',
      qtyOpen: 15,
      urgency: 'HIGH',
      effectiveUrgency: 'HIGH',
      distanceKm: 3.4,
      score: 85,
    });
    expect(speech).toContain('Reroute required for 10 blankets');
    expect(speech).toContain('Sneha Shelter');

    const heldSpeech = buildRerouteAlertSpeech(bundle, bundle.rerouteReason, {
      requestId: 'r-sneha',
      shelterId: 'sh-sneha',
      shelterName: 'Sneha Shelter',
      category: 'BLANKET',
      qtyOpen: 15,
      urgency: 'HIGH',
      effectiveUrgency: 'HIGH',
      distanceKm: 3.4,
      score: 85,
      holdStale: true,
    });
    expect(heldSpeech).toContain('hold on stale data');

    const transitBundle: Bundle = {
      ...bundle,
      rerouteNeeded: false,
      requestId: 'r-sneha',
      targetShelterId: 'sh-sneha',
    };
    expect(
      buildNextStopSpeech({
        bundle: transitBundle,
        target: { name: 'Sneha Shelter', area: 'Secunderabad', openHours: '24 Hours' },
      }),
    ).toContain('Next stop is Sneha Shelter');
    expect(
      buildStatusSpeech({
        bundle: transitBundle,
        target: { name: 'Sneha Shelter', area: 'Secunderabad', openHours: '24 Hours' },
        progressPct: 62,
        etaSeconds: 45,
      }),
    ).toContain('62 percent complete');
  });

  it('evaluates freshness badges and fail-closed hold-on-stale rules accurately', () => {
    const now = Date.parse('2026-12-20T15:00:00.000Z');
    const hr = (h: number) => new Date(now - h * 3_600_000).toISOString();

    expect(assessFreshness('STOCK', hr(2), now).status).toBe('FRESH');
    expect(assessFreshness('STOCK', hr(14), now).status).toBe('AGING');
    expect(assessFreshness('STOCK', hr(25), now)).toMatchObject({ status: 'STALE', hold: true });
    expect(assessFreshness('NEED', hr(37), now)).toMatchObject({ status: 'STALE', hold: true });
    expect(assessFreshness('FORECAST', hr(19), now)).toMatchObject({ status: 'STALE', hold: true });
    expect(assessFreshness('STOCK', hr(-3), now)).toMatchObject({ status: 'STALE', hold: true });

    const evalFresh = evaluateMatchFreshness(
      {
        requestUpdatedAt: hr(1),
        weatherFetchedAt: hr(1),
        stockReportedAt: hr(4),
        surgeEscalated: true,
      },
      now,
    );
    expect(evalFresh.holdStale).toBe(false);
    expect(evalFresh.holdReasons).toHaveLength(0);

    const evalStale = evaluateMatchFreshness(
      {
        requestUpdatedAt: hr(40),
        weatherFetchedAt: hr(20),
        stockReportedAt: hr(26),
        surgeEscalated: true,
      },
      now,
    );
    expect(evalStale.holdStale).toBe(true);
    expect(evalStale.holdReasons).toHaveLength(3);

    const shelter: Location = {
      locationId: 'sh-asha',
      type: 'SHELTER',
      name: 'Asha',
      area: 'Paharganj',
      lat: 28.64,
      lng: 77.21,
      contactName: 'Sunita',
      contactPhone: '123',
      openHours: '24h',
      stockReports: {
        BLANKET: { onHand: 4, issuedLast7Days: 20, reportedAt: hr(28) },
      },
    };
    const req: ShelterRequest = {
      requestId: 'r1',
      shelterId: 'sh-asha',
      category: 'BLANKET',
      qtyRequested: 20,
      qtyDelivered: 0,
      qtyReserved: 0,
      qtyOpen: 20,
      urgency: 'HIGH',
      status: 'OPEN',
      createdAt: hr(2),
      updatedAt: hr(2),
    };
    const [need] = rankNeeds([req], new Map());
    expect(assessNeedFreshness(need!, shelter, now).holdStale).toBe(true);
  });

  it('detects cross-source discrepancies across receipts, stock ledger, and open needs', () => {
    const now = Date.parse('2026-12-20T15:00:00.000Z');
    const hr = (h: number) => new Date(now - h * 3_600_000).toISOString();

    const asha: Location = {
      locationId: 'sh-asha',
      type: 'SHELTER',
      name: 'Asha Night Shelter',
      area: 'Paharganj',
      lat: 28.64,
      lng: 77.21,
      contactName: 'Sunita',
      contactPhone: '123',
      openHours: '24h',
      stockReports: {
        // 30 on hand, 7 issued/7d (>4 weeks cover), yet HIGH urgent need for 10 blankets -> URGENT_NEED_SURPLUS_STOCK
        BLANKET: { onHand: 30, issuedLast7Days: 7, reportedAt: hr(1) },
        // 2 on hand + 3 issued = 5 accounted, yet 12 jackets delivered 3h before count -> STOCK_LEDGER_DRIFT
        JACKET: { onHand: 2, issuedLast7Days: 3, reportedAt: hr(2) },
      },
    };

    const openRequests: ShelterRequest[] = [
      {
        requestId: 'req-b',
        shelterId: 'sh-asha',
        category: 'BLANKET',
        qtyRequested: 10,
        qtyDelivered: 0,
        qtyReserved: 0,
        qtyOpen: 10,
        urgency: 'HIGH',
        status: 'OPEN',
        createdAt: hr(3),
        updatedAt: hr(3),
      },
    ];

    const deliveredBundles: Bundle[] = [
      {
        bundleId: 'b-shortfall',
        collectionPointId: 'cp-karol-bagh',
        targetShelterId: 'sh-asha',
        category: 'SWEATER',
        qty: 12,
        receivedQty: 8,
        status: 'DELIVERED',
        rerouteNeeded: false,
        claimedBy: 'priya',
        claimedByName: 'Priya',
        deliveredAt: hr(1),
        createdBy: 'meera',
        createdAt: hr(4),
        updatedAt: hr(1),
      },
      {
        bundleId: 'b-jackets',
        collectionPointId: 'cp-karol-bagh',
        targetShelterId: 'sh-asha',
        category: 'JACKET',
        qty: 12,
        receivedQty: 12,
        status: 'DELIVERED',
        rerouteNeeded: false,
        deliveredAt: hr(5), // before JACKET stock report at hr(2)
        createdBy: 'meera',
        createdAt: hr(6),
        updatedAt: hr(5),
      },
      {
        bundleId: 'b-aging',
        collectionPointId: 'cp-karol-bagh',
        targetShelterId: 'sh-asha',
        category: 'SOCKS',
        qty: 20,
        status: 'DELIVERED',
        rerouteNeeded: false,
        deliveredAt: hr(3), // 3h unconfirmed -> UNVERIFIED_HANDOFF_AGING
        createdBy: 'meera',
        createdAt: hr(4),
        updatedAt: hr(3),
      },
    ];

    const alerts = detectDiscrepancies({
      locations: [asha],
      openRequests,
      deliveredBundles,
      nowMs: now,
    });

    const kinds = alerts.map((a) => a.kind);
    expect(kinds).toContain('RECEIPT_MISMATCH');
    expect(kinds).toContain('STOCK_LEDGER_DRIFT');
    expect(kinds).toContain('URGENT_NEED_SURPLUS_STOCK');
    expect(kinds).toContain('UNVERIFIED_HANDOFF_AGING');
  });

  it('parses adb devices and builds adb reverse tunnel commands cleanly', () => {
    const opts = parsePhoneArgs(['--open', '--serial', 'R58N123', '--web-port', '5173', '--api-port', '3001']);
    expect(opts).toMatchObject({
      mode: 'connect',
      openBrowser: true,
      serial: 'R58N123',
      webPort: 5173,
      apiPort: 3001,
    });

    const devices = parseAdbDevices(
      'List of devices attached\nR58N123          device product:a52 model:SM_A528B transport_id:2\n192.168.1.9:39111 unauthorized\n',
    );
    expect(devices).toEqual([
      { serial: 'R58N123', state: 'device', model: 'SM_A528B' },
      { serial: '192.168.1.9:39111', state: 'unauthorized' },
    ]);

    const cmds = buildReverseCommands(opts, 'R58N123');
    expect(cmds).toEqual([
      ['-s', 'R58N123', 'reverse', 'tcp:5173', 'tcp:5173'],
      ['-s', 'R58N123', 'reverse', 'tcp:3001', 'tcp:3001'],
      ['-s', 'R58N123', 'reverse', '--list'],
      ['-s', 'R58N123', 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'http://localhost:5173'],
    ]);
  });
});
