/**
 * Salted SHA-256 for the sample database only.
 * NOTE(backend): the real service must hash on the server with a slow,
 * purpose-built algorithm (argon2id or bcrypt). Never trust a digest made in
 * the browser, and never send or store the plain password.
 */
function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Plain JS SHA-256, used only where Web Crypto is missing (non-secure origins). */
function sha256Fallback(message: Uint8Array): Uint8Array {
  const K = new Uint32Array(64)
  const H = new Uint32Array(8)
  let prime = 2
  let count = 0
  const frac = (x: number) => ((x - Math.floor(x)) * 0x100000000) | 0
  while (count < 64) {
    let isPrime = true
    for (let f = 2; f * f <= prime; f++) if (prime % f === 0) { isPrime = false; break }
    if (isPrime) {
      if (count < 8) H[count] = frac(Math.sqrt(prime))
      K[count++] = frac(Math.cbrt(prime))
    }
    prime++
  }
  const bitLength = message.length * 8
  const padded = new Uint8Array((((message.length + 8) >> 6) + 1) << 6)
  padded.set(message)
  padded[message.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 4, bitLength >>> 0)
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000))
  const w = new Uint32Array(64)
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n))
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }
    let [a, b, c, d, e, f, g, h] = H
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + maj) | 0
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h
  }
  const out = new Uint8Array(32)
  const outView = new DataView(out.buffer)
  H.forEach((value, i) => outView.setUint32(i * 4, value))
  return out
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', data)))
    }
  } catch {
    /* fall through */
  }
  return toHex(sha256Fallback(data))
}

export function newSalt(): string {
  const bytes = new Uint8Array(16)
  try {
    crypto.getRandomValues(bytes)
  } catch {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return toHex(bytes)
}

export function digestPassword(password: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${password}`)
}
