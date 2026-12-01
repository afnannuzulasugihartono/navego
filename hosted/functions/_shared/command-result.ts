








interface UnknownError {
  code?: unknown;
  message?: unknown;
}

interface CommandEnvelope {
  ok?: unknown;
  error?: unknown;
  result?: unknown;
}

function parts(error: unknown): { code: string; message: string; details: object | null } {
  if (error && typeof error === 'object' && !Array.isArray(error)) {
    const e = error as UnknownError;
    const code = typeof e.code === 'string' && e.code ? e.code : 'COMMAND_FAILED';
    const message = typeof e.message === 'string' && e.message ? e.message : String(code);
    return { code, message, details: error as object };
  }
  return { code: 'COMMAND_FAILED', message: 'Workflow command failed.', details: null };
}

export function commandFailure(result: CommandEnvelope | null | undefined): ReturnType<typeof parts> | null {
  if (!result || result.ok !== true) {
    return parts(result?.error);
  }
  if (result.result && typeof result.result === 'object' && 'ok' in result.result && (result.result as { ok?: unknown }).ok === false) {
    return parts((result.result as Record<string, unknown>).error);
  }
  return null;
}
