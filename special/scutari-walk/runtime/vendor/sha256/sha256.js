// Same digest implementation in Node and a secure browser context (localhost works offline).
export async function sha256(value) {
  const bytes = typeof value==='string' ? new TextEncoder().encode(value) : value
  const ab=await globalThis.crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(ab),x=>x.toString(16).padStart(2,'0')).join('')
}
