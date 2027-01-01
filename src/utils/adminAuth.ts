const ADMIN_AUTH_KEY = 'gupta_medical_admin_auth_v1';

interface StoredAdminAuth {
  adminId: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function readStoredAuth(): StoredAdminAuth | null {
  try {
    const raw = localStorage.getItem(ADMIN_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAdminAuth>;
    if (
      typeof parsed.adminId !== 'string' ||
      !parsed.adminId.trim() ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.passwordHash !== 'string'
    ) {
      return null;
    }
    return {
      adminId: parsed.adminId,
      salt: parsed.salt,
      passwordHash: parsed.passwordHash,
      createdAt: Number(parsed.createdAt ?? 0),
    };
  } catch {
    return null;
  }
}

export function hasStoredAdminCredentials(): boolean {
  return readStoredAuth() !== null;
}

export function getStoredAdminId(): string {
  return readStoredAuth()?.adminId ?? '';
}

export async function createAdminCredentials(
  adminId: string,
  password: string,
): Promise<void> {
  const cleanId = adminId.trim();
  if (cleanId.length < 3) {
    throw new Error('Admin ID must be at least 3 characters.');
  }
  if (cleanId.length > 40) {
    throw new Error('Admin ID must be 40 characters or fewer.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const payload: StoredAdminAuth = {
    adminId: cleanId,
    salt,
    passwordHash,
    createdAt: Date.now(),
  };
  localStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify(payload));
}

export async function verifyAdminCredentials(
  adminId: string,
  password: string,
): Promise<boolean> {
  const stored = readStoredAuth();
  if (!stored) return false;
  const candidateHash = await hashPassword(password, stored.salt);
  return (
    adminId.trim().toLowerCase() === stored.adminId.toLowerCase() &&
    candidateHash === stored.passwordHash
  );
}

export function clearAdminCredentials(): void {
  try {
    localStorage.removeItem(ADMIN_AUTH_KEY);
  } catch {
    // Ignore storage errors
  }
}
