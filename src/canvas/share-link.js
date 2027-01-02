import { createArchitecture } from '../sim/architecture.js';
import { architectureToText, textToArchitecture } from './architecture-file.js';

const MAX_DECOMPRESSED_BYTES = 100000;
const INVALID_LINK_MESSAGE = 'This link does not contain a valid design.';
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text) {
  if (typeof text !== 'string' || text.length === 0 || !BASE64URL_PATTERN.test(text)) {
    throw new Error('Link text is not valid base64url.');
  }
  if (text.length % 4 === 1) {
    throw new Error('Link text has invalid base64url length.');
  }
  const padded = text.replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(paddingLength));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressDeflate(inputBytes) {
  const stream = new Blob([inputBytes]).stream().pipeThrough(new CompressionStream('deflate'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

async function decompressDeflateBounded(compressedBytes, maxBytes) {
  const stream = new Blob([compressedBytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'));
  const reader = stream.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    let done = false;
    while (!done) {
      const result = await reader.read();
      done = result.done;
      if (result.value && result.value.byteLength > 0) {
        totalBytes += result.value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel('Decompressed data exceeds size limit.').catch(() => {});
          throw new Error(`Decompressed data exceeds ${maxBytes} bytes.`);
        }
        chunks.push(result.value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const output = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

/**
 * Compress an architecture into compact base64url text suitable for sharing in a URL.
 * Does not mutate the input architecture.
 * @param {{ components: object[], connections: object[] }} architecture
 * @returns {Promise<string>}
 */
export async function encodeDesign(architecture) {
  const compactJson = JSON.stringify(JSON.parse(architectureToText(architecture)));
  const compressed = await compressDeflate(textEncoder.encode(compactJson));
  return bytesToBase64Url(compressed);
}

/**
 * Decode and validate a share link produced by `encodeDesign`, guarding against oversized payloads.
 * @param {string} text
 * @returns {Promise<{ components: object[], connections: object[] }>}
 */
export async function decodeDesign(text) {
  try {
    const compressed = base64UrlToBytes(text);
    const rawBytes = await decompressDeflateBounded(compressed, MAX_DECOMPRESSED_BYTES);
    const json = textDecoder.decode(rawBytes);
    const parsed = textToArchitecture(json);
    return createArchitecture(parsed);
  } catch (cause) {
    throw new Error(INVALID_LINK_MESSAGE, { cause });
  }
}
