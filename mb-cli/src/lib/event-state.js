import { orderEvents } from './event-store.js';

export function stateKeyFor(entityType, entityId, field) {
  return `${entityType}:${entityId}:${field}`;
}

export function parseStateKey(stateKey) {
  const parts = String(stateKey ?? '').split(':');
  if (parts.length < 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error(`Invalid state key "${stateKey}". Expected format: <entityType>:<entityId>:<field>.`);
  }
  return {
    entityType: parts[0],
    entityId: parts[1],
    field: parts.slice(2).join(':')
  };
}

export function resolveStateEvents(events) {
  const seen = new Set();
  const state = new Map();
  const entities = {};
  const records = [];
  const applied = [];
  const duplicates = [];
  const conflicts = [];
  const resolvedConflictIds = new Set();

  for (const event of orderEvents(events)) {
    if (!event?.event_id) continue;
    if (seen.has(event.event_id)) {
      duplicates.push(event.event_id);
      continue;
    }
    seen.add(event.event_id);

    if (event.kind === 'conflict.resolved') {
      const targetIds = Array.isArray(event.data?.resolved_event_ids) ? event.data.resolved_event_ids : [];
      for (const id of targetIds) resolvedConflictIds.add(id);

      const resolution = event.data?.resolution ?? 'keep_current';
      if (resolution === 'set_value' && event.entity?.type && event.entity?.id && event.data?.field) {
        const key = stateKeyFor(event.entity.type, event.entity.id, event.data.field);
        const current = state.get(key) ?? { version: 0, value: null };
        const next = {
          version: current.version + 1,
          value: event.data.value,
          updated_at: event.occurred_at ?? null,
          event_id: event.event_id
        };
        state.set(key, next);
        entities[event.entity.type] ??= {};
        entities[event.entity.type][event.entity.id] ??= {};
        entities[event.entity.type][event.entity.id][event.data.field] = next;
      }

      records.push(event);
      applied.push(event.event_id);
      continue;
    }

    const isFieldMutation =
      event.kind === 'state.set' ||
      (event.entity?.type && event.entity?.id && event.data && Object.prototype.hasOwnProperty.call(event.data, 'field'));

    if (!isFieldMutation) {
      records.push(event);
      applied.push(event.event_id);
      continue;
    }

    const key = stateKeyFor(event.entity.type, event.entity.id, event.data.field);
    const current = state.get(key) ?? { version: 0, value: null };
    const expected = event.expected_version ?? 0;

    if (expected !== current.version) {
      conflicts.push({
        event_id: event.event_id,
        key,
        expected_version: expected,
        actual_version: current.version,
        attempted_value: event.data.value,
        current_value: current.value
      });
      continue;
    }

    const next = {
      version: current.version + 1,
      value: event.data.value,
      updated_at: event.occurred_at ?? null,
      event_id: event.event_id
    };
    state.set(key, next);

    entities[event.entity.type] ??= {};
    entities[event.entity.type][event.entity.id] ??= {};
    entities[event.entity.type][event.entity.id][event.data.field] = next;

    applied.push(event.event_id);
  }

  const activeConflicts = conflicts.filter((c) => !resolvedConflictIds.has(c.event_id));

  return {
    state: Object.fromEntries(state),
    entities,
    records,
    applied,
    duplicates,
    conflicts: activeConflicts
  };
}

export function getCurrentVersion(events, entityType, entityId, field) {
  const resolved = resolveStateEvents(events);
  const key = stateKeyFor(entityType, entityId, field);
  return resolved.state[key]?.version ?? 0;
}
