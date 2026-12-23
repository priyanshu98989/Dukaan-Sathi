
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

let responseText = '';

class FakeGoogleGenAI {
  constructor() {
    this.models = {
      generateContent: async () => ({
        text: responseText,
        candidates: [{ finishReason: 'STOP' }],
      }),
    };
  }
}

mock.module('@google/genai', {
  namedExports: {
    GoogleGenAI: FakeGoogleGenAI,
  },
});

const { default: InventoryItem } = await import('../models/InventoryItem.js');
const {
  transcribeAndExtract,
  resetClient,
  invalidateCatalogue,
} = await import('../services/geminiService.js');

const originalFind = InventoryItem.find;

InventoryItem.find = () => ({
  sort() { return this; },
  select() { return this; },
  async lean() { return []; },
});

const validObject = {
  transcript: '5 kilo aata bik gaya',
  intent: 'SALE',
  item: 'aata',
  quantity: 5,
  unit: 'kg',
  confidence: 0.95,
};

async function parse(text) {
  responseText = text;
  resetClient();

  return transcribeAndExtract({
    buffer: Buffer.from('fake-audio'),
    mimeType: 'audio/wav',
  });
}

test('extracts normal JSON response', async () => {
  const result = await parse(JSON.stringify(validObject));
  assert.equal(result.intent, 'SALE');
  assert.equal(result.quantity, 5);
});

test('extracts JSON inside markdown fences', async () => {
  const result = await parse(
    '```json\n' + JSON.stringify(validObject) + '\n```',
  );

  assert.equal(result.item, 'aata');
});

test('recovers JSON surrounded by extra prose', async () => {
  const result = await parse(
    'Here is the result: ' + JSON.stringify(validObject) + ' Thank you.',
  );

  assert.equal(result.confidence, 0.95);
});

test('rejects invalid JSON response', async () => {
  await assert.rejects(
    () => parse('This is not valid JSON'),
    (error) =>
      error.code === 'MALFORMED_RESPONSE' &&
      error.detail === 'response was not a JSON object',
  );
});

test('rejects JSON that does not match the output schema', async () => {
  const invalidObject = {
    ...validObject,
    unexpected: true,
  };

  await assert.rejects(
    () => parse(JSON.stringify(invalidObject)),
    (error) =>
      error.code === 'MALFORMED_RESPONSE' &&
      error.detail === 'response did not match the output contract',
  );
});

test.after(() => {
  InventoryItem.find = originalFind;
  resetClient();
  invalidateCatalogue();
  mock.restoreAll();
});
