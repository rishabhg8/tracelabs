export function generateId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const TOKEN_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function generateToken(): string {
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    const idx = Math.floor(Math.random() * TOKEN_CHARS.length);
    out += TOKEN_CHARS[idx];
  }
  return out;
}
