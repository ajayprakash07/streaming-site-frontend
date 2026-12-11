import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { fetchMe, logout, type AuthMe } from "./api";
import { LoginPage } from "./pages/LoginPage";
import { HomePage } from "./pages/HomePage";
import { WatchPage } from "./pages/WatchPage";

export function App() {
  const [user, setUser] = useState<AuthMe | null>(null);
  const [checking, setChecking] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    fetchMe()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active ) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    await logout().catch(() => {});
    setUser(null);
  }

  if (checking) {
    return (
      <main className="page">
        <div className="state-line">loading</div>
      </main>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/" replace />
            ) : (
              <LoginPage onSuccess={(me) => setUser(me)} />
            )
          }
        />
        <Route
          path="/"
          element={
            user ? (
              <HomePage user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/watch/:id"
          element={
            user ? (
              <WatchPage user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
