import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SUPPORTED_AUDIO_MIME,
  isSupportedAudioMime,
  invalidateCatalogue,
  catalogueText,
  setAiOverride,
  resetClient,
  transcribeAndExtract,
} from '../services/geminiService.js';

import InventoryItem from '../models/InventoryItem.js';

// 1. Audio MIME validation
test('isSupportedAudioMime handles valid, parameterized, and invalid types', () => {
  assert.equal(SUPPORTED_AUDIO_MIME.has('audio/wav'), true);
  assert.equal(isSupportedAudioMime('audio/mpeg; codecs=mp3'), true);
  assert.equal(isSupportedAudioMime('AUDIO/OGG'), true);
  assert.equal(isSupportedAudioMime(''), false);
  assert.equal(isSupportedAudioMime(null), false);
  assert.equal(isSupportedAudioMime('text/plain'), false);
});

// 2. Audio input validation
test('transcribeAndExtract rejects empty buffer and unsupported mime', async () => {
  await assert.rejects(
    () =>
      transcribeAndExtract({
        buffer: Buffer.alloc(0),
        mimeType: 'audio/wav',
      }),
    /Please bolkar command dein/i,
  );

  await assert.rejects(
    () =>
      transcribeAndExtract({
        buffer: Buffer.from('audio'),
        mimeType: 'text/plain',
      }),
    /audio format support nahi hai/i,
  );
});

// 3. AI override
test('setAiOverride returns deterministic result', async () => {
  setAiOverride(async ({ mimeType }) => ({
    transcript: '5 kilo aata bik gaya',
    intent: 'SALE',
    item: 'aata',
    quantity: 5,
    unit: 'kg',
    confidence: 0.95,
    mimeType,
  }));

  try {
    const result = await transcribeAndExtract({
      buffer: Buffer.from('fake-wav'),
      mimeType: 'audio/wav',
    });

    assert.equal(result.intent, 'SALE');
    assert.equal(result.quantity, 5);
    assert.equal(result.unit, 'kg');
  } finally {
    resetClient();
  }
});

// 4. Catalogue fallback and cache
test('catalogueText falls back to SEED_ITEMS when MongoDB read fails', async (t) => {
  invalidateCatalogue();
  resetClient();

  const originalFind = InventoryItem.find;

  t.after(() => {
    InventoryItem.find = originalFind;
    invalidateCatalogue();
    resetClient();
  });

  InventoryItem.find = () => ({
    sort() {
      return this;
    },

    select() {
      return this;
    },

    async lean() {
      throw new Error('MongoDB unavailable');
    },
  });

  const text = await catalogueText();

  assert.equal(typeof text, 'string');
  assert.ok(text.length > 0);

  // Second call should use the in-memory cache.
  const cached = await catalogueText();

  assert.equal(cached, text);
});