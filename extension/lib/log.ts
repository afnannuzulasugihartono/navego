




import './agent-log.js';





export type AgentLogError = NavegoLogFault;

export type AgentLog = NavegoLog;



const runtime = globalThis.NavegoLog;
if (!runtime || typeof runtime.warn !== 'function') throw new Error('Agent log runtime is unavailable.');
export const log = runtime;
