import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ActivationCodeForm from "./ActivationCodeForm";
import { authService } from "../services/authService";
import {
  afterLoginPath,
  getGoogleClientId,
  saveAuthSession,
} from "../lib/authSession";
import {
  isValidEmail,
  isValidPersonName,
  normalizeGePhone,
  passwordError,
} from "../utils/validate";
import type { AuthTab } from "../context/AuthModalContext";
import {
  TurnstileField,
  isTurnstileEnabled,
  useTurnstileTheme,
  type TurnstileInstance,
} from "../lib/turnstile";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            element: HTMLElement | null,
            options: { theme: string; size: string; width?: number },
          ) => void;
          cancel?: () => void;
        };
      };
    };
  }
}

const GOOGLE_BTN_WIDTH = 320;

export default function AuthPanel({
  tab,
  onTab,
}: {
  tab: AuthTab;
  onTab: (tab: AuthTab) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [needActivation, setNeedActivation] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileInstance | null>(null);
  const turnstileOn = isTurnstileEnabled();
  const turnstileTheme = useTurnstileTheme();
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const googleCbRef = useRef<(response: { credential: string }) => void>(() => {});

  const clearTurnstile = () => {
    setTurnstileToken("");
    turnstileRef.current?.reset();
  };

  useEffect(() => {
    setError("");
    setMessage("");
    setNeedActivation(false);
    setTurnstileToken("");
  }, [tab]);

  googleCbRef.current = async (response: { credential: string }) => {
    setError("");
    setLoading(true);
    try {
      const data = await authService.googleAuth({
        credential: response.credential,
      });
      saveAuthSession(data);
      window.location.href = afterLoginPath(data.user);
    } catch (err: any) {
      setError(err.response?.data?.message || "Google ავტორიზაცია ვერ მოხერხდა");
      setLoading(false);
    }
  };

  // Mount GIS once — never remount/clear on login↔register tab toggles (CLS + flash).
  useEffect(() => {
    const clientId = getGoogleClientId();
    if (!clientId) return;

    let cancelled = false;

    const mount = () => {
      if (cancelled) return;
      const node = googleBtnRef.current;
      if (!window.google?.accounts || !node) return;
      // Already painted — keep the iframe; recreating causes left-jump + ghost flash.
      if (node.childElementCount > 0) return;

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => googleCbRef.current(response),
        auto_select: false,
      });
      window.google.accounts.id.renderButton(node, {
        theme: "outline",
        size: "medium",
        width: GOOGLE_BTN_WIDTH,
      });
    };

    if (!document.getElementById("google-client-script")) {
      const script = document.createElement("script");
      script.id = "google-client-script";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = mount;
      document.body.appendChild(script);
    } else if (window.google?.accounts) {
      mount();
    } else {
      const existing = document.getElementById("google-client-script");
      existing?.addEventListener("load", mount);
      return () => {
        cancelled = true;
        existing?.removeEventListener("load", mount);
      };
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNeedActivation(false);
    if (!isValidEmail(email)) {
      setError("ელ-ფოსტა უნდა შეიცავდეს @-ს (მაგ: name@gmail.com).");
      return;
    }
    if (turnstileOn && !turnstileToken) {
      setError("გთხოვთ დაასრულოთ უსაფრთხოების შემოწმება.");
      return;
    }
    setLoading(true);
    try {
      const data = await authService.login({
        email,
        password,
        ...(turnstileToken ? { turnstileToken } : {}),
      });
      saveAuthSession(data);
      window.location.href = afterLoginPath(data.user);
    } catch (err: any) {
      const msg = err.response?.data?.message || "შეცდომა ავტორიზაციისას";
      setError(msg);
      setNeedActivation(msg.includes("გააქტიურ"));
      clearTurnstile();
      setLoading(false);
    }
  };

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!isValidPersonName(name) || !isValidPersonName(lastName)) {
      setError("სახელი და გვარი უნდა იყოს მინიმუმ 2 ასო, ციფრის გარეშე.");
      return;
    }
    if (!normalizeGePhone(phone)) {
      setError("მიუთითე სწორი ქართული მობილური: 599123456");
      return;
    }
    if (!isValidEmail(email)) {
      setError("ელ-ფოსტა უნდა შეიცავდეს @-ს.");
      return;
    }
    if (password !== confirmPassword) {
      setError("პაროლები არ ემთხვევა.");
      return;
    }
    const passErr = passwordError(password);
    if (passErr) {
      setError(passErr);
      return;
    }
    if (turnstileOn && !turnstileToken) {
      setError("გთხოვთ დაასრულოთ უსაფრთხოების შემოწმება.");
      return;
    }
    setLoading(true);
    try {
      const response = await authService.register({
        firstName: name,
        lastName,
        phone: normalizeGePhone(phone) || phone,
        name: `${name} ${lastName}`.trim(),
        email,
        password,
        ...(turnstileToken ? { turnstileToken } : {}),
      });
      if (response.token && response.user) {
        saveAuthSession(response);
        window.location.href = afterLoginPath(response.user);
        return;
      }
      setMessage(response.message || "რეგისტრაცია წარმატებულია.");
      clearTurnstile();
    } catch (err: any) {
      setError(err.response?.data?.message || "რეგისტრაციის შეცდომა.");
      clearTurnstile();
    } finally {
      setLoading(false);
    }
  };

  const showGoogle = Boolean(getGoogleClientId());

  return (
    <div className="auth-panel">
      <div className="auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "login"}
          className={tab === "login" ? "is-on" : ""}
          onClick={() => onTab("login")}
        >
          ავტორიზაცია
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "register"}
          className={tab === "register" ? "is-on" : ""}
          onClick={() => onTab("register")}
        >
          რეგისტრაცია
        </button>
      </div>

      {error && <p className="auth-alert is-err">{error}</p>}
      {message && <p className="auth-alert is-ok">{message}</p>}

      {/* Both panels stay mounted (no remount); inactive uses hidden/display:none — not visibility. */}
      <div className="auth-forms">
        <form
          className={`auth-form${tab === "login" ? " is-on" : " is-off"}`}
          onSubmit={login}
          hidden={tab !== "login"}
          aria-hidden={tab !== "login"}
          inert={tab !== "login" ? true : undefined}
        >
          <label>
            ელ-ფოსტა
            <input
              className="auth-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required={tab === "login"}
              tabIndex={tab === "login" ? undefined : -1}
              placeholder="name@gmail.com"
            />
          </label>
          <label>
            პაროლი
            <span className="auth-pass">
              <input
                className="auth-input"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={tab === "login"}
                tabIndex={tab === "login" ? undefined : -1}
                placeholder="********"
              />
              <button
                type="button"
                tabIndex={tab === "login" ? undefined : -1}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </span>
          </label>
          <Link
            className="auth-forgot"
            to="/forgot-password"
            tabIndex={tab === "login" ? undefined : -1}
          >
            დაგავიწყდა პაროლი?
          </Link>
          {turnstileOn && tab === "login" ? (
            <div className="auth-turnstile">
              <TurnstileField
                key={`login-${turnstileTheme}`}
                ref={turnstileRef}
                options={{ theme: turnstileTheme, size: "flexible" }}
                onSuccess={(token) => setTurnstileToken(token)}
                onExpire={() => setTurnstileToken("")}
                onError={() => setTurnstileToken("")}
              />
            </div>
          ) : null}
          <button
            type="submit"
            className="auth-button"
            disabled={loading || tab !== "login"}
            tabIndex={tab === "login" ? undefined : -1}
          >
            {loading && tab === "login" ? "იგზავნება..." : "შესვლა"}
          </button>
        </form>

        <form
          className={`auth-form${tab === "register" ? " is-on" : " is-off"}`}
          onSubmit={register}
          hidden={tab !== "register"}
          aria-hidden={tab !== "register"}
          inert={tab !== "register" ? true : undefined}
        >
          <div className="auth-split">
            <label>
              სახელი
              <input
                className="auth-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required={tab === "register"}
                tabIndex={tab === "register" ? undefined : -1}
                placeholder="ბექა"
              />
            </label>
            <label>
              გვარი
              <input
                className="auth-input"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required={tab === "register"}
                tabIndex={tab === "register" ? undefined : -1}
                placeholder="გრძელიშვილი"
              />
            </label>
          </div>
          <label>
            ტელეფონი
            <input
              className="auth-input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required={tab === "register"}
              tabIndex={tab === "register" ? undefined : -1}
              placeholder="599123456"
            />
            <small className="auth-hint">
              SMS კოდი არ მოდის. ნომერს შეკვეთისთვის ვინახავთ. დასტური მეილზე მოგივა.
            </small>
          </label>
          <label>
            ელ-ფოსტა
            <input
              className="auth-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required={tab === "register"}
              tabIndex={tab === "register" ? undefined : -1}
              placeholder="name@gmail.com"
            />
          </label>
          <div className="auth-split">
            <label>
              პაროლი
              <span className="auth-pass">
                <input
                  className="auth-input"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required={tab === "register"}
                  tabIndex={tab === "register" ? undefined : -1}
                  placeholder="********"
                />
                <button
                  type="button"
                  tabIndex={tab === "register" ? undefined : -1}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </span>
            </label>
            <label>
              გამეორება
              <span className="auth-pass">
                <input
                  className="auth-input"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required={tab === "register"}
                  tabIndex={tab === "register" ? undefined : -1}
                  placeholder="********"
                />
                <button
                  type="button"
                  tabIndex={tab === "register" ? undefined : -1}
                  onClick={() => setShowConfirm((v) => !v)}
                >
                  {showConfirm ? "🙈" : "👁️"}
                </button>
              </span>
            </label>
          </div>
          {turnstileOn && tab === "register" ? (
            <div className="auth-turnstile">
              <TurnstileField
                key={`register-${turnstileTheme}`}
                ref={turnstileRef}
                options={{ theme: turnstileTheme, size: "flexible" }}
                onSuccess={(token) => setTurnstileToken(token)}
                onExpire={() => setTurnstileToken("")}
                onError={() => setTurnstileToken("")}
              />
            </div>
          ) : null}
          <button
            type="submit"
            className="auth-button"
            disabled={loading || tab !== "register"}
            tabIndex={tab === "register" ? undefined : -1}
          >
            {loading && tab === "register" ? "რეგისტრაცია..." : "რეგისტრაცია"}
          </button>
        </form>
      </div>

      {needActivation && email && (
        <div className="auth-activate">
          <ActivationCodeForm email={email.trim().toLowerCase()} />
        </div>
      )}

      {showGoogle ? (
        <div className="auth-google-block">
          <div className="auth-or">
            <span>ან</span>
          </div>
          <div
            ref={googleBtnRef}
            className="auth-google"
            style={{ width: GOOGLE_BTN_WIDTH, maxWidth: "100%" }}
          />
        </div>
      ) : null}
    </div>
  );
}
