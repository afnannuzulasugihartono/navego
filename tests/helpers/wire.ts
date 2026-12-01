









export type McpFrame = {
  jsonrpc?: string;
  id?: unknown;
  result?: any;
  error?: { code?: number; message?: string } | undefined;
};

export function unwrap(frame: McpFrame | undefined | null): any {
  if (!frame || frame.error) {
    throw new Error(`the tool refused: ${JSON.stringify(frame?.error ?? frame)}`);
  }
  return frame.result;
}
