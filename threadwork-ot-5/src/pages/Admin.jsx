import { useCallback, useEffect, useState } from "react";
import { LogOut, Mail, MailOpen } from "lucide-react";
import { API_CONFIGURED, ApiError, apiFetch } from "../api/client.js";

const TOKEN_KEY = "threadwork_admin_token";
const STATUSES = ["pending", "confirmed", "cancelled"];

function Login({ onLogin }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { token } = await apiFetch("/api/admin/login", { method: "POST", body: { password } });
      sessionStorage.setItem(TOKEN_KEY, token);
      onLogin(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-login contact-form" onSubmit={submit}>
      <label>
        Staff password
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Checking..." : "Log in"}</button>
    </form>
  );
}

function Dashboard({ token, onLogout }) {
  const [tab, setTab] = useState("bookings");
  const [filter, setFilter] = useState("");
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [messages, setMessages] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams();
      if (filter) params.set("status", filter);
      if (upcomingOnly) params.set("upcoming", "1");
      const [b, m, s] = await Promise.all([
        apiFetch(`/api/admin/bookings?${params}`, { token }),
        apiFetch("/api/admin/messages", { token }),
        apiFetch("/api/admin/summary", { token }),
      ]);
      setBookings(b.bookings);
      setMessages(m.messages);
      setSummary(s);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) onLogout(); // token expired
      else setError(err.message);
    }
  }, [token, filter, upcomingOnly, onLogout]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    try {
      await apiFetch(`/api/admin/bookings/${id}`, { method: "PATCH", token, body: { status } });
      load();
    } catch (err) { setError(err.message); }
  };

  const toggleRead = async (m) => {
    try {
      await apiFetch(`/api/admin/messages/${m.id}`, { method: "PATCH", token, body: { isRead: !m.isRead } });
      load();
    } catch (err) { setError(err.message); }
  };

  return (
    <>
      <div className="admin-bar">
        <div className="admin-stats">
          <span><strong>{summary?.pending ?? "–"}</strong> pending</span>
          <span><strong>{summary?.upcomingConfirmed ?? "–"}</strong> upcoming confirmed</span>
          <span><strong>{summary?.unreadMessages ?? "–"}</strong> unread messages</span>
        </div>
        <button className="btn btn-ghost" onClick={onLogout}><LogOut size={16} /> Log out</button>
      </div>

      <div className="admin-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "bookings"} className={tab === "bookings" ? "on" : ""} onClick={() => setTab("bookings")}>Bookings</button>
        <button role="tab" aria-selected={tab === "messages"} className={tab === "messages" ? "on" : ""} onClick={() => setTab("messages")}>Messages</button>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {tab === "bookings" && (
        <>
          <div className="admin-filters">
            <label>
              Status
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">All</option>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="admin-check">
              <input type="checkbox" checked={upcomingOnly} onChange={(e) => setUpcomingOnly(e.target.checked)} />
              Upcoming only
            </label>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Ref</th><th>Client</th><th>Service</th><th>When</th><th>Notes</th><th>Status</th></tr>
              </thead>
              <tbody>
                {bookings.length === 0 && <tr><td colSpan={6}>No bookings match.</td></tr>}
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td>#{b.id}</td>
                    <td>{b.name}<br /><span className="muted">{b.email}<br />{b.phone}</span></td>
                    <td>{b.service}</td>
                    <td>{b.date}<br /><span className="muted">{b.time}</span></td>
                    <td className="muted">{b.notes || "–"}</td>
                    <td>
                      <select
                        className={"status status-" + b.status}
                        value={b.status}
                        onChange={(e) => setStatus(b.id, e.target.value)}
                        aria-label={`Status for booking ${b.id}`}
                      >
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "messages" && (
        <div className="admin-messages">
          {messages.length === 0 && <p>No messages yet.</p>}
          {messages.map((m) => (
            <div key={m.id} className={"admin-message" + (m.isRead ? "" : " unread")}>
              <div className="admin-message-head">
                <strong>{m.name}</strong> <span className="muted">{m.email} · {m.created_at} UTC</span>
                <button className="icon-btn" onClick={() => toggleRead(m)} aria-label={m.isRead ? "Mark as unread" : "Mark as read"}>
                  {m.isRead ? <MailOpen size={18} /> : <Mail size={18} />}
                </button>
              </div>
              <p>{m.message}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function Admin() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }, []);

  return (
    <section className="section page-top">
      <p className="kicker">Staff area</p>
      <h1>Bookings and messages</h1>
      {!API_CONFIGURED ? (
        <p>The backend is not connected to this build (VITE_API_URL is not set).</p>
      ) : token ? (
        <Dashboard token={token} onLogout={logout} />
      ) : (
        <Login onLogin={setToken} />
      )}
    </section>
  );
}
