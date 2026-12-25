const STORAGE_KEY = "currentUser";

/**
 * Reads persisted login; clears storage if the server-issued session end time has passed.
 */
export function loadCurrentUser() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data.tokenExpiresAt === "number" && Date.now() > data.tokenExpiresAt) {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
  return data;
}

/** Persists user profile plus JWT metadata from {@code /api/auth/login} or {@code /api/auth/register}. */
export function saveSessionFromAuthResponse(result) {
  if (!result || !result.user) {
    return;
  }
  const payload = {
    ...result.user,
    token: result.token ?? null,
    tokenExpiresAt: result.tokenExpiresAt ?? null
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function clearSession() {
  window.localStorage.removeItem(STORAGE_KEY);
}
