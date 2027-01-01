// Pure helpers: no DOM access, so Node can test them directly.
export const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function shuffle<T>(list: readonly T[], rnd = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const caesar = (text: string, n: number) => text.replace(/[a-z]/gi, (c) => {
  const base = c <= 'Z' ? 65 : 97;
  return String.fromCharCode(((((c.charCodeAt(0) - base + n) % 26) + 26) % 26) + base);
});

export function modpow(base: number, exp: number, mod: number): number {
  const m = BigInt(mod); let r = 1n, b = BigInt(base) % m, e = BigInt(exp);
  for (; e > 0n; e >>= 1n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; }
  return Number(r);
}

// Own SHA-256 because crypto.subtle is missing when the site is opened over plain http on a LAN address.
// Teaching use only.
const primes: number[] = []; for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
const frac = (x: number) => ((x - Math.floor(x)) * 2 ** 32) >>> 0;
const H0 = primes.slice(0, 8).map((p) => frac(Math.sqrt(p))), K = primes.map((p) => frac(Math.cbrt(p)));
export function sha256(text: string): string {
  const msg = new TextEncoder().encode(text), size = ((msg.length + 8) >> 6) * 64 + 64;
  const buf = new Uint8Array(size), view = new DataView(buf.buffer), H = [...H0], w = new Uint32Array(64);
  buf.set(msg); buf[msg.length] = 0x80;
  view.setUint32(size - 8, Math.floor(msg.length / 2 ** 29)); view.setUint32(size - 4, msg.length << 3);
  const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < size; o += 64) {
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? view.getUint32(o + i * 4)
      : w[i - 16] + w[i - 7] + (rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + (rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10));
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

/** For each bit of two equally long hex strings: does it differ? */
export function flippedBits(hexA: string, hexB: string): boolean[] {
  return [...hexA].flatMap((c, i) => { const d = parseInt(c, 16) ^ parseInt(hexB[i], 16); return [8, 4, 2, 1].map((bit) => !!(d & bit)); });
}


// Seconds to try every combination at 10 billion guesses a second (fast, unsalted hash).
export function bruteForceSeconds(pw: string): number {
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26; if (/[A-Z]/.test(pw)) pool += 26; if (/\d/.test(pw)) pool += 10; if (/[^a-zA-Z\d]/.test(pw)) pool += 33;
  return pool ** [...pw].length / 1e10;
}
export function humanTime(s: number): string {
  if (s < 1) return 'less than a second';
  for (const [name, size] of [['billion years', 3.156e16], ['million years', 3.156e13], ['years', 3.156e7], ['days', 86400], ['hours', 3600], ['minutes', 60], ['seconds', 1]] as [string, number][])
    if (s >= size) { const n = s / size; return n > 1e6 ? 'longer than the universe has existed' : `about ${Math.round(n).toLocaleString('en')} ${name}`; }
  return '';
}
