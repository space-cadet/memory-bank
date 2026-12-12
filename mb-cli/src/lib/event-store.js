import { randomBytes, randomUUID } from 'node:crypto';
import { link, mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function encodeTime(nowMs, length = 10) {
  let value = nowMs;
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out = CROCKFORD[value % 32] + out;
    value = Math.floor(value / 32);
  }
  return out;
}

function encodeRandom(length = 16) {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CROCKFORD[bytes[i] % 32];
  }
  return out;
}

export function generateEventId(nowMs = Date.now()) {
  return `${encodeTime(nowMs)}${encodeRandom()}`;
}

export function eventPath(root, eventId) {
  if (typeof eventId !== 'string' || !/^[A-Za-z0-9_-]{3,}$/.test(eventId)) {
    throw new Error(`Unsafe event ID: ${eventId}`);
  }
  return resolve(root, 'events', eventId.slice(0, 2), `${eventId}.json`);
}

export async function writeImmutableEvent({ root, event }) {
  if (!event?.event_id) throw new Error('Event must include event_id.');
  const destination = eventPath(resolve(root), event.event_id);
  const directory = resolve(destination, '..');
  const serialized = `${JSON.stringify(event)}\n`;
  await mkdir(directory, { recursive: true });
  const temporary = resolve(directory, `.${event.event_id}.${randomUUID()}.tmp`);
  await writeFile(temporary, serialized, { flag: 'wx' });
  try {
    await link(temporary, destination);
    await unlink(temporary);
    return { created: true, duplicate: false, path: destination };
  } catch (error) {
    await unlink(temporary).catch(() => {});
    if (error.code !== 'EEXIST') throw error;
    const existing = await readFile(destination, 'utf8');
    if (existing === serialized) return { created: false, duplicate: true, path: destination };
    throw new Error(`Event ID collision: ${event.event_id}`);
  }
}

async function collectJsonFiles(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectJsonFiles(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      files.push(fullPath);
    }
  }
  return files;
}

export function orderEvents(events) {
  return [...events].sort((left, right) => {
    const leftOrder = left.occurred_at ?? left.event_id;
    const rightOrder = right.occurred_at ?? right.event_id;
    return leftOrder.localeCompare(rightOrder) || left.event_id.localeCompare(right.event_id);
  });
}

export async function readAllEvents(root) {
  const eventsDir = resolve(root, 'events');
  const files = await collectJsonFiles(eventsDir);
  const events = [];
  const batchSize = 64;
  for (let i = 0; i < files.length; i += batchSize) {
    const batch = files.slice(i, i + batchSize);
    const parsed = await Promise.all(
      batch.map(async (filePath) => {
        const raw = await readFile(filePath, 'utf8');
        return JSON.parse(raw);
      })
    );
    events.push(...parsed);
  }
  return orderEvents(events);
}
