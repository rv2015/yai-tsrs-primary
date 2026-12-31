// AES-GCM encryption for bank tokens and results. `who` ties each value to one person's storage.
const enc = new TextEncoder();
async function keyFor(secret) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('moneyscape bank data v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(secret, who, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(who) }, await keyFor(secret), enc.encode(JSON.stringify(value)));
  return { iv, data: new Uint8Array(data) };
}
export async function open(secret, who, box) {
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv, additionalData: enc.encode(who) }, await keyFor(secret), box.data);
  return JSON.parse(new TextDecoder().decode(data));
}
