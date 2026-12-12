export const CANONICAL_STATUSES = ['pending', 'in_progress', 'paused', 'completed', 'cancelled'];
export const CANONICAL_PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'P0', 'P1', 'P2', 'P3'];
export const CANONICAL_PERIODS = ['morning', 'afternoon', 'evening', 'night'];

const STATUS_SET = new Set(CANONICAL_STATUSES);
const PRIORITY_SET = new Set(CANONICAL_PRIORITIES);
const PERIOD_SET = new Set(CANONICAL_PERIODS);

export function validateNonEmpty(label, value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    throw new Error(`${label} cannot be empty.`);
  }
  return trimmed;
}

export function validateTaskStatus(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (!STATUS_SET.has(normalized)) {
    throw new Error(
      `Invalid task status "${value}". Expected one of: ${CANONICAL_STATUSES.join(', ')}.`
    );
  }
  return normalized;
}

export function validateTaskPriority(value) {
  const normalized = String(value ?? '').trim().toUpperCase();
  if (!PRIORITY_SET.has(normalized)) {
    throw new Error(
      `Invalid task priority "${value}". Expected one of: ${CANONICAL_PRIORITIES.join(', ')}.`
    );
  }
  return normalized;
}

export function validatePeriod(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (!PERIOD_SET.has(normalized)) {
    throw new Error(
      `Invalid period "${value}". Expected one of: ${CANONICAL_PERIODS.join(', ')}.`
    );
  }
  return normalized;
}

export function validateFieldValue(entityType, field, value) {
  const type = String(entityType ?? '').trim().toLowerCase();
  const fieldName = String(field ?? '').trim().toLowerCase();
  if (type === 'task' && fieldName === 'status') {
    return validateTaskStatus(value);
  }
  if (type === 'task' && fieldName === 'priority') {
    return validateTaskPriority(value);
  }
  return validateNonEmpty(`${entityType}.${field}`, value);
}

export function isCanonicalTaskStatus(value) {
  return STATUS_SET.has(String(value ?? '').trim().toLowerCase());
}

export function isCanonicalTaskPriority(value) {
  return PRIORITY_SET.has(String(value ?? '').trim().toUpperCase());
}
