// @last-edited: 2026-11-28 UTC+7.
// @title: fallback runner - retry a stopped lane session on the next model in the roster.
// @state: primary model runs first; any non-zero exit, rejection or timeout moves to the next model; total failure is reported as failure.
// @dependencies: strict.

// The owner's rule: use the personal free route first, and the three NVIDIA keys when a session stops for quota, timeout or error.
// A stuck session must not leave its ticket open forever; the next model gets one attempt.

export interface AttemptPlan {
  cli: string;
  models: string[];
  argsForModel: (model: string) => string[];
  timeoutMs?: number;
}

export interface AttemptResult {
  model: string;
  exitCode: number;
  attempts: number;
  timedOut: boolean;
}

export type SpawnFn = (cli: string, args: string[]) => Promise<number>;

interface SingleAttempt {
  code: number;
  timedOut: boolean;
}

const TIMEOUT_CODE = 124;

const attempt = (spawn: SpawnFn, cli: string, args: string[], timeoutMs?: number): Promise<SingleAttempt> =>
  new Promise((resolve, reject) => {
    let settled = false;
    const timer = timeoutMs ? setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ code: TIMEOUT_CODE, timedOut: true });
    }, timeoutMs) : null;
    Promise.resolve().then(() => spawn(cli, args)).then(
      (code) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve({ code, timedOut: false });
      },
      (error) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        reject(error);
      }
    );
  });

export async function runWithFallback(plan: AttemptPlan, spawn: SpawnFn): Promise<AttemptResult> {
  let last: AttemptResult = { model: plan.models[0] ?? '', exitCode: TIMEOUT_CODE, attempts: 0, timedOut: true };
  for (const model of plan.models) {
    const outcome = await attempt(spawn, plan.cli, plan.argsForModel(model), plan.timeoutMs);
    last = { model, exitCode: outcome.code, attempts: last.attempts + 1, timedOut: outcome.timedOut };
    if (outcome.code === 0) return last;
  }
  return last;
}
