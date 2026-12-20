// NATS event bus client for ScriptFlow.
// Connects to the local NATS server on Zo (127.0.0.1:4222, service "nats").
// Lazy-connects, auto-reconnects, and exposes just enough for job publishing +
// progress/result fan-in.
import { connect, type NatsConnection, type Subscription } from "nats";

let nc: NatsConnection | null = null;
let connectPromise: Promise<NatsConnection> | null = null;

const NATS_URL = process.env.NATS_URL || "127.0.0.1:4222";

async function ensureConnection(): Promise<NatsConnection> {
  if (nc?.isConnected) return nc;
  if (!connectPromise) {
    connectPromise = connect({
      servers: [NATS_URL],
      name: "scriptflow-api",
      maxReconnectAttempts: 5,
      reconnectTimeWait: 2000,
    })
      .then((client) => {
        nc = client;
        return client;
      })
      .finally(() => {
        connectPromise = null;
      });
  }
  return connectPromise;
}

/** Publish a job request to the NATS worker (core pub/sub, durable via JetStream on the worker side). */
export async function publishJob(subject: string, payload: Record<string, unknown>): Promise<void> {
  const client = await ensureConnection();
  await client.publish(subject, Buffer.from(JSON.stringify(payload)));
}

/** Fast non-throwing reachability check (short timeout so we can fall back to sync mode). */
export async function busAvailable(): Promise<boolean> {
  try {
    const client = await ensureConnection();
    return client.isConnected;
  } catch {
    return false;
  }
}

/** Subscribe to a job's progress/result subjects. Returns an unsubscribe fn. */
export function subscribeJob(
  jobId: string,
  onMsg: (msg: { subject: string; data: any }) => void
): () => void {
  let sub: Subscription | null = null;
  let closed = false;
  (async () => {
    try {
      const client = await ensureConnection();
      if (closed) return;
      sub = client.subscribe(`scriptflow.job.${jobId}.>`, {
        callback: (m) => {
          try {
            onMsg({ subject: m.subject, data: JSON.parse(m.string()) });
          } catch {
            /* ignore malformed */
          }
        },
      });
    } catch {
      /* bus down - job stays queued state; sync fallback already handled */
    }
  })();
  return () => {
    closed = true;
    sub?.unsubscribe();
  };
}
