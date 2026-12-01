








declare const Deno: { env: { get(name: string): string | undefined } };

export function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is required but not set in the deploy environment.`);
  return value;
}
