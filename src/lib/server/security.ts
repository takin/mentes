// Signed cookies and PIN hashing using WebCrypto (available in Workers).
const enc = new TextEncoder();

function toHex(buf: ArrayBuffer | Uint8Array): string {
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function fromHex(hex: string): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(hex.length / 2);
	for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	return out;
}
export function equal(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

async function hmacKey(secret: string) {
	return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
		'sign'
	]);
}

export async function sign(value: string, secret: string): Promise<string> {
	const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(value));
	return `${value}.${toHex(sig)}`;
}

export async function unsign(token: string, secret: string): Promise<string | null> {
	const i = token.lastIndexOf('.');
	if (i < 0) return null;
	const value = token.slice(0, i);
	return equal(await sign(value, secret), token) ? value : null;
}

async function pbkdf2(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
	const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
		key,
		256
	);
	return toHex(bits);
}

export async function hashPin(pin: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	return `${toHex(salt)}:${await pbkdf2(pin, salt)}`;
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
	const [salt, hash] = stored.split(':');
	if (!salt || !hash) return false;
	return equal(await pbkdf2(pin, fromHex(salt)), hash);
}
