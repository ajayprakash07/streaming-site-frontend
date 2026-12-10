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
    <main className="page">
      <div className="topbar">
        <div>
          <h1>
            sign <em>in.</em>
          </h1>
        </div>
        <span className="mono muted">5 user slots</span>
      </div>

      {error && <div className="error-row">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="user-id">user id</label>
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
                  {u.id} — {u.username.toLowerCase()}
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
          <label htmlFor="pin">pin</label>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", maxWidth: "420px" }}>
            <input
              id="pin"
              type={showPin ? "text" : "password"}
              className="input input-mono"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="enter pin"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="btn"
              onClick={() => setShowPin((prev) => !prev)}
            >
              {showPin ? "hide" : "show"}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "signing in" : "log in"}
        </button>
      </form>
    </main>
  );
}
