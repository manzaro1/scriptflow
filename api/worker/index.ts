// NATS worker for ScriptFlow async jobs.
// Consumes scriptflow.storyboard.request from the NATS bus, runs the
// shared storyboard core, and publishes progress + result on
// scriptflow.job.{jobId}.progress / .result subjects.
//
// Run as its own Zo service (Bun):  cd /home/workspace/scriptflow/api && bun run worker/index.ts
import { connect, type NatsConnection, type Msg } from "nats";
import { runStoryboardCore, type StoryboardJobInput } from "../src/storyboard-core";

const NATS_URL = process.env.NATS_URL || "127.0.0.1:4222";
const JOB_SUBJECT = "scriptflow.storyboard.request";

// Ensure DB is initialized (shared module does this on import)
import "../src/db";

const nc: NatsConnection = await connect({ servers: [NATS_URL], name: "scriptflow-worker" });
console.log("[storyflow-worker] connected to NATS at", NATS_URL);

// Ensure the JetStream stream exists (idempotent).
// nats.dts's JetStreamManagement API: try addStream, tolerate "already in use".
const js = nc.jetstream;
const m = (js as any).streamsManager ? (js as any).streamsManager() : (js as any).jetstreamManager?.();
try {
  if (m?.createStream) {
    await m.createStream({ config: { name: "SF_JOBS", subjects: [JOB_SUBJECT], retention: "workq" as any } });
    console.log("[storyflow-worker] created JetStream stream SF_JOBS");
  }
} catch (e: any) {
  const msg = String(e?.message || e);
  if (msg.includes("stream name already in use") || msg.includes("already exists")) {
    console.log("[storyflow-worker] stream SF_JOBS already exists");
  } else {
    console.warn("[storyflow-worker] stream setup skipped:", msg);
  }
}

// Pull consumer on the JetStream stream; if JetStream is unavailable on this
// server config, fall back to plain core subscription so jobs still flow.
let sub: any;
try {
  const jm = (js as any).consumersManager ? (js as any).consumersManager("SF_JOBS") : (js as any).jetstreamConsumer?.("SF_JOBS");
  if (jm?.create) {
    sub = await jm.create({ durable: "storyboard-worker", ordered_consumer: true, config: { durable: "storyboard-worker" } });
    console.log("[storyflow-worker] JetStream consumer ready");
  }
} catch (e: any) {
  console.warn("[storyflow-worker] JetStream consumer unavailable, using core sub:", String(e?.message || e));
}

if (!sub) {
  sub = nc.subscribe(JOB_SUBJECT, { queue: "storyboard-worker" });
  console.log("[storyflow-worker] core-subscription fallback in use");
}

async function handleJob(payload: any) {
  const req = JSON.parse(payload);
  const { jobId, userId, job } = req;
  console.log(`[worker] job ${jobId} for user ${userId} (script ${job.scriptId || "inline"})`);

  const emit = async (kind: "progress" | "result", data: Record<string, unknown>) => {
    await nc.publish(`scriptflow.job.${jobId}.${kind}`, Buffer.from(JSON.stringify(data)));
  };

  try {
    const output = await runStoryboardCore(
      { ...job, userId },
      (stage, detail) => { emit("progress", { stage, detail, ts: new Date().toISOString() }); }
    );
    await emit("result", { status: "complete", output, ts: new Date().toISOString() });
    console.log(`[worker] job ${jobId} complete: ${output.totalScenes ?? "?"} scenes`);
  } catch (err: any) {
    await emit("result", {
      status: "error",
      error: err.message,
      httpStatus: err.status || 500,
      details: err.details,
      preview: err.preview,
      ts: new Date().toISOString(),
    });
    console.error(`[worker] job ${jobId} failed:`, err.message);
  }
}

console.log("[storyflow-worker] waiting for storyboard jobs...");

if ((sub as any).messages) {
  // JetStream pull consumer
  for await (const m of (sub as any).consumer?.() ?? (sub as any).messages()) {
    await handleJob(m.payload);
    await m.ack?.();
  }
} else {
  // Core subscription
  (sub as any).subscribe?.(JOB_SUBJECT, {
    callback: (m: any) => { handleJob(m.payload?.toString?.() || m.data); },
  });
}
