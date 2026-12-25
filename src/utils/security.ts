// Local-only salted SHA-256 hashing using Web Crypto API, with pure-JS deterministic fallback
// for non-secure local desktop WebView contexts.

export function generateSalt(length = 16): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fallbackHashHex(input: string): string {
  // Deterministic 256-bit mixing fallback (only used if SubtleCrypto is unavailable)
  const seeds = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    for (let s = 0; s < seeds.length; s++) {
      seeds[s] = Math.imul(seeds[s] ^ (ch + s * 31 + i * 17), 0x01000193) >>> 0;
      seeds[s] = ((seeds[s] << 7) | (seeds[s] >>> 25)) >>> 0;
    }
  }
  return seeds.map((v) => v.toString(16).padStart(8, '0')).join('');
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  const payload = `ets-bam-services::${salt}::${secret.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      return fallbackHashHex(payload);
    }
  }
  return fallbackHashHex(payload);
}
