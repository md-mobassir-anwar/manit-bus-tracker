import { useState, type FormEvent } from "react";
import type { DemoDriverUser } from "../../types";
import { demoDriverGoogleLogin, demoDriverLogin } from "../../services/api";

interface DriverLoginPageProps {
  onLoginSuccess: (user: DemoDriverUser) => void;
  onBackToMap: () => void;
}

export default function DriverLoginPage({
  onLoginSuccess,
  onBackToMap,
}: DriverLoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError("Please enter any email and password to continue in demo mode.");
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const user = await demoDriverLogin(email);
      setPassword(""); // Never retain password in memory
      onLoginSuccess(user);
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleDemo() {
    setError(null);
    setBusy(true);
    try {
      const user = await demoDriverGoogleLogin();
      setPassword("");
      onLoginSuccess(user);
    } catch {
      setError("Could not sign in with demo Google account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="driver-page">
      <div className="driver-card">
        <div className="driver-card-top">
          <div className="title">
            <h1>Driver Sign In</h1>
            <span className="chip">Demo login</span>
          </div>
          <p className="driver-note">
            Demo login only — no real authentication, backend, or password storage.
          </p>
        </div>

        <form className="driver-form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="driver.demo@manit.ac.in"
              autoComplete="email"
              disabled={busy}
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter any demo password"
              autoComplete="current-password"
              disabled={busy}
            />
          </label>

          {error && (
            <p className="driver-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Signing in…" : "Demo Sign In"}
          </button>
        </form>

        <div className="driver-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="btn-google"
          onClick={handleGoogleDemo}
          disabled={busy}
        >
          <span className="google-g" aria-hidden="true">
            G
          </span>
          <span>Sign in with Google</span>
        </button>

        <button type="button" className="btn-link" onClick={onBackToMap}>
          ← Back to Student Live Map
        </button>
      </div>
    </div>
  );
}
