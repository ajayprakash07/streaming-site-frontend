import { useEffect, useState, type FormEvent } from "react";
import {
  ApiClientError,
  fetchUsers,
  login,
  type AuthMe,
  type UserSummary,
} from "../api";

interface LoginPageProps {
  onSuccess: (user: AuthMe) => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [userId, setUserId] = useState<number>(1);
  const [pin, setPin] = useState<string>("");
  const [showPin, setShowPin] = useState<boolean>(false);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchUsers()
      .then((list) => {
        if (!active) return;
        setUsers(list);
        if (list.length > 0) setUserId(list[0].id);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "cannot reach api");
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!pin.trim()) {
      setError("pin required");
      return;
    }

    setSubmitting(true);
    try {
      const me = await login(userId, pin.trim());
      onSuccess(me);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setError("wrong pin");
      } else {
        setError(err instanceof Error ? err.message : "login failed");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-art">
        <div className="brand"><b className="brand-mark">S</b><span>screenroom</span></div>
        <div className="auth-quote">
          <div className="eyebrow">A place for good stories</div>
          <h1>Watch what<br />moves you.</h1>
          <p>Your own little corner for the films, moments, and stories worth keeping.</p>
        </div>
        <div className="auth-bottom">A SMALL SCREENING ROOM, OPEN TO YOU</div>
      </section>
      <section className="auth-form-side">
        <form className="auth-form" onSubmit={handleSubmit}>
        <div className="eyebrow">Welcome back</div>
        <h2>Sign in</h2>
        <p>Choose your profile and enter your PIN to continue.</p>
        {error && <div className="error-row">{error}</div>}
        <div className="field">
          <label htmlFor="user-id">Your profile</label>
          {loadingUsers ? (
            <div className="mono muted">loading</div>
          ) : users.length > 0 ? (
            <select
              id="user-id"
              className="select"
              value={userId}
              onChange={(e) => setUserId(Number(e.target.value))}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="user-id"
              type="number"
              min={1}
              max={5}
              className="input input-mono"
              value={userId}
              onChange={(e) => setUserId(Number(e.target.value))}
            />
          )}
        </div>

        <div className="field">
          <label htmlFor="pin">PIN</label>
          <div className="pin-wrap">
            <input
              id="pin"
              type={showPin ? "text" : "password"}
              className="input input-mono"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter your PIN"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="text-button"
              onClick={() => setShowPin((prev) => !prev)}
            >
              {showPin ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Signing in…" : "Continue"}
        </button>
        </form>
      </section>
    </main>
  );
}
