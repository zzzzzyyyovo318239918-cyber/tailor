import fs from 'node:fs';
import path from 'node:path';

const EFFORTS = ['low', 'medium', 'high', 'xhigh'] as const;
export type Effort = (typeof EFFORTS)[number];

export interface ScheduleInput {
  task: string;
  cwd: string;
  project?: string;
  thread?: string;
  effort?: string;
  child?: string;
  childEffort?: string;
}

interface Choice {
  recommended: Effort;
  selected: Effort;
  source: 'auto' | 'manual';
  reasons: string[];
}

export interface SchedulePreview {
  mode: 'preview';
  target: { kind: 'new'; cwd: string } | { kind: 'queue'; threadId: string };
  main: Choice;
  mainEffort: Effort | 'unchanged';
  child: Choice | null;
  message: string;
}

// Count independent kinds of work once. Repetition and prompt length alone never raise cost.
const signals: [RegExp, string][] = [
  [/跨(模块|服务|项目|仓库)|多(模块|服务|仓库)|\b(cross|multi)[ -]?(module|service|repo|project)s?\b/i, 'multiple components'],
  [/架构|重构|重新设计|\b(architecture|redesign|refactor)(s|ing)?\b/i, 'structural change'],
  [/并发|死锁|竞态|根因|性能瓶颈|\b(concurrency|deadlock|race condition|root cause|bottleneck)s?\b/i, 'complex diagnosis'],
  [/迁移|回滚|数据一致性|\b(migrat(e|ion)|rollback|data consistency)\b/i, 'migration or recovery'],
  [/生产环境|线上故障|安全审计|权限模型|\b(production|security audit|access control)\b/i, 'operational risk'],
];

function select(task: string, requested = 'auto'): Choice {
  if (typeof task !== 'string' || !task.trim() || task.includes('\0')) {
    throw new Error('Expected non-empty task text without NUL characters.');
  }
  const reasons = signals.filter(([pattern]) => pattern.test(task)).map(([, reason]) => reason);
  const simple = /错别字|拼写|翻译|改名|格式化|\b(typos?|spelling|translate|rename|format)\b/i.test(task);
  const additionalWork = /实现|开发|测试|修复功能|\b(implement|build|tests?|testing)\b/i.test(task);
  let recommended: Effort;
  if (reasons.length >= 2) recommended = 'xhigh';
  else if (reasons.length === 1) recommended = 'high';
  else if (simple && !additionalWork) {
    recommended = 'low';
    reasons.push('small text or naming edit');
  } else {
    recommended = 'medium';
    reasons.push('general task or insufficient detail');
  }
  const selected = requested === 'auto' ? recommended : EFFORTS.find((level) => level === requested);
  if (!selected) throw new Error('Expected effort auto, low, medium, high or xhigh.');
  return { recommended, selected, source: requested === 'auto' ? 'auto' : 'manual', reasons };
}

export function isThreadId(value: unknown): value is string {
  return typeof value === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)
    && value !== '00000000-0000-0000-0000-000000000000';
}

function resolveTarget(input: ScheduleInput): SchedulePreview['target'] {
  if (input.thread !== undefined) {
    if (input.project !== undefined) throw new Error('Choose either --project or --thread.');
    if (!isThreadId(input.thread)) throw new Error('Expected a thread UUID.');
    return { kind: 'queue', threadId: input.thread };
  }
  const project = input.project ?? '.';
  if (!project.trim() || project.includes('\0')) throw new Error('Expected a project directory.');
  const cwd = path.resolve(input.cwd, project);
  if (!fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('Project directory does not exist or is not a directory.');
  }
  return { kind: 'new', cwd };
}

export function previewSchedule(input: ScheduleInput): SchedulePreview {
  const target = resolveTarget(input);
  const main = select(input.task, input.effort);
  if (input.child === undefined && input.childEffort !== undefined) {
    throw new Error('--child-effort requires --child.');
  }
  const child = input.child === undefined ? null : select(input.child, input.childEffort);
  const message = child
    ? `${input.task}\n\nCoordinate one sub-agent (fork_turns=none, reasoning_effort=${child.selected}). ` +
      `Provide the necessary context, then review its result.\nSubtask: ${input.child}`
    : input.task;
  return { mode: 'preview', target, main, mainEffort: target.kind === 'new' ? main.selected : 'unchanged', child, message };
}

export function formatSchedule(plan: SchedulePreview): string {
  function describe(name: string, choice: Choice): string {
    return `${name}: ${choice.selected} (${choice.source}). Recommended ${choice.recommended} based on ${choice.reasons.join(', ')}.`;
  }
  const { target, main, child } = plan;
  return [
    'Preview only. Nothing sent.',
    target.kind === 'new' ? `New thread in ${target.cwd}` : `Text queue for ${target.threadId} (availability unverified)`,
    describe('Main preference', main),
    target.kind === 'new' ? `First turn effort: ${plan.mainEffort}` : 'Main effort unchanged. The queue only accepts text.',
    child ? describe('Requested sub-agent', child) : 'No sub-agent requested.',
    'Message:',
    plan.message,
    '',
  ].join('\n');
}
