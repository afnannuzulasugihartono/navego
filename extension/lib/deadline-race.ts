













const DEFAULT_ERROR_MESSAGE = 'Deadline exceeded.';

export async function raceWithTimeout<T>(work: () => Promise<T>, timeoutMs: number, makeError?: () => Error): Promise<T> {
  const build: () => Error = makeError ?? (() => new Error(DEFAULT_ERROR_MESSAGE));
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(build()), Math.max(1, timeoutMs));
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}