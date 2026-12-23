/**
 * Live mic-path probe.
 * Audio files must resolve inside the server directory.
 */

import {
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs';
import {
  dirname,
  relative,
  resolve,
  sep,
  isAbsolute,
  basename,
} from 'node:path';
import { fileURLToPath } from 'node:url';

import config from './config/env.js';
import {
  transcribeAndExtract,
  isSupportedAudioMime,
} from './services/geminiService.js';
import { AiError } from './services/aiErrors.js';

const probeRoot = realpathSync(dirname(fileURLToPath(import.meta.url)));
const input = process.argv[2];
const mime = process.argv[3] || 'audio/wav';

function safeDisplay(value) {
  return String(value).replace(/[\u0000-\u001f\u007f-\u009f]/g, '?');
}

function resolveAudioFile(value) {
  const candidate = realpathSync(resolve(probeRoot, value));
  const relativePath = relative(probeRoot, candidate);

  if (
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    throw new Error('Audio file must be inside the server directory.');
  }

  if (!statSync(candidate).isFile()) {
    throw new Error('Audio path must point to a regular file.');
  }

  return candidate;
}

if (!input) {
  console.error('Usage: node mic-probe.mjs <audio-file> [mime]');
  process.exit(2);
}

console.log(`model      : ${safeDisplay(config.geminiModel)}`);
console.log(`key        : ${config.geminiApiKey ? 'configured' : 'missing'}`);
console.log(`audio      : ${safeDisplay(basename(input))}`);

if (!isSupportedAudioMime(mime)) {
  console.error('Unsupported audio MIME type.');
  process.exit(2);
}

try {
  const audioPath = resolveAudioFile(input);
  const audioBuffer = readFileSync(audioPath);

  const result = await transcribeAndExtract(audioBuffer, mime);

  console.log('result     :', result);
} catch (error) {
  if (error instanceof AiError) {
    console.error(
      'AI error   :',
      safeDisplay(error.message),
      safeDisplay(error.details || ''),
    );
  } else {
    console.error('probe error:', safeDisplay(error.message));
  }

  process.exitCode = 1;
}
