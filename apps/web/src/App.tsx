import { useEffect, useState } from "react";

type Role = "RECEPTION" | "DOCTOR" | "LAB" | "PHARMACY" | "MANAGEMENT";

const roles: Record<Role, { label: string; className: string; summary: string; tasks: string[] }> = {
  RECEPTION: {
    label: "Reception",
    className: "theme-reception",
    summary: "Register patients, create OP visits, and send patients to doctors.",
    tasks: ["Register patient", "Search patient", "Today's OP visits"],
  },
  DOCTOR: {
    label: "Doctor",
    className: "theme-doctor",
    summary: "See your queue, order lab tests, review reports, and prescribe medicines.",
    tasks: ["Waiting patients", "Reports ready", "Completed today"],
  },
  LAB: {
    label: "Lab",
    className: "theme-lab",
    summary: "Simple test flow: Waiting, Testing, Done.",
    tasks: ["Waiting tests", "Testing", "Done today"],
  },
  PHARMACY: {
    label: "Pharmacy",
    className: "theme-pharmacy",
    summary: "Verify prescriptions, dispense medicines, and complete visits.",
    tasks: ["Prescriptions waiting", "Dispensed today", "Search visit"],
  },
  MANAGEMENT: {
    label: "Management",
    className: "theme-management",
    summary: "View reports and export hospital data without opening the database.",
    tasks: ["Today", "This month", "Export Excel"],
  },
};

export default function App() {
  const [role, setRole] = useState<Role>("RECEPTION");
  const [apiStatus, setApiStatus] = useState("Checking API...");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const selected = roles[role];

  useEffect(() => {
    fetch("/api/health")
      .then((response) => (response.ok ? setApiStatus("API connected") : setApiStatus("API not ready")))
      .catch(() => setApiStatus("API offline"));
  }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setMessage("Logging in...");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      setMessage(response.ok ? `Welcome, ${data.user.displayName}` : data.error ?? "Login failed");
    } catch {
      setMessage("Cannot reach the hospital server.");
    }
  }

  return (
    <main className={`shell ${selected.className}`}>
      <header className="topbar">
        <div>
          <strong>Hospital Project</strong>
          <span>Offline patient-flow system</span>
        </div>
        <span className="status">{apiStatus}</span>
      </header>

      <section className="layout">
        <aside className="panel">
          <h1>Staff login</h1>
          <p>Use your individual hospital account. Department access is checked by the server.</p>
          <form onSubmit={login} className="form">
            <label>
              Username
              <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
            </label>
            <button type="submit">Log in</button>
          </form>
          {message && <p className="message">{message}</p>}

          <h2>Preview role screens</h2>
          <div className="role-grid">
            {(Object.keys(roles) as Role[]).map((item) => (
              <button
                key={item}
                type="button"
                className={item === role ? "role-button active" : "role-button"}
                onClick={() => setRole(item)}
              >
                {roles[item].label}
              </button>
            ))}
          </div>
          <p className="note">Preview only. Real access requires staff login.</p>
        </aside>

        <section className="panel workspace">
          <p className="eyebrow">{selected.label}</p>
          <h2>{selected.summary}</h2>
          <div className="cards">
            {selected.tasks.map((task) => (
              <article key={task} className="card">
                <h3>{task}</h3>
                <p>Module foundation ready for the next build milestone.</p>
                <button type="button">Open</button>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
