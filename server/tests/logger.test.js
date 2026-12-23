import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

import { logger } from '../utils/logger.js';

test('logger escapes newline characters to prevent log injection', () => {
  const output = mock.method(console, 'error', () => {});

  try {
    logger.error('test', 'normal message\nFORGED ENTRY\r\nANOTHER ENTRY');

    assert.equal(output.mock.calls.length, 1);

    const logged = output.mock.calls[0].arguments[0];

    assert.ok(logged.includes('\\u000a'));
    assert.ok(logged.includes('\\u000d'));
    assert.equal(logged.split('\n').length, 1);
  } finally {
    mock.restoreAll();
  }
});

test('logger escapes control characters in tags', () => {
  const output = mock.method(console, 'error', () => {});

  try {
    logger.error('user\nforged', 'message');

    const logged = output.mock.calls[0].arguments[0];

    assert.ok(logged.includes('user\\u000aforged'));
    assert.equal(logged.split('\n').length, 1);
  } finally {
    mock.restoreAll();
  }
});

test('logger safely formats object arguments', () => {
  const output = mock.method(console, 'error', () => {});

  try {
    logger.error('test', { message: 'hello\nforged', count: 2 });

    const logged = output.mock.calls[0].arguments[0];

    assert.ok(logged.includes('hello\\nforged'));
    assert.equal(logged.split('\n').length, 1);
  } finally {
    mock.restoreAll();
  }
});



