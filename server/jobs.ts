import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getConfig } from './configStore.ts';
import {
  generateJobToken,
  isValidUuidV4,
  resolveConfinedPath,
  verifyTokenConstantTime,
} from './security.ts';

export const JOBS_ROOT = path.resolve(os.tmpdir(), 'amchipdf-jobs');

export type JobState = 'queued' | 'processing' | 'completed' | 'failed' | 'expired';

export interface StoredJob {
  id: string;
  tokenHash: string;
  state: JobState;
  operation:
    | 'compress'
    | 'pdf-to-docx'
    | 'pdf-to-excel'
    | 'pdf-to-pptx'
    | 'office-to-pdf'
    | 'ocr'
    | 'protect'
    | 'unlock';
  originalFilename: string;
  outputFilename: string;
  outputPath: string;
  mimeType: string;
  inputBytes: number;
  outputBytes: number;
  createdAt: number;
  expiresAt: number;
  metadata?: Record<string, string | number | boolean>;
  errorMessage?: string;
}

const jobs = new Map<string, StoredJob>();
let activeProcessing = 0;

export function getActiveProcessingCount(): number {
  return activeProcessing;
}

export function canAcceptProcessingJob(): boolean {
  const maxConcurrent = getConfig().limits.maxConcurrentJobs || 3;
  return activeProcessing < maxConcurrent;
}

// Uploads are held in memory, so the line is short. The wait plus the longest conversion
// (90s OCR) stays under the 120s proxy timeout.
const MAX_WAITING = 12;
const MAX_WAIT_MS = 25_000;
const waiting: Array<() => void> = [];

function queueBusyError(): Error {
  return Object.assign(new Error('Processing queue is busy. Please retry in a moment.'), {
    code: 'QUEUE_BUSY',
    status: 429,
  });
}

/** Resolves once a running job hands over its slot, in arrival order. */
function waitForSlot(): Promise<void> {
  if (waiting.length >= MAX_WAITING) return Promise.reject(queueBusyError());
  return new Promise((resolve, reject) => {
    const start = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      waiting.splice(waiting.indexOf(start), 1);
      reject(queueBusyError());
    }, MAX_WAIT_MS);
    waiting.push(start);
  });
}

export async function runWithConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (canAcceptProcessingJob() && waiting.length === 0) activeProcessing += 1;
  else await waitForSlot();
  try {
    return await fn();
  } finally {
    // Pass the slot straight to the next in line; only free it when nobody is waiting.
    const next = waiting.shift();
    if (next) next();
    else activeProcessing -= 1;
  }
}

export async function ensureJobsRoot(): Promise<void> {
  await fs.mkdir(JOBS_ROOT, { recursive: true, mode: 0o700 });
}

const MAX_STORED_JOBS = 1000;

export async function createEphemeralJob(params: {
  operation: StoredJob['operation'];
  originalFilename: string;
  outputFilename: string;
  mimeType: string;
  outputBuffer: Buffer;
  inputBytes: number;
  metadata?: Record<string, string | number | boolean>;
}): Promise<{ job: StoredJob; accessToken: string }> {
  await ensureJobsRoot();

  if (jobs.size >= MAX_STORED_JOBS) {
    await purgeExpiredJobs();
    if (jobs.size >= MAX_STORED_JOBS) {
      const err = new Error('Temporary job storage is at capacity. Please retry in a moment.');
      (err as Error & { code?: string; status?: number }).code = 'QUEUE_BUSY';
      (err as Error & { code?: string; status?: number }).status = 429;
      throw err;
    }
  }

  const ttlMs = (getConfig().limits.jobTtlMinutes || 15) * 60 * 1000;
  const id = crypto.randomUUID();
  const { token, tokenHash } = generateJobToken();
  const safeStoredName = `${id}.bin`;
  const outputPath = resolveConfinedPath(JOBS_ROOT, safeStoredName);

  await fs.writeFile(outputPath, params.outputBuffer, { mode: 0o600 });

  const now = Date.now();
  const job: StoredJob = {
    id,
    tokenHash,
    state: 'completed',
    operation: params.operation,
    originalFilename: params.originalFilename,
    outputFilename: params.outputFilename,
    outputPath,
    mimeType: params.mimeType,
    inputBytes: params.inputBytes,
    outputBytes: params.outputBuffer.byteLength,
    createdAt: now,
    expiresAt: now + ttlMs,
    metadata: params.metadata,
  };

  jobs.set(id, job);
  return { job, accessToken: token };
}

export function authorizeJob(
  jobId: string,
  token: string | null
): { status: 'ok'; job: StoredJob } | { status: 'not_found' } | { status: 'unauthorized' } {
  if (!isValidUuidV4(jobId)) {
    return { status: 'not_found' };
  }
  const job = jobs.get(jobId);
  if (!job) {
    return { status: 'not_found' };
  }
  if (job.expiresAt <= Date.now()) {
    job.state = 'expired';
    void deleteJob(jobId);
    return { status: 'not_found' };
  }
  if (!token || !verifyTokenConstantTime(token, job.tokenHash)) {
    return { status: 'unauthorized' };
  }
  return { status: 'ok', job };
}

export async function readJobOutput(job: StoredJob): Promise<Buffer> {
  const safePath = resolveConfinedPath(JOBS_ROOT, path.basename(job.outputPath));
  return fs.readFile(safePath);
}

export async function deleteJob(jobId: string): Promise<boolean> {
  const job = jobs.get(jobId);
  if (!job) return false;
  jobs.delete(jobId);
  try {
    const safePath = resolveConfinedPath(JOBS_ROOT, path.basename(job.outputPath));
    await fs.rm(safePath, { force: true });
  } catch {
    // Already removed
  }
  return true;
}

export async function purgeExpiredJobs(): Promise<number> {
  const now = Date.now();
  let removed = 0;
  for (const [id, job] of jobs.entries()) {
    if (job.expiresAt <= now) {
      await deleteJob(id);
      removed += 1;
    }
  }
  return removed;
}

export function getActiveJobCount(): number {
  const now = Date.now();
  let count = 0;
  for (const job of jobs.values()) {
    if (job.expiresAt > now) count += 1;
  }
  return count;
}

export function getJobSummaryList() {
  const now = Date.now();
  let totalStoredBytes = 0;
  const list = [];
  for (const job of jobs.values()) {
    if (job.expiresAt <= now) continue;
    totalStoredBytes += job.outputBytes;
    // Never expose access token hash, filenames with PII, or filesystem paths
    list.push({
      id: job.id,
      state: job.state,
      operation: job.operation,
      inputBytes: job.inputBytes,
      outputBytes: job.outputBytes,
      createdAt: new Date(job.createdAt).toISOString(),
      expiresAt: new Date(job.expiresAt).toISOString(),
    });
  }
  return { activeProcessing, activeCount: list.length, totalStoredBytes, jobs: list };
}

const cleanupTimer = setInterval(() => {
  void purgeExpiredJobs();
}, 60_000);
if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();
