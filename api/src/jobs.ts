// Jobs registry: in-memory job state + NATS event fan-in for the SSE stream endpoint.
// ScriptFlow API process holds jobs it created; results arrive via NATS subject
// scriptflow.job.{jobId}.{progress|result} and are buffered for late SSE subscribers.
import { subscribeJob, publishJob, busAvailable } from "./nats-bus";

export interface JobRecord {
  id: string;
  userId: string;
  kind: string;
  status: "queued" | "running" | "complete" | "error";
  createdAt: number;
  stages: { stage: string; detail?: string; ts: string }[];
  result?: Record<string, any>;
  error?: { message: string; httpStatus?: number; details?: string };
  updatedAt: number;
  listeners: Set<(evt: { kind: "progress" | "result"; data: any }) => void>;
}

const jobs = new Map<string, JobRecord>();

export function createJob(userId: string, kind: string): JobRecord {
  const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const rec: JobRecord = {
    id, userId, kind, status: "queued",
    createdAt: Date.now(), stages: [], updatedAt: Date.now(),
    listeners: new Set(),
  };
  jobs.set(id, rec);
  // Fan-in NATS events into the record
  const unsub = subscribeJob(id, (msg) => {
    if (msg.subject.endsWith(".progress")) {
      rec.stages.push({ stage: msg.data.stage, detail: msg.data.detail, ts: msg.data.ts });
      rec.status = "running";
    } else if (msg.subject.endsWith(".result")) {
      if (msg.data.status === "complete") {
        rec.status = "complete";
        rec.result = msg.data.output;
      } else {
        rec.status = "error";
        rec.error = { message: msg.data.error, httpStatus: msg.data.httpStatus, details: msg.data.details };
      }
    }
    rec.updatedAt = Date.now();
    for (const l of rec.listeners) l({ kind: msg.subject.endsWith(".progress") ? "progress" : "result", data: msg.data });
  });
  return rec;
}

export function getJob(id: string): JobRecord | undefined {
  return jobs.get(id);
}

export async function queueStoryboardJob(userId: string, payload: Record<string, any>): Promise<{ job: JobRecord; async: boolean }> {
  const rec = createJob(userId, "storyboard");
  const ok = await busAvailable();
  if (ok) {
    await publishJob("scriptflow.storyboard.request", { jobId: rec.id, userId, job: payload });
    return { job: rec, async: true };
  }
  return { job: rec, async: false };
}

export function onJobEvent(id: string, cb: (evt: { kind: "progress" | "result"; data: any }) => void): () => void {
  const rec = jobs.get(id);
  if (!rec) return () => {};
  rec.listeners.add(cb);
  return () => rec.listeners.delete(cb);
}

export function jobSnapshot(rec: JobRecord) {
  return {
    id: rec.id,
    status: rec.status,
    kind: rec.kind,
    stages: rec.stages,
    result: rec.status === "complete" ? rec.result : undefined,
    error: rec.status === "error" ? rec.error : undefined,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}
