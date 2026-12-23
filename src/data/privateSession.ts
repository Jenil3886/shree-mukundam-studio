// The server verifies identity first. Browser keys are cleanup boundaries, never credentials.
const scopeKey = 'studio-private-scope';
const draftPrefix = '["studio-estimate-builder",';
let active: string | undefined;
let legacyNotice = false;
export function legacyDraftNotice() {
  return legacyNotice
    ? 'Old browser drafts that could not be matched to this session were cleared for privacy. Saved estimates are unchanged.'
    : '';
}

export function sessionScope(user: {
  email: string;
  role: string;
  expiresAt: string;
  draftOwner?: string;
  memberId?: string;
  permissions?: readonly string[];
}) {
  return JSON.stringify([
    user.draftOwner,
    user.email,
    user.role,
    user.memberId,
    user.expiresAt,
    user.permissions?.slice().sort(),
  ]);
}

export function hasSessionStorageScope() {
  try {
    return !!sessionStorage.getItem(scopeKey);
  } catch {
    return false;
  }
}

function purgeTab() {
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('studio-payment-'))
      void paymentReplayKey(key).catch(() => {
        // Preserve the original receipt if the browser refuses the write.
      });
    if (
      key === scopeKey ||
      key === 'studio-package-filters' ||
      key.startsWith(draftPrefix)
    )
      sessionStorage.removeItem(key);
  }
}

function cleanLegacy(owner?: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(draftPrefix)) continue;
      try {
        const value = localStorage.getItem(key);
        if (
          owner &&
          JSON.parse(key)[1] === owner &&
          value &&
          !sessionStorage.getItem(key)
        )
          sessionStorage.setItem(key, value);
        else if (value && sessionStorage.getItem(key) !== value)
          legacyNotice = true;
      } catch {
        legacyNotice = true;
        // Unreadable legacy drafts must never become accessible to a later login.
      }
      localStorage.removeItem(key);
    }
  } catch {
    /* Storage may be blocked by browser policy. */
  }
}

export function clearPrivateSession() {
  active = undefined;
  try {
    purgeTab();
  } catch {
    /* Memory-only mode. */
  }
  cleanLegacy();
}

export function activateSession(user: Parameters<typeof sessionScope>[0]) {
  const scope = sessionScope(user);
  active = undefined;
  try {
    if (sessionStorage.getItem(scopeKey) !== scope) purgeTab();
    sessionStorage.setItem(scopeKey, scope);
    active = scope;
  } catch {
    /* The workspace also keeps unsaved work in memory. */
  }
  cleanLegacy(
    active && ['owner', 'manager'].includes(user.role)
      ? user.draftOwner
      : undefined,
  );
}

export function privateStorage() {
  if (!active || sessionStorage.getItem(scopeKey) !== active)
    throw new Error('Private session storage unavailable');
  return sessionStorage;
}

export function hasTabDrafts() {
  try {
    return Object.keys(privateStorage()).some((key) =>
      key.startsWith(draftPrefix),
    );
  } catch {
    return false;
  }
}

// Preserve opaque idempotency receipts across a lost payment response and login.
// The legacy lookup key contained an email. Never store the command itself.
export async function paymentReplayKey(oldKey: string) {
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(oldKey),
  );
  const key =
    'studio-replay-' +
    Array.from(new Uint8Array(hash), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('');
  const id = sessionStorage.getItem(oldKey);
  if (id) {
    sessionStorage.setItem(key, id);
    sessionStorage.removeItem(oldKey);
  }
  return key;
}
