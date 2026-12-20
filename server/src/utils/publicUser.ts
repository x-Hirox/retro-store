import type { IUser } from "../models/User.js";
import { isAdminEmail } from "./security.js";

export function splitName(name?: string | null) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
  };
}

export function displayName(user: {
  firstName?: string;
  lastName?: string;
  name?: string;
}) {
  const joined = `${user.firstName || ""} ${user.lastName || ""}`.trim();
  return joined || user.name || "";
}

function isEmailLikeName(value: unknown, email?: string): boolean {
  const text = String(value || "").trim();
  if (!text) return true;
  const lower = text.toLowerCase();
  const mail = String(email || "")
    .trim()
    .toLowerCase();
  if (mail && lower === mail) return true;
  if (text.includes("@")) return true;
  if (/gmail|google/i.test(text)) return true;
  return false;
}

export function publicUser(user: IUser) {
  const role = isAdminEmail(user.email) ? "admin" : "customer";
  const fromName = splitName(
    isEmailLikeName(user.name, user.email) ? "" : user.name,
  );
  const firstName = !isEmailLikeName(user.firstName, user.email)
    ? String(user.firstName || "").trim()
    : fromName.firstName;
  const lastName = !isEmailLikeName(user.lastName, user.email)
    ? String(user.lastName || "").trim()
    : fromName.lastName;
  const joined = `${firstName} ${lastName}`.trim();
  const emailVerified = Boolean(user.isVerified);
  const authProvider =
    user.authProvider === "google" ? "google" : "local";
  return {
    id: user._id,
    email: user.email,
    // Keep email for identity when names are empty, but never as firstName
    name: joined || (!isEmailLikeName(user.name, user.email) ? user.name : "") || user.email,
    firstName,
    lastName,
    phone: user.phone || "",
    address: user.address || "",
    city: user.city || "",
    role,
    authProvider,
    // Keep isVerified for older clients; emailVerified is the canonical name
    isVerified: emailVerified,
    emailVerified,
    store_credit_balance: Math.max(0, Number(user.store_credit_balance) || 0),
  };
}
