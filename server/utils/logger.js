
/**
 * Minimal leveled logger.
 * Quiet by default, set LOG_LEVEL=debug for detail.
 * Log arguments are sanitized to prevent log injection.
 */

import { inspect } from 'node:util';

const LEVELS = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

const current =
  LEVELS[(process.env.LOG_LEVEL || 'info').toLowerCase()] ?? LEVELS.info;

const stamp = () =>
  new Date().toISOString().replace('T', ' ').slice(0, 19);

function sanitize(value) {
  const rendered =
    typeof value === 'string'
      ? value
      : inspect(value, {
          depth: 5,
          compact: true,
          breakLength: Infinity,
          colors: false,
        });

  // Escape line breaks and control characters to prevent forged log entries.
  return rendered.replace(
    /[\u0000-\u001f\u007f-\u009f]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

function emit(level, tag, args) {
  if (LEVELS[level] > current) return;

  const safeTag = sanitize(tag);
  const safeArgs = args.map(sanitize).join(' ');
  const line = `${stamp()} ${level.toUpperCase().padEnd(5)} [${safeTag}]`;

  const output = safeArgs ? `${line} ${safeArgs}` : line;

  // eslint-disable-next-line no-console
  (level === 'error' ? console.error : console.log)(output);
}

export const logger = {
  error: (tag, ...args) => emit('error', tag, args),
  warn: (tag, ...args) => emit('warn', tag, args),
  info: (tag, ...args) => emit('info', tag, args),
  debug: (tag, ...args) => emit('debug', tag, args),
};
