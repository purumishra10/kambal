import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import {
  DELHI_CRISIS_TRACE,
  DemoTraceFileSchema,
  HYDERABAD_REROUTE_TRACE,
  createTraceExecutionState,
  executeTraceStep,
  type DemoTraceFile,
  type TraceStepResult,
  type TraceTransport,
} from '@blanket-run/shared';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { handler } from '../src/handlers/api.js';
import { loadDemoFixtures } from '../src/lib/demo-fixtures.js';
import { verifyInvariants } from '../src/lib/invariants.js';

export function createInProcessTraceTransport(): TraceTransport {
  return {
    async call<T = unknown>(opts: {
      actor: string;
      method: 'GET' | 'POST' | 'PATCH';
      path: string;
      query?: Record<string, string | undefined>;
      body?: unknown;
    }): Promise<T> {
      const cleanQuery: Record<string, string> = {};
      const qsParts: string[] = [];
      for (const [k, v] of Object.entries(opts.query ?? {})) {
        if (v !== undefined && v !== '') {
          cleanQuery[k] = v;
          qsParts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
        }
      }

      const event: APIGatewayProxyEventV2 = {
        version: '2.0',
        routeKey: '$default',
        rawPath: opts.path,
        rawQueryString: qsParts.join('&'),
        headers: {
          'content-type': 'application/json',
          'x-dev-user': opts.actor,
        },
        queryStringParameters: Object.keys(cleanQuery).length > 0 ? cleanQuery : undefined,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        isBase64Encoded: false,
        requestContext: {
          accountId: 'trace',
          apiId: 'trace',
          domainName: 'localhost',
          domainPrefix: 'localhost',
          http: {
            method: opts.method,
            path: opts.path,
            protocol: 'HTTP/1.1',
            sourceIp: '127.0.0.1',
            userAgent: 'kambal-trace-replay',
          },
          requestId: 'trace-req',
          routeKey: '$default',
          stage: '$default',
          time: new Date().toISOString(),
          timeEpoch: Date.now(),
        },
      };

      const res = await handler(event);
      const parsed = res.body ? (JSON.parse(res.body) as unknown) : null;
      if ((res.statusCode ?? 200) >= 400) {
        const msg =
          typeof parsed === 'object' &&
          parsed !== null &&
          'error' in parsed &&
          typeof (parsed as { error?: { message?: unknown } }).error?.message === 'string'
            ? (parsed as { error: { message: string } }).error.message
            : `HTTP ${res.statusCode}`;
        throw new Error(`Trace API ${opts.method} ${opts.path} (${opts.actor}) failed: ${msg}`);
      }
      return parsed as T;
    },
  };
}

export async function replayDemoTrace(
  trace: DemoTraceFile,
  opts?: {
    resetFirst?: boolean;
    honorDelays?: boolean;
    onStep?: (index: number, result: TraceStepResult) => void;
  },
): Promise<{
  traceId: string;
  stepsExecuted: number;
  results: TraceStepResult[];
  invariantsOk: boolean;
}> {
  const parsed = DemoTraceFileSchema.parse(trace);
  const shouldReset = opts?.resetFirst ?? parsed.resetBeforeReplay;

  if (shouldReset) {
    await loadDemoFixtures({ wipeFirst: true });
  }

  const state = createTraceExecutionState();
  const transport = createInProcessTraceTransport();
  const results: TraceStepResult[] = [];

  for (let i = 0; i < parsed.steps.length; i++) {
    const step = parsed.steps[i]!;
    if (opts?.honorDelays && step.delayMs > 0) {
      await new Promise((r) => setTimeout(r, step.delayMs));
    }
    const result = await executeTraceStep(step, state, transport);
    results.push(result);
    opts?.onStep?.(i, result);
  }

  const report = await verifyInvariants();
  if (!report.ok) {
    throw new Error(
      `Trace replay violated stock invariants (${report.violations.length} violations)`,
    );
  }

  return {
    traceId: parsed.id,
    stepsExecuted: results.length,
    results,
    invariantsOk: report.ok,
  };
}

function loadTraceFromCliArgs(argv: string[]): { trace: DemoTraceFile; honorDelays: boolean } {
  const honorDelays = argv.includes('--live');
  const fileIdx = argv.indexOf('--trace');
  if (fileIdx >= 0 && argv[fileIdx + 1]) {
    const arg = argv[fileIdx + 1]!;
    if (arg === 'hyderabad') {
      return { trace: HYDERABAD_REROUTE_TRACE, honorDelays };
    }
    if (arg === 'delhi') {
      return { trace: DELHI_CRISIS_TRACE, honorDelays };
    }
    const raw = readFileSync(resolve(process.cwd(), arg), 'utf8');
    return { trace: DemoTraceFileSchema.parse(JSON.parse(raw)), honorDelays };
  }
  if (argv.includes('--hyderabad')) {
    return { trace: HYDERABAD_REROUTE_TRACE, honorDelays };
  }
  return { trace: DELHI_CRISIS_TRACE, honorDelays };
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  resolve(fileURLToPath(import.meta.url)).toLowerCase() === resolve(process.argv[1]).toLowerCase();

if (isEntrypoint) {
  const { trace, honorDelays } = loadTraceFromCliArgs(process.argv.slice(2));
  console.log(`Replaying trace: ${trace.name} (${trace.steps.length} steps)`);
  replayDemoTrace(trace, {
    honorDelays,
    onStep: (idx, res) => {
      console.log(`  [${idx + 1}/${trace.steps.length}] (${res.step.actor}) ${res.step.label} -> ${res.detail}`);
    },
  })
    .then((summary) => {
      console.log(
        `Trace replay complete (${summary.stepsExecuted} steps, invariants clean: ${summary.invariantsOk}).`,
      );
    })
    .catch((err) => {
      console.error('Trace replay failed:', err);
      process.exitCode = 1;
    });
}
