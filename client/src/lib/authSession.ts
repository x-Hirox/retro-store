const GOOGLE_CLIENT_ID = String(
  import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
).trim();

export function getGoogleClientId(): string {
  return GOOGLE_CLIENT_ID;
}

export function notifyAuthChanged() {
  try {
    window.dispatchEvent(new Event("rb-auth"));
  } catch {
    /* ignore */
  }
}

export function saveAuthSession(data: {
  token: string;
  user?: {
    id?: string;
    name?: string;
    email?: string;
    role?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    authProvider?: "local" | "google";
    isVerified?: boolean;
    emailVerified?: boolean;
  };
}): void {
  localStorage.setItem("token", data.token);
  if (data.user) {
    localStorage.setItem("user", JSON.stringify(data.user));
  }
  notifyAuthChanged();
}

/** Matches setup banner / after-login redirect: first + last + phone. */
export function isProfileComplete(user?: {
  firstName?: string;
  lastName?: string;
  phone?: string;
} | null): boolean {
  return Boolean(
    String(user?.firstName || "").trim() &&
      String(user?.lastName || "").trim() &&
      String(user?.phone || "").trim(),
  );
}

export function afterLoginPath(user?: {
  role?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}): string {
  return isProfileComplete(user) ? "/" : "/profile?setup=1";
}
