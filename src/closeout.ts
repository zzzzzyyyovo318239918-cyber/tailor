import { previewReflection } from './reflection.js';
import { parseFacts, type WorkFact } from './reflection-input.js';

type Preview = ReturnType<typeof previewReflection>;

/**
 * Bind once to one synthetic, single-turn Codex exec --json stream.
 * With takeFacts, read a separate task-local model result at completion.
 * The original envelope-only fixture remains available without this callback.
 * Never attach to an existing session or replay a stored stream.
 */
export function createSyntheticCloseout(enabled = false, review = previewReflection, takeFacts?: () => string) {
  let state: 'waiting' | 'running' | 'closed' = enabled === true ? 'waiting' : 'closed';
  let envelope: string | undefined;

  function close() {
    state = 'closed';
    envelope = undefined;
    takeFacts = undefined;
  }

  function receive(event: unknown): Preview | undefined {
    if (state === 'closed' || !event || typeof event !== 'object') return;
    const { type, item } = event as { type?: unknown; item?: { type?: unknown; text?: unknown } };
    if (type === 'turn.failed' || type === 'error' || type === 'turn.cancelled') {
      close();
      return;
    }
    if (type === 'turn.started') {
      if (state === 'running') close(); // Ambiguous stream. Never mix facts from two turns.
      else state = 'running';
      return;
    }
    if (type === 'turn.completed') {
      const read = state === 'running' ? takeFacts : undefined;
      const buffered = envelope;
      close(); // Consume before calling out, including on re-entry or failure.
      try {
        const raw = read ? read() : buffered;
        if (typeof raw !== 'string' || !raw || Buffer.byteLength(raw) > 65536) return;
        return review(JSON.parse(raw));
      } catch {
        // Invalid model output must not fail the original task or echo its contents.
        return;
      }
    }
    if (!takeFacts && state === 'running' && type === 'item.completed' && item?.type === 'agent_message') {
      envelope = typeof item.text === 'string' && Buffer.byteLength(item.text) <= 65536
        ? item.text : undefined;
    }
  }

  return { receive, close };
}

/**
 * One instance per synthetic task. The host delivers the answer separately,
 * then supplies a numbered delta. Abort, disconnect and opt-out all call close.
 * A turn boundary is never authority to finish the task.
 */
export function createSyntheticTaskCloseout(enabled = false, review = previewReflection) {
  const events = new Map<number, WorkFact>();
  let closed = enabled !== true;
  let reading = false;
  let turns = 0;
  let bytes = 0;

  function close() {
    closed = true;
    events.clear();
  }

  function turnCompleted(turn: number, takeFacts: () => string) {
    if (closed) return;
    if (reading || !Number.isSafeInteger(turn) || turn < 1 || turn > turns + 1) return close();
    if (turn <= turns) return; // Duplicate notification, including a delayed one.
    reading = true;
    try {
      const raw = takeFacts();
      if (closed || typeof raw !== 'string' || (bytes += Buffer.byteLength(raw)) > 65536) return close();
      const input = JSON.parse(raw);
      for (const [index, fact] of parseFacts(input).entries()) {
        const prior = events.get(fact.event);
        if (!prior) {
          if (events.size >= 64) return close();
          events.set(fact.event, fact);
          continue;
        }
        // Later evidence may add exclusions. A reused ID cannot silently
        // replace the original observation, grant authority or erase a veto.
        for (const key of Object.keys(input.facts[index]) as (keyof WorkFact)[]) {
          if (key !== 'counter' && prior[key] !== fact[key]) return close();
        }
        prior.counter = [...new Set([...prior.counter, ...fact.counter])];
      }
      turns = turn;
    } catch {
      close(); // Never review a partial task or expose the bad payload.
    } finally {
      reading = false;
    }
  }

  function taskCompleted(totalTurns: number): Preview | undefined {
    if (closed || reading || !turns || turns !== totalTurns) {
      close();
      return;
    }
    const facts = [...events.values()];
    close();
    try {
      return review({ facts });
    } catch {
      return;
    }
  }

  return { turnCompleted, taskCompleted, close };
}

/**
 * Synthetic alternative: keep only delivery counts. The same model session
 * supplies one consolidated envelope after the host confirms task success.
 * The delivery path must never await the returned background promise.
 */
export function createDeferredTaskCloseout(enabled = false, review = previewReflection, timeoutMs = 30000) {
  let state: 'open' | 'pending' | 'closed' = enabled === true ? 'open' : 'closed';
  let delivered = 0;
  const controller = new AbortController();

  function close() {
    state = 'closed';
    controller.abort();
  }

  function answerDelivered(turn: number) {
    if (state !== 'open') return;
    if (!Number.isSafeInteger(turn) || turn < 1 || turn > delivered + 1) return close();
    delivered = Math.max(turn, delivered);
  }

  async function taskCompleted(total: number, extract: (signal: AbortSignal) => Promise<string>): Promise<Preview | undefined> {
    if (state !== 'open') return;
    if (!delivered || total !== delivered) {
      close();
      return;
    }
    state = 'pending';
    const { signal } = controller;
    const cancelled = new Promise<undefined>(resolve => {
      signal.addEventListener('abort', () => resolve(undefined), { once: true });
    });
    const timer = setTimeout(close, timeoutMs);
    try {
      // Allow immediate opt-out, even before the first model request starts.
      await Promise.resolve();
      if (signal.aborted) return;
      const raw = await Promise.race([extract(signal), cancelled]);
      if (signal.aborted || typeof raw !== 'string' || Buffer.byteLength(raw) > 65536) return;
      const facts = parseFacts(JSON.parse(raw));
      return review({ facts });
    } catch {
      return; // No fallback to the answer, retries or visible error messages.
    } finally {
      clearTimeout(timer);
      close();
    }
  }

  return { answerDelivered, taskCompleted, close };
}

/**
 * One synthetic foreground stream. Superseded background work is disposable:
 * never accumulate a backlog or retry it in the next task's model context.
 */
export function createForegroundStream(enabled = false, idleMs = 250, review = previewReflection) {
  let active: ReturnType<typeof createDeferredTaskCloseout> | undefined;
  let disabled = enabled !== true;

  function beginTask() {
    const previous = active;
    const task = createDeferredTaskCloseout(!disabled, review);
    active = task;
    previous?.close();
    return {
      answerDelivered: task.answerDelivered,
      close: task.close,
      taskCompleted(total: number, extract: (signal: AbortSignal) => Promise<string>) {
        return task.taskCompleted(total, async signal => {
          // A short idle window allows a burst of foreground requests to
          // cancel extraction before the model is occupied.
          if (idleMs > 0) {
            await new Promise<void>(resolve => {
              const timer = setTimeout(resolve, idleMs);
              signal.addEventListener('abort', () => {
                clearTimeout(timer);
                resolve();
              }, { once: true });
            });
          }
          if (signal.aborted || active !== task) return '';
          return extract(signal);
        });
      },
    };
  }

  function close() {
    disabled = true;
    active?.close();
    active = undefined;
  }

  return { beginTask, close };
}
