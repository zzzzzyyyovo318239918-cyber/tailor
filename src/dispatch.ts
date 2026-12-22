import { isThreadId, previewSchedule, type Effort, type ScheduleInput, type SchedulePreview } from './schedule.js';

type Rejected = { status: 'failed' };

// Normalized acknowledgements from an injected client. Only a definitive rejection
// is 'failed'. A transport exception may occur after the host accepted the request.
export interface DispatchClient {
  startThread(args: { cwd: string }): Promise<{ status: 'created'; threadId: string } | Rejected>;
  startTurn(args: {
    threadId: string;
    input: [{ type: 'text'; text: string }];
    effort: Effort;
  }): Promise<{ status: 'started'; turnId: string } | Rejected>;
  queue(args: { threadId: string; message: string }): Promise<{ status: 'queued' } | Rejected>;
}

interface Receipt {
  readonly operationId: string;
  readonly threadId?: string;
  readonly turnId?: string;
  readonly stage: 'thread' | 'turn' | 'queue';
  readonly status: 'queued' | 'started' | 'completed' | 'failed' | 'unknown';
}

async function attempt(client: DispatchClient, operationId: string, plan: SchedulePreview): Promise<Receipt> {
  const { target, message } = plan;
  let stage: Receipt['stage'] = target.kind === 'queue' ? 'queue' : 'thread';
  let threadId: string | undefined;
  try {
    if (target.kind === 'queue') {
      threadId = target.threadId;
      const ack = await client.queue({ threadId, message });
      const status = ack.status === 'queued' || ack.status === 'failed' ? ack.status : 'unknown';
      return { operationId, stage, threadId, status };
    }
    const thread = await client.startThread({ cwd: target.cwd });
    if (thread.status === 'failed') return { operationId, stage, status: 'failed' };
    if (thread.status !== 'created' || !isThreadId(thread.threadId)) {
      return { operationId, stage, status: 'unknown' };
    }
    threadId = thread.threadId;
    stage = 'turn';
    const turn = await client.startTurn({
      threadId, input: [{ type: 'text', text: message }], effort: plan.main.selected,
    });
    if (turn.status === 'failed') return { operationId, stage, threadId, status: 'failed' };
    if (turn.status === 'started' && typeof turn.turnId === 'string' && turn.turnId.trim()) {
      return { operationId, stage, threadId, turnId: turn.turnId, status: 'started' };
    }
  } catch {
    // Never fall back to another route or retry an ambiguous operation.
  }
  return { operationId, stage, threadId, status: 'unknown' };
}

interface Observation {
  operationId: string;
  threadId: string;
  turnId: string;
  status: 'started' | 'completed' | 'failed';
}

// One dispatcher per host session. The host must reuse the operation ID for
// duplicate clicks and correlate observations to this request, not just a thread.
export function createDispatcher(client: DispatchClient) {
  const operations = new Map<string, { key: string; result: Promise<Receipt> }>();

  function submit(operationId: string, input: ScheduleInput): Promise<Receipt> {
    if (!operationId.trim()) throw new Error('Missing operation ID.');
    const plan = previewSchedule(input);
    const key = JSON.stringify(plan);
    const existing = operations.get(operationId);
    if (existing) {
      if (existing.key !== key) throw new Error('Operation ID already used for a different plan.');
      return existing.result;
    }
    // Reserve the ID before any client code runs, including synchronous callbacks.
    const result = Promise.resolve()
      .then(() => attempt(client, operationId, plan))
      .then((receipt) => Object.freeze(receipt));
    operations.set(operationId, { key, result });
    return result;
  }

  function observe(event: Observation): Promise<Receipt> {
    const entry = operations.get(event.operationId);
    if (!entry) throw new Error('Unknown operation ID.');
    const { threadId, turnId, status } = event;
    entry.result = entry.result.then((previous) => {
      if (previous.status === 'completed' || previous.status === 'failed') return previous;
      if (!previous.threadId || previous.threadId !== threadId || typeof turnId !== 'string' || !turnId.trim()) {
        return previous;
      }
      if (previous.turnId && previous.turnId !== turnId) return previous;
      if (status !== 'started' && status !== 'completed' && status !== 'failed') return previous;
      return Object.freeze({ ...previous, turnId, status });
    });
    return entry.result;
  }

  return { submit, observe };
}
