import { useState, type FormEvent } from "react";
import type { AuthUser } from "../../types";
import { staffLogin } from "../../services/api";

interface DriverLoginPageProps {
  notice?: string | null;
  onLoginSuccess: (user: AuthUser) => void;
  onBackToMap: () => void;
}

export default function DriverLoginPage({
  notice,
  onLoginSuccess,
  onBackToMap,
}: DriverLoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const user = await staffLogin(email, password, "driver");
      setPassword("");
      onLoginSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in. Please try again.");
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
          </div>
          <p className="driver-note">
            Sign in with the driver email and password added by an admin.
          </p>
          {notice && (
            <p className="driver-error" role="status" style={{ marginTop: 10 }}>
              {notice}
            </p>
          )}
        </div>

        <form className="driver-form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="driver@manit.ac.in"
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
              placeholder="Enter your password"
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
            {busy ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <button type="button" className="btn-link" onClick={onBackToMap}>
          ← Back to Student Live Map
        </button>
      </div>
    </div>
  );
}
