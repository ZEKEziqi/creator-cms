import "dotenv/config";
import { Queue, Worker } from "bullmq";
import { db } from "./lib/db";
import { redisOptions } from "./lib/redis";
import { readEvidence } from "./lib/source";
import { settle } from "./lib/submissions";
import { platformSchema } from "./lib/video";

const name = "creator-video-review";
const connection = redisOptions();
const queue = new Queue(name, { connection });
const worker = new Worker<{ id: string }>(name, async job => {
  const video = await db.video.findUnique({ where: { id: job.data.id } });
  if (!video || video.status !== "PROCESSING" || video.retryAt > new Date()) return;
  try {
    const key = { platform: platformSchema.parse(video.platform), photoId: video.photoId };
    const evidence = await readEvidence(key, video.createdAt);
    await settle(video.id, evidence);
  } catch (error) {
    const delay = Math.min(3600, 5 * 2 ** Math.min(video.retries, 10));
    await db.video.updateMany({ where: { id: video.id, status: "PROCESSING" },
      data: { retries: { increment: 1 }, retryAt: new Date(Date.now() + delay * 1000) } });
    throw error;
  }
}, { connection, concurrency: 4 });
worker.on("failed", job => console.error("Review deferred", job?.id));
worker.on("error", () => console.error("Review queue unavailable"));
queue.on("error", () => console.error("Review dispatch unavailable"));

// PostgreSQL is the durable queue of record. Refill Redis after enqueue failures or restarts.
let closing = false;
async function dispatch() {
  while (!closing) {
    try {
      const due = await db.video.findMany({ where: { status: "PROCESSING", retryAt: { lte: new Date() } },
        orderBy: [{ retryAt: "asc" }, { id: "asc" }], take: 100, select: { id: true } });
      if (due.length) await queue.addBulk(due.map(({ id }) => ({ name: "review", data: { id },
        opts: { jobId: id, removeOnComplete: true, removeOnFail: true } })));
    } catch { console.error("Review dispatch will retry"); }
    if (!closing) await new Promise(resolve => setTimeout(resolve, 2000));
  }
}
const dispatched = dispatch();
async function shutdown() {
  if (closing) return;
  closing = true;
  await dispatched;
  await worker.close();
  await queue.close();
  await db.$disconnect();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
