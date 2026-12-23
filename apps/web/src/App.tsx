import { useEffect, useMemo, useState, type FormEvent } from "react";

type Role = "RECEPTION" | "DOCTOR" | "LAB" | "PHARMACY" | "MANAGEMENT";
type VisitStatus = "waiting_doctor" | "in_lab" | "report_ready" | "at_pharmacy" | "completed";
type LabStatus = "waiting" | "testing" | "done";
type ResultFlag = "Normal" | "High" | "Low";
type DateRange = "today" | "week" | "month" | "custom";

interface LabOrder {
  id: string;
  test: string;
  status: LabStatus;
  result: string;
  flag: ResultFlag;
  reportFileName?: string;
  reportFileUrl?: string;
}

interface PrescriptionItem {
  medicine: string;
  dosage: string;
  timing: string;
  days: number;
}

interface Patient {
  id: string;
  patientCode: string;
  visitCode: string;
  name: string;
  age: number;
  gender: string;
  phone: string;
  place: string;
  department: string;
  doctor: string;
  complaint: string;
  history: string;
  diagnosis: string;
  notes: string;
  status: VisitStatus;
  visitDate: string;
  time: string;
  labOrders: LabOrder[];
  prescription: PrescriptionItem[];
}

interface StaffUser {
  displayName: string;
  username?: string;
  role?: string;
}

const roles: Record<Role, { label: string; icon: string; className: string; headline: string; summary: string }> = {
  RECEPTION: {
    label: "Reception",
    icon: "🪪",
    className: "theme-reception",
    headline: "Sasya reception, at a glance.",
    summary: "Register OP patients, watch every queue, assign doctors, and print the Sasya OP slip from one dashboard.",
  },
  DOCTOR: {
    label: "Doctor",
    icon: "🩺",
    className: "theme-doctor",
    headline: "The queue, without the clutter.",
    summary: "Review the complaint, order tests, see reports, and prescribe from one clear screen.",
  },
  LAB: {
    label: "Lab",
    icon: "🧪",
    className: "theme-lab",
    headline: "Waiting. Testing. Done.",
    summary: "Only the patient, visit, and test needed for the job. Nothing extra to confuse the technician.",
  },
  PHARMACY: {
    label: "Pharmacy",
    icon: "💊",
    className: "theme-pharmacy",
    headline: "Verify the visit. Give the medicines.",
    summary: "A focused prescription checklist that completes the visit when dispensing is done.",
  },
  MANAGEMENT: {
    label: "Management",
    icon: "📊",
    className: "theme-management",
    headline: "Hospital activity, at a glance.",
    summary: "Filter visits and prepare Excel, CSV, or print/PDF reports without opening the database.",
  },
};


function printWithMode(mode: "print-slip" | "print-report" | "print-completed-slip") {
  document.body.classList.add(mode);
  const cleanup = () => document.body.classList.remove(mode);
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  window.setTimeout(cleanup, 1000);
}

const departments = ["General Medicine", "Paediatrics", "Gynaecology", "Orthopaedics"];
const doctorsByDepartment: Record<string, string[]> = {
  "General Medicine": ["Dr. Asha Rao", "Dr. Vikram Reddy"],
  Paediatrics: ["Dr. Meena Nair"],
  Gynaecology: ["Dr. Kavitha Menon"],
  Orthopaedics: ["Dr. Arjun Shetty"],
};
const labCatalog = ["CBC", "Fasting Blood Sugar", "HbA1c", "Serum Creatinine", "Lipid Profile", "Urine Routine", "ECG", "X-Ray Chest"];
const medicineCatalog = ["Paracetamol 500 mg", "Amoxicillin 500 mg", "Cetirizine 10 mg", "Omeprazole 20 mg", "Metformin 500 mg", "ORS Sachet"];

const statusLabels: Record<VisitStatus, string> = {
  waiting_doctor: "Waiting for doctor",
  in_lab: "In lab",
  report_ready: "Report ready",
  at_pharmacy: "At pharmacy",
  completed: "Completed",
};

function dateDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

const seedPatients: Patient[] = [
  {
    id: "p1", patientCode: "P-1001", visitCode: "V-5001", name: "Ramesh Kumar", age: 46, gender: "Male",
    phone: "98765 41001", place: "Kukatpally", department: "General Medicine", doctor: "Dr. Asha Rao",
    complaint: "Fever and body pain since yesterday", history: "No known allergy. BP checked at reception: 128/82.",
    diagnosis: "", notes: "", status: "waiting_doctor", visitDate: dateDaysAgo(0), time: "09:10",
    labOrders: [], prescription: [],
  },
  {
    id: "p2", patientCode: "P-1002", visitCode: "V-5002", name: "Sunitha Devi", age: 34, gender: "Female",
    phone: "98765 41002", place: "Miyapur", department: "Gynaecology", doctor: "Dr. Kavitha Menon",
    complaint: "Lower abdominal pain", history: "Last visit two months ago. No current medication recorded.",
    diagnosis: "Under evaluation", notes: "Review after lab report.", status: "in_lab", visitDate: dateDaysAgo(0), time: "09:25",
    labOrders: [
      { id: "l1", test: "CBC", status: "waiting", result: "", flag: "Normal" },
      { id: "l2", test: "Urine Routine", status: "testing", result: "", flag: "Normal" },
    ],
    prescription: [],
  },
  {
    id: "p3", patientCode: "P-1003", visitCode: "V-5003", name: "Imran Shaik", age: 58, gender: "Male",
    phone: "98765 41003", place: "Hafeezpet", department: "General Medicine", doctor: "Dr. Vikram Reddy",
    complaint: "Diabetes follow-up and tiredness", history: "Known diabetes. Takes Metformin regularly.",
    diagnosis: "Type 2 diabetes — review control", notes: "Discuss diet and repeat HbA1c in three months.",
    status: "report_ready", visitDate: dateDaysAgo(0), time: "09:40",
    labOrders: [
      { id: "l3", test: "Fasting Blood Sugar", status: "done", result: "146 mg/dL", flag: "High" },
      { id: "l4", test: "HbA1c", status: "done", result: "7.8%", flag: "High" },
    ],
    prescription: [{ medicine: "Metformin 500 mg", dosage: "1 tablet", timing: "Morning + Night", days: 30 }],
  },
  {
    id: "p4", patientCode: "P-1004", visitCode: "V-5004", name: "Ananya Rao", age: 9, gender: "Female",
    phone: "98765 41004", place: "Nizampet", department: "Paediatrics", doctor: "Dr. Meena Nair",
    complaint: "Cold, cough, and mild fever", history: "Vaccinations up to date. Weight 28 kg.",
    diagnosis: "Upper respiratory infection", notes: "Return if fever continues beyond two days.",
    status: "at_pharmacy", visitDate: dateDaysAgo(0), time: "10:05",
    labOrders: [],
    prescription: [
      { medicine: "Paracetamol 500 mg", dosage: "½ tablet", timing: "Morning + Night", days: 3 },
      { medicine: "Cetirizine 10 mg", dosage: "½ tablet", timing: "Night", days: 3 },
    ],
  },
  {
    id: "p5", patientCode: "P-1005", visitCode: "V-5005", name: "Lakshmi Prasanna", age: 67, gender: "Female",
    phone: "98765 41005", place: "Bachupally", department: "Orthopaedics", doctor: "Dr. Arjun Shetty",
    complaint: "Right knee pain while walking", history: "Pain increased over three weeks. No recent fall.",
    diagnosis: "Knee osteoarthritis — clinical review", notes: "Physiotherapy advice given.",
    status: "completed", visitDate: dateDaysAgo(0), time: "08:45",
    labOrders: [{ id: "l5", test: "X-Ray Chest", status: "done", result: "No acute finding", flag: "Normal" }],
    prescription: [{ medicine: "Paracetamol 500 mg", dosage: "1 tablet", timing: "Morning + Night", days: 5 }],
  },
  {
    id: "p6", patientCode: "P-1006", visitCode: "V-5006", name: "Suresh Babu", age: 52, gender: "Male",
    phone: "98765 41006", place: "Chandanagar", department: "General Medicine", doctor: "Dr. Asha Rao",
    complaint: "Acidity and burning sensation", history: "Symptoms after meals. No vomiting.",
    diagnosis: "Acid reflux", notes: "Avoid late heavy meals.", status: "completed", visitDate: dateDaysAgo(3), time: "11:15",
    labOrders: [], prescription: [{ medicine: "Omeprazole 20 mg", dosage: "1 capsule", timing: "Morning", days: 14 }],
  },
  {
    id: "p7", patientCode: "P-1007", visitCode: "V-5007", name: "Farhana Begum", age: 29, gender: "Female",
    phone: "98765 41007", place: "Lingampally", department: "General Medicine", doctor: "Dr. Vikram Reddy",
    complaint: "Sore throat and fever", history: "No known drug allergy.", diagnosis: "Tonsillitis", notes: "Warm fluids and rest.",
    status: "completed", visitDate: dateDaysAgo(12), time: "12:20", labOrders: [],
    prescription: [{ medicine: "Amoxicillin 500 mg", dosage: "1 capsule", timing: "Morning + Afternoon + Night", days: 5 }],
  },
  {
    id: "p8", patientCode: "P-1008", visitCode: "V-5008", name: "Kiran Reddy", age: 41, gender: "Male",
    phone: "98765 41008", place: "Pragathi Nagar", department: "General Medicine", doctor: "Dr. Asha Rao",
    complaint: "Routine health check", history: "Family history of diabetes.", diagnosis: "", notes: "",
    status: "waiting_doctor", visitDate: dateDaysAgo(0), time: "10:30", labOrders: [], prescription: [],
  },
];

function downloadFile(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export default function App() {
  const [role, setRole] = useState<Role>("RECEPTION");
  const [patients, setPatients] = useState<Patient[]>(() => {
    try {
      const saved = window.localStorage.getItem("sasya-patient-flow-v2");
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length ? parsed : seedPatients;
    } catch {
      return seedPatients;
    }
  });
  const [selectedPatientId, setSelectedPatientId] = useState("p1");
  const [notice, setNotice] = useState("Sample frontend preview is ready. Try the full patient flow across the role screens.");
  const [apiStatus, setApiStatus] = useState("Checking API…");
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginMessage, setLoginMessage] = useState("");

  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId) ?? patients[0];

  useEffect(() => {
    try { window.localStorage.setItem("sasya-patient-flow-v2", JSON.stringify(patients)); } catch { /* PDF may exceed browser storage; keep working in memory. */ }
  }, [patients]);
  const selectedRole = roles[role];

  useEffect(() => {
    fetch("/api/health")
      .then((response) => setApiStatus(response.ok ? "API connected" : "API not ready"))
      .catch(() => setApiStatus("API offline"));
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        setStaffUser(data.user);
      })
      .catch(() => undefined)
      .finally(() => setAuthLoading(false));
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginMessage("Logging in…");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setLoginMessage(data.error ?? "Login failed");
        return;
      }
      setStaffUser(data.user);
      setPassword("");
      setLoginMessage(`Welcome, ${data.user.displayName}`);
    } catch {
      setLoginMessage("Cannot reach the hospital server.");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
    setStaffUser(null);
    setRole("RECEPTION");
    setLoginMessage("Logged out.");
  }

  function updatePatient(id: string, updater: (patient: Patient) => Patient) {
    setPatients((current) => current.map((patient) => (patient.id === id ? updater(patient) : patient)));
  }

  const counts = useMemo(
    () => ({
      waiting: patients.filter((patient) => patient.status === "waiting_doctor").length,
      lab: patients.filter((patient) => patient.status === "in_lab").length,
      reports: patients.filter((patient) => patient.status === "report_ready").length,
      pharmacy: patients.filter((patient) => patient.status === "at_pharmacy").length,
      completed: patients.filter((patient) => patient.status === "completed").length,
    }),
    [patients],
  );

  useEffect(() => {
    if (!staffUser) return;
    if (staffUser.role === "ADMIN") {
      setRole("RECEPTION");
      return;
    }
    if (staffUser.role && staffUser.role in roles) setRole(staffUser.role as Role);
  }, [staffUser]);

  if (authLoading) {
    return (
      <main className="login-page theme-reception">
        <section className="login-card" aria-label="Loading Sasya hospital system">
          <span className="brand-mark large" aria-hidden="true">S</span>
          <p className="eyebrow">Sasya Multispecialty Hospital</p>
          <h1>Opening your dashboard…</h1>
          <p>Checking your staff session on the hospital server.</p>
        </section>
      </main>
    );
  }

  if (!staffUser) {
    return (
      <main className="login-page theme-reception">
        <section className="login-card" aria-label="Sasya staff login">
          <span className="brand-mark large" aria-hidden="true">S</span>
          <p className="eyebrow">Sasya Multispecialty Hospital</p>
          <h1>Staff login</h1>
          <p className="login-copy">Enter your username and password. Your credentials decide your dashboard — Reception, Doctor, Lab, Pharmacy, or Management.</p>
          <form className="login-page-form" onSubmit={login}>
            <label>
              Username
              <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" placeholder="Your staff username" required autoFocus />
            </label>
            <label>
              Password
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="Your password" required />
            </label>
            <button type="submit" className="button primary full">Open my dashboard →</button>
          </form>
          {loginMessage && <p className="form-message" role="status">{loginMessage}</p>}
          <div className="login-departments" aria-label="Dashboards opened by staff credentials">
            <span>🪪 Reception</span><span>🩺 Doctor</span><span>🧪 Lab</span><span>💊 Pharmacy</span><span>📊 Management</span>
          </div>
          <p className="login-note"><span className={`api-pill ${apiStatus === "API connected" ? "online" : ""}`}>● {apiStatus}</span></p>
        </section>
      </main>
    );
  }

  return (
    <main className={`shell ${selectedRole.className}`}>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Sasya Multispecialty Hospital home">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>
            <strong>Sasya</strong>
            <small>Multispecialty Hospital</small>
          </span>
        </a>
        <div className="topbar-actions">
          <span className={`api-pill ${apiStatus === "API connected" ? "online" : ""}`}>
            <span aria-hidden="true">●</span> {apiStatus}
          </span>
          <span className="staff-chip">👤 {staffUser.displayName} · {staffUser.role}</span>
          <button type="button" className="button secondary" onClick={logout}>Log out</button>
        </div>
      </header>

      {false && <section className="page-heading" id="top">
        <div>
          <p className="eyebrow">Sasya Multispecialty Hospital</p>
          <h1>{selectedRole.label}</h1>
          <p>{selectedRole.summary}</p>
        </div>
        <div className="page-heading-meta" aria-label="Dashboard status">
          <span>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
          <span>Sample data</span>
        </div>
      </section>}

      <div className="notice" role="status" aria-live="polite">{notice}</div>

      <section className="workspace" aria-label={`${selectedRole.label} workspace`}>
        {role === "RECEPTION" && (
          <Reception
            staffName={staffUser.displayName}
            patients={patients}
            selectedPatient={selectedPatient}
            onSelect={setSelectedPatientId}
            onAdd={(patient) => {
              setPatients((current) => [patient, ...current]);
              setSelectedPatientId(patient.id);
              setNotice(`${patient.name} registered as ${patient.patientCode} · ${patient.visitCode}. Sent to ${patient.doctor}.`);
            }}
          />
        )}
        {role === "DOCTOR" && (
          <Doctor
            staffName={staffUser.displayName}
            patients={patients}
            selectedPatient={selectedPatient}
            onSelect={setSelectedPatientId}
            updatePatient={updatePatient}
            setNotice={setNotice}
          />
        )}
        {role === "LAB" && <Lab staffName={staffUser.displayName} patients={patients} updatePatient={updatePatient} setNotice={setNotice} />}
        {role === "PHARMACY" && <Pharmacy staffName={staffUser.displayName} patients={patients} updatePatient={updatePatient} setNotice={setNotice} />}
        {role === "MANAGEMENT" && <Management staffName={staffUser.displayName} patients={patients} setNotice={setNotice} />}
      </section>

      <footer>
        <span>Sasya Multispecialty Hospital · Local-first by design</span>
        <span>Sample patients only — do not enter real patient data in this preview.</span>
      </footer>
    </main>
  );
}

function roleCount(role: Role, counts: Record<string, number>, patients: Patient[]) {
  if (role === "RECEPTION") return `${patients.filter((patient) => patient.visitDate === dateDaysAgo(0)).length} today`;
  if (role === "DOCTOR") return `${counts.waiting + counts.reports} action`;
  if (role === "LAB") return `${counts.lab} in lab`;
  if (role === "PHARMACY") return `${counts.pharmacy} waiting`;
  return `${counts.completed} completed`;
}

function StatusBadge({ status }: { status: VisitStatus }) {
  return <span className={`badge status-${status}`}>{statusLabels[status]}</span>;
}

function PatientLine({ patient }: { patient: Patient }) {
  return (
    <>
      <strong>{patient.name}</strong>
      <span>{patient.patientCode} · {patient.visitCode} · {patient.age} yrs · {patient.gender}</span>
      <span>{patient.department} · {patient.doctor} · {patient.time}</span>
    </>
  );
}

function Reception({
  staffName,
  patients,
  selectedPatient,
  onSelect,
  onAdd,
}: {
  staffName: string;
  patients: Patient[];
  selectedPatient: Patient;
  onSelect: (id: string) => void;
  onAdd: (patient: Patient) => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState<"overview" | "add-patient" | "patients" | "doctor-queues" | "print-slip">("overview");
  const [form, setForm] = useState({
    name: "", age: "", gender: "Female", phone: "", place: "", department: departments[0],
    doctor: doctorsByDepartment[departments[0]][0], complaint: "",
  });

  const todayPatients = patients.filter((patient) => patient.visitDate === dateDaysAgo(0));
  const dashboardCounts = {
    today: todayPatients.length,
    waiting: todayPatients.filter((patient) => patient.status === "waiting_doctor").length,
    lab: todayPatients.filter((patient) => patient.status === "in_lab").length,
    reports: todayPatients.filter((patient) => patient.status === "report_ready").length,
    pharmacy: todayPatients.filter((patient) => patient.status === "at_pharmacy").length,
    completed: todayPatients.filter((patient) => patient.status === "completed").length,
  };
  const doctorQueues = Object.values(doctorsByDepartment).flat().map((doctor) => ({
    doctor,
    waiting: todayPatients.filter((patient) => patient.doctor === doctor && patient.status === "waiting_doctor").length,
    total: todayPatients.filter((patient) => patient.doctor === doctor).length,
  }));

  const filtered = todayPatients.filter((patient) => {
    const text = `${patient.name} ${patient.patientCode} ${patient.visitCode} ${patient.phone} ${patient.place}`.toLowerCase();
    return text.includes(search.toLowerCase()) && (statusFilter === "all" || patient.status === statusFilter);
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextNumber = Math.max(...patients.map((patient) => Number(patient.patientCode.replace("P-", ""))), 1000) + 1;
    const now = new Date();
    onAdd({
      id: `p${Date.now()}`,
      patientCode: `P-${nextNumber}`,
      visitCode: `V-${nextNumber + 4000}`,
      name: form.name.trim(),
      age: Number(form.age),
      gender: form.gender,
      phone: form.phone.trim(),
      place: form.place.trim(),
      department: form.department,
      doctor: form.doctor,
      complaint: form.complaint.trim(),
      history: "New OP registration. Doctor to add clinical history.",
      diagnosis: "",
      notes: "",
      status: "waiting_doctor",
      visitDate: dateDaysAgo(0),
      time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }),
      labOrders: [],
      prescription: [],
    });
    setForm({ ...form, name: "", age: "", phone: "", place: "", complaint: "" });
    setView("print-slip");
  }

  const navItems = [
    { id: "overview", icon: "▦", label: "Overview", detail: `${dashboardCounts.today} today` },
    { id: "add-patient", icon: "+", label: "Add Patient", detail: "New OP visit" },
    { id: "patients", icon: "☰", label: "Patient Details", detail: `${dashboardCounts.today} records` },
    { id: "doctor-queues", icon: "◷", label: "Doctor Queues", detail: `${dashboardCounts.waiting} waiting` },
    { id: "print-slip", icon: "⎙", label: "Print OP Slip", detail: selectedPatient.patientCode },
  ] as const;

  return (
    <div className="reception-app">
      <aside className="reception-sidebar" aria-label="Reception menu">
        <div className="sidebar-heading">
          <span aria-hidden="true">🪪</span>
          <div><strong>{staffName}</strong><small>Receptionist · Sasya OP desk</small></div>
        </div>
        <nav>
          {navItems.map((item) => (
            <button key={item.id} type="button" className={view === item.id ? "active" : ""} onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span><strong>{item.label}</strong><small>{item.detail}</small></span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <strong>Today</strong>
          <span>{dashboardCounts.waiting} waiting for doctor</span>
          <span>{dashboardCounts.completed} completed</span>
        </div>
      </aside>

      <div className="reception-main">
        {view === "overview" && (
          <div className="overview-page">
            <header className="overview-header">
              <div>
                <p className="eyebrow">Welcome, {staffName}</p>
                <h2>Today at Sasya</h2>
                <p>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · OP registration and patient flow</p>
              </div>
              <button type="button" className="button primary" onClick={() => setView("add-patient")}>+ Add Patient</button>
            </header>

            <section className="overview-kpis" aria-label="Today's patient counts">
              <button type="button" onClick={() => setView("patients")}><span>Today&apos;s OP</span><strong>{dashboardCounts.today}</strong><small>All registrations</small></button>
              <button type="button" onClick={() => setView("doctor-queues")}><span>Waiting for doctor</span><strong>{dashboardCounts.waiting}</strong><small>Needs consultation</small></button>
              <button type="button" onClick={() => setView("patients")}><span>In lab</span><strong>{dashboardCounts.lab}</strong><small>Tests in progress</small></button>
              <button type="button" onClick={() => setView("patients")}><span>Reports ready</span><strong>{dashboardCounts.reports}</strong><small>Doctor review</small></button>
              <button type="button" onClick={() => setView("patients")}><span>At pharmacy</span><strong>{dashboardCounts.pharmacy}</strong><small>Medicine dispensing</small></button>
              <button type="button" onClick={() => setView("patients")}><span>Completed</span><strong>{dashboardCounts.completed}</strong><small>Visits finished</small></button>
            </section>

            <div className="overview-columns">
              <section className="panel overview-list-panel">
                <div className="section-heading">
                  <div><p className="eyebrow">Next patients</p><h2>Waiting for doctor</h2></div>
                  <button type="button" className="text-button" onClick={() => setView("doctor-queues")}>View queues →</button>
                </div>
                <div className="overview-patient-list">
                  {todayPatients.filter((patient) => patient.status === "waiting_doctor").map((patient) => (
                    <button key={patient.id} type="button" onClick={() => { onSelect(patient.id); setView("patients"); }}>
                      <span className="queue-token">{patient.visitCode.replace("V-", "")}</span>
                      <span className="overview-patient-main"><strong>{patient.name}</strong><small>{patient.patientCode} · {patient.age} yrs · {patient.gender} · {patient.time}</small></span>
                      <span className="overview-patient-doctor"><strong>{patient.doctor}</strong><small>{patient.department}</small></span>
                    </button>
                  ))}
                  {dashboardCounts.waiting === 0 && <p className="empty">No patients are waiting for a doctor.</p>}
                </div>
              </section>

              <section className="panel overview-list-panel">
                <div className="section-heading">
                  <div><p className="eyebrow">Doctors</p><h2>Queue summary</h2></div>
                  <span className="count">{dashboardCounts.waiting} waiting</span>
                </div>
                <div className="doctor-summary-list">
                  {doctorQueues.map((item) => (
                    <button key={item.doctor} type="button" onClick={() => setView("doctor-queues")}>
                      <span><strong>{item.doctor}</strong><small>{item.total} patients today</small></span>
                      <span className={item.waiting ? "queue-count active" : "queue-count"}>{item.waiting}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <section className="panel patient-flow-panel" aria-label="Patient flow summary">
              <div><p className="eyebrow">Patient flow</p><h2>Where patients are now</h2></div>
              <ol>
                <li><span>Reception</span><strong>{dashboardCounts.today}</strong></li>
                <li><span>Doctor</span><strong>{dashboardCounts.waiting + dashboardCounts.reports}</strong></li>
                <li><span>Lab</span><strong>{dashboardCounts.lab}</strong></li>
                <li><span>Pharmacy</span><strong>{dashboardCounts.pharmacy}</strong></li>
                <li><span>Completed</span><strong>{dashboardCounts.completed}</strong></li>
              </ol>
            </section>
          </div>
        )}

        {view === "add-patient" && (
          <div className="reception-single">
      <section className="panel">
        <div className="section-heading">
          <div><p className="eyebrow">New OP visit</p><h2>Register patient</h2></div>
          <span className="step">Step 1</span>
        </div>
        <form className="form-grid" onSubmit={submit}>
          <label className="wide">Patient name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" /></label>
          <label>Age<input required min="0" max="120" type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></label>
          <label>Gender
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option>Female</option><option>Male</option><option>Other</option>
            </select>
          </label>
          <label>Phone<input required inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Mobile number" /></label>
          <label>Place<input required value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} placeholder="Village / area" /></label>
          <label>Department
            <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value, doctor: doctorsByDepartment[e.target.value][0] })}>
              {departments.map((department) => <option key={department}>{department}</option>)}
            </select>
          </label>
          <label>Doctor
            <select value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })}>
              {doctorsByDepartment[form.department].map((doctor) => <option key={doctor}>{doctor}</option>)}
            </select>
          </label>
          <label className="wide">Complaint<textarea required rows={3} value={form.complaint} onChange={(e) => setForm({ ...form, complaint: e.target.value })} placeholder="Why has the patient come today?" /></label>
          <button className="button primary wide" type="submit">Register & send to doctor →</button>
        </form>
      </section>
          </div>
        )}

        {view === "patients" && (
          <div className="patient-details-layout">
      <section className="panel">
        <div className="section-heading">
          <div><p className="eyebrow">Today&apos;s OP</p><h2>Patient details</h2></div>
          <span className="count">{filtered.length}</span>
        </div>
        <div className="toolbar">
          <label className="search">Search<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, ID, phone, place" /></label>
          <label>Status
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="patient-list">
          {filtered.map((patient) => (
            <button key={patient.id} type="button" className={`patient-card ${patient.id === selectedPatient.id ? "selected" : ""}`} onClick={() => onSelect(patient.id)}>
              <span className="patient-main"><PatientLine patient={patient} /></span>
              <StatusBadge status={patient.status} />
            </button>
          ))}
          {filtered.length === 0 && <p className="empty">No patients match this search.</p>}
        </div>
      </section>
            <section className="panel patient-detail-card" aria-label="Selected patient details">
              <div className="section-heading">
                <div><p className="eyebrow">Selected patient</p><h2>{selectedPatient.name}</h2></div>
                <StatusBadge status={selectedPatient.status} />
              </div>
              <dl className="detail-grid">
                <div><dt>Patient ID</dt><dd>{selectedPatient.patientCode}</dd></div>
                <div><dt>Visit ID</dt><dd>{selectedPatient.visitCode}</dd></div>
                <div><dt>Age / Gender</dt><dd>{selectedPatient.age} / {selectedPatient.gender}</dd></div>
                <div><dt>Phone</dt><dd>{selectedPatient.phone}</dd></div>
                <div><dt>Place</dt><dd>{selectedPatient.place}</dd></div>
                <div><dt>Time</dt><dd>{selectedPatient.time}</dd></div>
                <div><dt>Department</dt><dd>{selectedPatient.department}</dd></div>
                <div><dt>Doctor</dt><dd>{selectedPatient.doctor}</dd></div>
              </dl>
              <div className="complaint-box"><strong>Complaint</strong><p>{selectedPatient.complaint}</p></div>
              <section className="visit-reports" aria-label="Complete visit reports">
                <div className="visit-reports-heading">
                  <div><p className="eyebrow">Patient reports</p><h3>Doctor, lab & pharmacy details</h3></div>
                  <StatusBadge status={selectedPatient.status} />
                </div>
                <article className="visit-report-card">
                  <h4>🩺 Doctor report</h4>
                  <dl>
                    <div><dt>Doctor</dt><dd>{selectedPatient.doctor} · {selectedPatient.department}</dd></div>
                    <div><dt>Diagnosis</dt><dd>{selectedPatient.diagnosis || "Not entered yet"}</dd></div>
                    <div><dt>Consultation notes</dt><dd>{selectedPatient.notes || "No notes entered"}</dd></div>
                    <div><dt>History</dt><dd>{selectedPatient.history || "No history entered"}</dd></div>
                  </dl>
                </article>
                <article className="visit-report-card">
                  <h4>🧪 Lab reports</h4>
                  {selectedPatient.labOrders.length ? selectedPatient.labOrders.map((order) => (
                    <div className="visit-report-row" key={order.id}>
                      <span><strong>{order.test}</strong><small>{order.status === "done" ? `${order.result} · ${order.flag}` : `Status: ${order.status}`}</small></span>
                      {order.reportFileUrl ? <a className="button secondary" href={order.reportFileUrl} target="_blank" rel="noreferrer">Open PDF</a> : <span className="report-missing">No PDF uploaded</span>}
                      {order.reportFileName && <small className="report-file-name">{order.reportFileName}</small>}
                    </div>
                  )) : <p className="empty">No lab tests ordered for this visit.</p>}
                </article>
                <article className="visit-report-card">
                  <h4>💊 Pharmacy report</h4>
                  <p className="pharmacy-report-status">{selectedPatient.status === "completed" ? "✅ Medicines given · Visit completed" : selectedPatient.status === "at_pharmacy" ? "⏳ Prescription waiting at pharmacy" : "Prescription not sent to pharmacy yet"}</p>
                  {selectedPatient.prescription.length ? selectedPatient.prescription.map((item, index) => (
                    <div className="visit-report-row" key={`${item.medicine}-${index}`}>
                      <span><strong>{item.medicine}</strong><small>{item.dosage} · {item.timing} · {item.days} day(s)</small></span>
                      <span>{selectedPatient.status === "completed" ? "Given" : "Pending"}</span>
                    </div>
                  )) : <p className="empty">No medicines prescribed yet.</p>}
                </article>
              </section>
              {selectedPatient.status === "completed" && (
                <section className="completed-slip-wrap" aria-label="Completed patient output slip">
                  <div className="completed-slip-card">
                    <header className="completed-slip-head">
                      <div><strong>Sasya</strong><small>Multispecialty Hospital</small></div>
                      <div><strong>OP Visit Summary</strong><small>Completed patient output slip</small></div>
                    </header>
                    <div className="completed-slip-meta">
                      <span>Patient ID: <strong>{selectedPatient.patientCode}</strong></span>
                      <span>Visit ID: <strong>{selectedPatient.visitCode}</strong></span>
                      <span>Date: <strong>{selectedPatient.visitDate}</strong></span>
                      <span>Time: <strong>{selectedPatient.time}</strong></span>
                    </div>
                    <dl className="completed-slip-patient">
                      <div><dt>Patient</dt><dd>{selectedPatient.name}</dd></div>
                      <div><dt>Age / Gender</dt><dd>{selectedPatient.age} / {selectedPatient.gender}</dd></div>
                      <div><dt>Place</dt><dd>{selectedPatient.place}</dd></div>
                      <div><dt>Phone</dt><dd>{selectedPatient.phone}</dd></div>
                      <div><dt>Department</dt><dd>{selectedPatient.department}</dd></div>
                      <div><dt>Doctor</dt><dd>{selectedPatient.doctor}</dd></div>
                    </dl>
                    <section><h4>Complaint & Diagnosis</h4><p><strong>Complaint:</strong> {selectedPatient.complaint}</p><p><strong>Diagnosis:</strong> {selectedPatient.diagnosis || "—"}</p><p><strong>Advice:</strong> {selectedPatient.notes || "—"}</p></section>
                    <section><h4>Lab Reports</h4>{selectedPatient.labOrders.length ? selectedPatient.labOrders.map((order) => <p key={order.id}><strong>{order.test}:</strong> {order.result || order.status} {order.flag ? `· ${order.flag}` : ""}{order.reportFileName ? ` · PDF: ${order.reportFileName}` : ""}</p>) : <p>No lab tests.</p>}</section>
                    <section><h4>Medicines Given</h4>{selectedPatient.prescription.length ? selectedPatient.prescription.map((item, index) => <p key={`${item.medicine}-${index}`}><strong>{item.medicine}</strong> · {item.dosage} · {item.timing} · {item.days} day(s)</p>) : <p>No medicines.</p>}</section>
                    <footer><span>Status: <strong>Completed ✓</strong></span><span>Doctor signature: __________________</span></footer>
                    <p className="completed-slip-note">Please keep this slip for your next visit. Get well soon.</p>
                  </div>
                  <button type="button" className="button primary full" onClick={() => printWithMode("print-completed-slip")}>Print completed patient slip</button>
                </section>
              )}
              <div className="action-buttons">
                <button type="button" className="button primary" onClick={() => setView("print-slip")}>Print OP Slip</button>
                <button type="button" className="button secondary" onClick={() => setView("add-patient")}>+ Add Another Patient</button>
              </div>
            </section>
          </div>
        )}

        {view === "doctor-queues" && (
          <section className="panel">
            <div className="section-heading">
              <div><p className="eyebrow">Doctor queues</p><h2>Patients waiting by doctor</h2></div>
              <span className="count">{dashboardCounts.waiting} waiting</span>
            </div>
            <div className="doctor-queue-detail-grid">
              {doctorQueues.map((item) => {
                const waitingPatients = todayPatients.filter((patient) => patient.doctor === item.doctor && patient.status === "waiting_doctor");
                return (
                  <article key={item.doctor} className="doctor-queue-detail">
                    <div><strong>{item.doctor}</strong><span>{item.waiting} waiting · {item.total} today</span></div>
                    {waitingPatients.length ? waitingPatients.map((patient) => (
                      <button key={patient.id} type="button" onClick={() => { onSelect(patient.id); setView("patients"); }}>
                        <span>{patient.name}</span><small>{patient.patientCode} · {patient.time}</small>
                      </button>
                    )) : <p>No patients waiting.</p>}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {view === "print-slip" && (
          <div className="print-slip-layout">
            <section className="panel print-slip-intro">
              <p className="eyebrow">OP slip</p>
              <h2>Ready to print</h2>
              <p>{selectedPatient.name} is assigned to {selectedPatient.doctor} in {selectedPatient.department}. Print the slip and give it to the patient.</p>
              <div className="action-buttons">
                <button type="button" className="button primary" onClick={() => setView("add-patient")}>+ Add Another Patient</button>
                <button type="button" className="button secondary" onClick={() => setView("patients")}>Patient Details</button>
              </div>
            </section>
      <aside className="panel slip" aria-label="OP slip preview">
        <p className="eyebrow">OP slip preview</p>
        <div className="slip-card">
          <div className="slip-head">
            <div><strong>Sasya</strong><small>Multispecialty Hospital</small></div>
            <span>OP Visit</span>
          </div>
          <dl>
            <div><dt>Patient</dt><dd>{selectedPatient.name}</dd></div>
            <div><dt>Patient ID</dt><dd>{selectedPatient.patientCode}</dd></div>
            <div><dt>Visit ID</dt><dd>{selectedPatient.visitCode}</dd></div>
            <div><dt>Age / Gender</dt><dd>{selectedPatient.age} / {selectedPatient.gender}</dd></div>
            <div><dt>Department</dt><dd>{selectedPatient.department}</dd></div>
            <div><dt>Doctor</dt><dd>{selectedPatient.doctor}</dd></div>
            <div><dt>Date</dt><dd>{new Date(`${selectedPatient.visitDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</dd></div>
            <div><dt>Time</dt><dd>{selectedPatient.time}</dd></div>
            <div><dt>Token</dt><dd>{selectedPatient.visitCode.replace("V-", "")}</dd></div>
            <div><dt>Place</dt><dd>{selectedPatient.place}</dd></div>
            <div><dt>Phone</dt><dd>{selectedPatient.phone}</dd></div>
          </dl>
          <p className="slip-note">Please wait for your name to be called.</p>
        </div>
        <button type="button" className="button secondary full" onClick={() => printWithMode("print-slip")}>Print OP slip</button>
      </aside>
          </div>
        )}
      </div>
    </div>
  );
}


function DepartmentShell({
  staffName, roleLabel, icon, navItems, view, setView, noteTitle, noteLines, children,
}: {
  staffName: string;
  roleLabel: string;
  icon: string;
  navItems: readonly { id: string; icon: string; label: string; detail: string }[];
  view: string;
  setView: (view: never) => void;
  noteTitle: string;
  noteLines: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="reception-app department-app">
      <aside className="reception-sidebar" aria-label={`${roleLabel} menu`}>
        <div className="sidebar-heading">
          <span aria-hidden="true">{icon}</span>
          <div><strong>{staffName}</strong><small>{roleLabel} · Sasya Hospital</small></div>
        </div>
        <nav>
          {navItems.map((item) => (
            <button key={item.id} type="button" className={view === item.id ? "active" : ""} onClick={() => setView(item.id as never)} aria-current={view === item.id ? "page" : undefined}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span><strong>{item.label}</strong><small>{item.detail}</small></span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <strong>{noteTitle}</strong>
          {noteLines.map((line) => <span key={line}>{line}</span>)}
        </div>
      </aside>
      <div className="reception-main">{children}</div>
    </div>
  );
}

function DepartmentOverview({
  staffName, title, subtitle, actionLabel, onAction, kpis, leftTitle, leftItems, rightTitle, rightItems,
}: {
  staffName: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  onAction: () => void;
  kpis: { label: string; value: number; detail: string; onClick: () => void }[];
  leftTitle: string;
  leftItems: { label: string; detail: string; value: string; onClick: () => void }[];
  rightTitle: string;
  rightItems: { label: string; detail: string; value: string; onClick: () => void }[];
}) {
  return (
    <div className="overview-page">
      <header className="overview-header">
        <div>
          <p className="eyebrow">Welcome, {staffName}</p>
          <h2>{title}</h2>
          <p>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {subtitle}</p>
        </div>
        <button type="button" className="button primary" onClick={onAction}>{actionLabel}</button>
      </header>
      <section className="overview-kpis department-kpis" aria-label={`${title} counts`}>
        {kpis.map((item) => (
          <button key={item.label} type="button" onClick={item.onClick}>
            <span>{item.label}</span><strong>{item.value}</strong><small>{item.detail}</small>
          </button>
        ))}
      </section>
      <div className="overview-columns">
        {[
          { title: leftTitle, items: leftItems },
          { title: rightTitle, items: rightItems },
        ].map((section) => (
          <section className="panel overview-list-panel" key={section.title}>
            <div className="section-heading"><div><p className="eyebrow">Today</p><h2>{section.title}</h2></div></div>
            <div className="management-flow-list department-overview-list">
              {section.items.map((item) => (
                <button key={`${item.label}-${item.detail}`} type="button" onClick={item.onClick}>
                  <span><strong>{item.label}</strong><small>{item.detail}</small></span>
                  <strong>{item.value}</strong>
                </button>
              ))}
              {section.items.length === 0 && <p className="empty">Nothing waiting here.</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Doctor({
  staffName,
  patients,
  selectedPatient,
  onSelect,
  updatePatient,
  setNotice,
}: {
  staffName: string;
  patients: Patient[];
  selectedPatient: Patient;
  onSelect: (id: string) => void;
  updatePatient: (id: string, updater: (patient: Patient) => Patient) => void;
  setNotice: (message: string) => void;
}) {
  const [view, setView] = useState<"overview" | "queue" | "consultation" | "reports">("overview");
  const [queueFilter, setQueueFilter] = useState<"action" | "all" | VisitStatus>("action");
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [sentConfirmation, setSentConfirmation] = useState<{ title: string; message: string; detail: string } | null>(null);
  const [draftPrescription, setDraftPrescription] = useState<PrescriptionItem[]>([
    { medicine: medicineCatalog[0], dosage: "1 tablet", timing: "Morning + Night", days: 3 },
  ]);

  const queue = patients.filter((patient) => {
    if (queueFilter === "all") return true;
    if (queueFilter === "action") return patient.status === "waiting_doctor" || patient.status === "report_ready";
    return patient.status === queueFilter;
  });

  function moveToNextPatient() {
    const next = patients.find((patient) => patient.id !== selectedPatient.id && (patient.status === "waiting_doctor" || patient.status === "report_ready"));
    window.setTimeout(() => {
      setSentConfirmation(null);
      setSelectedTests([]);
      setDraftPrescription([{ medicine: medicineCatalog[0], dosage: "1 tablet", timing: "Morning + Night", days: 3 }]);
      if (next) {
        onSelect(next.id);
        setView("consultation");
        setNotice(`Next patient: ${next.name} · ${next.visitCode}.`);
      } else {
        setQueueFilter("action");
        setView("queue");
        setNotice("No upcoming patients waiting for doctor action.");
      }
    }, 1700);
  }

  function toggleTest(test: string) {
    setSelectedTests((current) => current.includes(test) ? current.filter((item) => item !== test) : [...current, test]);
  }

  function sendToLab() {
    if (selectedTests.length === 0) {
      setNotice("Select at least one lab test before sending the patient to lab.");
      return;
    }
    updatePatient(selectedPatient.id, (patient) => ({
      ...patient,
      status: "in_lab",
      labOrders: [
        ...patient.labOrders,
        ...selectedTests.map((test, index) => ({
          id: `l${Date.now()}-${index}`, test, status: "waiting" as LabStatus, result: "", flag: "Normal" as ResultFlag,
        })),
      ],
    }));
    setNotice(`${selectedPatient.name} sent to lab for ${selectedTests.join(", ")}.`);
    setSentConfirmation({ title: "Sent to Lab", message: `${selectedPatient.name} · ${selectedPatient.visitCode}`, detail: `${selectedTests.join(", ")} · Opening next patient…` });
    setSelectedTests([]);
    moveToNextPatient();
  }

  function sendToPharmacy() {
    const items = draftPrescription.filter((item) => item.medicine && item.dosage && item.days > 0);
    if (items.length === 0) {
      setNotice("Add at least one medicine before sending the prescription to pharmacy.");
      return;
    }
    updatePatient(selectedPatient.id, (patient) => ({ ...patient, status: "at_pharmacy", prescription: items }));
    setNotice(`Prescription for ${selectedPatient.name} sent to pharmacy.`);
    setSentConfirmation({ title: "Prescription sent to Pharmacy", message: `${selectedPatient.name} · ${selectedPatient.visitCode}`, detail: `${items.length} medicine(s) · ${items.map((item) => item.medicine).join(", ")} · Opening next patient…` });
    moveToNextPatient();
  }

  const doctorCounts = {
    waiting: patients.filter((patient) => patient.status === "waiting_doctor").length,
    reports: patients.filter((patient) => patient.status === "report_ready").length,
    lab: patients.filter((patient) => patient.status === "in_lab").length,
    pharmacy: patients.filter((patient) => patient.status === "at_pharmacy").length,
    completed: patients.filter((patient) => patient.status === "completed").length,
    action: patients.filter((patient) => patient.status === "waiting_doctor" || patient.status === "report_ready").length,
  };
  const doctorNav = [
    { id: "overview", icon: "▦", label: "Overview", detail: `${doctorCounts.action} need action` },
    { id: "queue", icon: "☰", label: "Patient Queue", detail: `${doctorCounts.waiting} waiting` },
    { id: "consultation", icon: "🩺", label: "Consultation", detail: selectedPatient.name },
    { id: "reports", icon: "🧪", label: "Lab Reports", detail: `${doctorCounts.reports} ready` },
  ] as const;

  return (
    <DepartmentShell staffName={staffName} roleLabel="Doctor" icon="🩺" navItems={doctorNav} view={view} setView={setView} noteTitle="Doctor today" noteLines={[`${doctorCounts.waiting} waiting for consultation`, `${doctorCounts.reports} reports ready`, `${doctorCounts.completed} completed`]}>
      {view === "overview" && (
        <DepartmentOverview
          staffName={staffName}
          title="Doctor overview"
          subtitle="Consultations, lab reports, and prescriptions"
          actionLabel="Open patient queue"
          onAction={() => setView("queue")}
          kpis={[
            { label: "Needs action", value: doctorCounts.action, detail: "Waiting + reports", onClick: () => setView("queue") },
            { label: "Waiting", value: doctorCounts.waiting, detail: "For consultation", onClick: () => { setQueueFilter("waiting_doctor"); setView("queue"); } },
            { label: "In lab", value: doctorCounts.lab, detail: "Tests running", onClick: () => setView("reports") },
            { label: "Reports ready", value: doctorCounts.reports, detail: "Review now", onClick: () => { setQueueFilter("report_ready"); setView("reports"); } },
            { label: "At pharmacy", value: doctorCounts.pharmacy, detail: "Dispensing", onClick: () => setView("queue") },
            { label: "Completed", value: doctorCounts.completed, detail: "Visits finished", onClick: () => { setQueueFilter("all"); setView("queue"); } },
          ]}
          leftTitle="Next patients"
          leftItems={patients.filter((patient) => patient.status === "waiting_doctor").map((patient) => ({ label: patient.name, detail: `${patient.patientCode} · ${patient.complaint}`, value: patient.time, onClick: () => { onSelect(patient.id); setView("consultation"); } }))}
          rightTitle="Reports ready"
          rightItems={patients.filter((patient) => patient.status === "report_ready").map((patient) => ({ label: patient.name, detail: patient.labOrders.map((order) => order.test).join(", ") || "Lab report", value: "Review", onClick: () => { onSelect(patient.id); setView("consultation"); } }))}
        />
      )}
      {(view === "queue" || view === "reports") && (
    <div className="grid doctor-grid department-single-grid">
      <section className="panel">
        <div className="section-heading"><div><p className="eyebrow">Doctor queue</p><h2>Patients</h2></div><span className="count">{queue.length}</span></div>
        <div className="segmented" aria-label="Queue filter">
          <button type="button" className={queueFilter === "action" ? "active" : ""} onClick={() => setQueueFilter("action")}>Needs action</button>
          <button type="button" className={queueFilter === "waiting_doctor" ? "active" : ""} onClick={() => setQueueFilter("waiting_doctor")}>Waiting</button>
          <button type="button" className={queueFilter === "report_ready" ? "active" : ""} onClick={() => setQueueFilter("report_ready")}>Reports</button>
          <button type="button" className={queueFilter === "all" ? "active" : ""} onClick={() => setQueueFilter("all")}>All</button>
        </div>
        <div className="patient-list">
          {queue.map((patient) => (
            <button key={patient.id} type="button" className={`patient-card ${patient.id === selectedPatient.id ? "selected" : ""}`} onClick={() => { onSelect(patient.id); setView("consultation"); }}>
              <span className="patient-main"><PatientLine patient={patient} /><span>{patient.complaint}</span></span>
              <StatusBadge status={patient.status} />
            </button>
          ))}
          {queue.length === 0 && <p className="empty">No patients in this queue.</p>}
        </div>
      </section>
    </div>
      )}
      {view === "consultation" && (
    <div className="grid doctor-grid department-single-grid">
      <section className="panel">
        <div className="patient-title">
          <div><p className="eyebrow">{selectedPatient.patientCode} · {selectedPatient.visitCode}</p><h2>{selectedPatient.name}</h2></div>
          <StatusBadge status={selectedPatient.status} />
        </div>
        <div className="fact-grid">
          <div><span>Age / Gender</span><strong>{selectedPatient.age} · {selectedPatient.gender}</strong></div>
          <div><span>Place</span><strong>{selectedPatient.place}</strong></div>
          <div><span>Department</span><strong>{selectedPatient.department}</strong></div>
          <div><span>Doctor</span><strong>{selectedPatient.doctor}</strong></div>
        </div>
        <div className="clinical-note"><strong>Complaint</strong><p>{selectedPatient.complaint}</p></div>
        <div className="clinical-note"><strong>History summary</strong><p>{selectedPatient.history}</p></div>

        {selectedPatient.labOrders.length > 0 && (
          <div className="report-box">
            <h3>Lab reports</h3>
            {selectedPatient.labOrders.map((order) => (
              <div className="report-row" key={order.id}>
                <span>{order.test}</span>
                <span className="report-result-actions"><strong>{order.status === "done" ? `${order.result} · ${order.flag}` : order.status}</strong>{order.reportFileUrl && <a href={order.reportFileUrl} target="_blank" rel="noreferrer">Open lab PDF</a>}</span>
              </div>
            ))}
          </div>
        )}

        <div className="form-grid">
          <label className="wide">Diagnosis
            <input value={selectedPatient.diagnosis} onChange={(e) => updatePatient(selectedPatient.id, (patient) => ({ ...patient, diagnosis: e.target.value }))} placeholder="Doctor diagnosis" />
          </label>
          <label className="wide">Consultation notes
            <textarea rows={3} value={selectedPatient.notes} onChange={(e) => updatePatient(selectedPatient.id, (patient) => ({ ...patient, notes: e.target.value }))} placeholder="Advice, follow-up, warnings…" />
          </label>
        </div>

        <h3 className="subheading">Order lab tests</h3>
        <div className="check-grid">
          {labCatalog.map((test) => (
            <label key={test} className="check-card">
              <input type="checkbox" checked={selectedTests.includes(test)} onChange={() => toggleTest(test)} />
              <span>{test}</span>
            </label>
          ))}
        </div>
        <button type="button" className="button primary" onClick={sendToLab}>Send selected tests to lab →</button>

        <h3 className="subheading">Prescription builder</h3>
        <div className="prescription-editor">
          {draftPrescription.map((item, index) => (
            <div className="prescription-row" key={index}>
              <label>Medicine
                <select value={item.medicine} onChange={(e) => setDraftPrescription((rows) => rows.map((row, i) => i === index ? { ...row, medicine: e.target.value } : row))}>
                  {medicineCatalog.map((medicine) => <option key={medicine}>{medicine}</option>)}
                </select>
              </label>
              <label>Dosage<input value={item.dosage} onChange={(e) => setDraftPrescription((rows) => rows.map((row, i) => i === index ? { ...row, dosage: e.target.value } : row))} /></label>
              <label>Timing
                <select value={item.timing} onChange={(e) => setDraftPrescription((rows) => rows.map((row, i) => i === index ? { ...row, timing: e.target.value } : row))}>
                  <option>Morning</option><option>Night</option><option>Morning + Night</option><option>Morning + Afternoon + Night</option><option>After food</option>
                </select>
              </label>
              <label>Days<input type="number" min="1" max="90" value={item.days} onChange={(e) => setDraftPrescription((rows) => rows.map((row, i) => i === index ? { ...row, days: Number(e.target.value) } : row))} /></label>
              <button type="button" className="button ghost" aria-label={`Remove medicine ${index + 1}`} onClick={() => setDraftPrescription((rows) => rows.filter((_, i) => i !== index))}>Remove</button>
            </div>
          ))}
        </div>
        <div className="action-row">
          <button type="button" className="button secondary" onClick={() => setDraftPrescription((rows) => [...rows, { medicine: medicineCatalog[0], dosage: "1 tablet", timing: "Morning + Night", days: 3 }])}>+ Add medicine</button>
          <button type="button" className="button primary" onClick={sendToPharmacy}>Send prescription to pharmacy →</button>
        </div>
        {sentConfirmation && sentConfirmation.message.includes(selectedPatient.visitCode) && (
          <div className="sent-confirmation" role="status" aria-live="polite">
            <span className="sent-confirmation-icon" aria-hidden="true">✓</span>
            <span><strong>{sentConfirmation.title}</strong><small>{sentConfirmation.message}</small><small>{sentConfirmation.detail}</small></span>
          </div>
        )}
      </section>
    </div>
      )}
    </DepartmentShell>
  );
}

function Lab({
  staffName,
  patients,
  updatePatient,
  setNotice,
}: {
  staffName: string;
  patients: Patient[];
  updatePatient: (id: string, updater: (patient: Patient) => Patient) => void;
  setNotice: (message: string) => void;
}) {
  const [view, setView] = useState<"overview" | "waiting" | "testing" | "done" | "result">("overview");
  const orders = patients.flatMap((patient) => patient.labOrders.map((order) => ({ patient, order })));
  const [selectedOrderId, setSelectedOrderId] = useState(orders.find(({ order }) => order.status !== "done")?.order.id ?? "");
  const selected = orders.find(({ order }) => order.id === selectedOrderId) ?? orders[0];

  function uploadReportPdf(file: File | undefined) {
    if (!file || !selected) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setNotice("Please choose a PDF lab report.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setNotice("PDF is too large for this preview. Please upload a PDF below 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const reportFileUrl = typeof reader.result === "string" ? reader.result : "";
      changeOrder(selected.patient.id, selected.order.id, { reportFileName: file.name, reportFileUrl });
      setNotice(`${file.name} uploaded for ${selected.order.test}. Doctor and Reception can now open it.`);
    };
    reader.onerror = () => setNotice("Could not read this PDF. Please try again.");
    reader.readAsDataURL(file);
  }

  function changeOrder(patientId: string, orderId: string, patch: Partial<LabOrder>) {
    updatePatient(patientId, (patient) => {
      const labOrders = patient.labOrders.map((order) => order.id === orderId ? { ...order, ...patch } : order);
      const allDone = labOrders.length > 0 && labOrders.every((order) => order.status === "done");
      return { ...patient, labOrders, status: allDone ? "report_ready" : "in_lab" };
    });
  }

  const columns: { status: LabStatus; title: string; icon: string }[] = [
    { status: "waiting", title: "Waiting", icon: "⏳" },
    { status: "testing", title: "Testing", icon: "🧪" },
    { status: "done", title: "Done", icon: "✅" },
  ];

  const labCounts = {
    waiting: orders.filter(({ order }) => order.status === "waiting").length,
    testing: orders.filter(({ order }) => order.status === "testing").length,
    done: orders.filter(({ order }) => order.status === "done").length,
    patients: new Set(orders.map(({ patient }) => patient.id)).size,
  };
  const labNav = [
    { id: "overview", icon: "▦", label: "Overview", detail: `${orders.length} tests` },
    { id: "waiting", icon: "⏳", label: "Waiting Tests", detail: `${labCounts.waiting} waiting` },
    { id: "testing", icon: "🧪", label: "Testing", detail: `${labCounts.testing} in progress` },
    { id: "result", icon: "✎", label: "Enter Result", detail: selected?.order.test || "Select a test" },
    { id: "done", icon: "✅", label: "Completed", detail: `${labCounts.done} sent to doctor` },
  ] as const;
  const visibleColumns = columns.filter((column) => view === "waiting" ? column.status === "waiting" : view === "testing" ? column.status === "testing" : view === "done" ? column.status === "done" : true);

  return (
    <DepartmentShell staffName={staffName} roleLabel="Lab Technician" icon="🧪" navItems={labNav} view={view} setView={setView} noteTitle="Lab today" noteLines={[`${labCounts.waiting} waiting`, `${labCounts.testing} testing`, `${labCounts.done} completed`]}>
      {view === "overview" && (
        <DepartmentOverview
          staffName={staffName}
          title="Lab overview"
          subtitle="Simple test flow: waiting, testing, done"
          actionLabel="Open waiting tests"
          onAction={() => setView("waiting")}
          kpis={[
            { label: "Total tests", value: orders.length, detail: "All lab orders", onClick: () => setView("waiting") },
            { label: "Waiting", value: labCounts.waiting, detail: "Start testing", onClick: () => setView("waiting") },
            { label: "Testing", value: labCounts.testing, detail: "In progress", onClick: () => setView("testing") },
            { label: "Done", value: labCounts.done, detail: "Sent to doctor", onClick: () => setView("done") },
            { label: "Patients", value: labCounts.patients, detail: "With lab orders", onClick: () => setView("waiting") },
            { label: "Pending", value: labCounts.waiting + labCounts.testing, detail: "Not completed", onClick: () => setView("waiting") },
          ]}
          leftTitle="Waiting tests"
          leftItems={orders.filter(({ order }) => order.status === "waiting").map(({ patient, order }) => ({ label: order.test, detail: `${patient.name} · ${patient.patientCode}`, value: "Start", onClick: () => { setSelectedOrderId(order.id); setView("result"); } }))}
          rightTitle="Testing now"
          rightItems={orders.filter(({ order }) => order.status === "testing").map(({ patient, order }) => ({ label: order.test, detail: `${patient.name} · ${patient.patientCode}`, value: "Result", onClick: () => { setSelectedOrderId(order.id); setView("result"); } }))}
        />
      )}
      {view !== "overview" && (
    <div className={view === "result" ? "grid lab-grid department-single-grid" : "grid lab-grid"}>
      {view !== "result" && <section className="panel wide-panel">
        <div className="section-heading"><div><p className="eyebrow">Simple lab flow</p><h2>Tests by stage</h2></div><span className="count">{orders.length}</span></div>
        <div className="lab-columns">
          {visibleColumns.map((column) => (
            <div className="lab-column" key={column.status}>
              <h3><span aria-hidden="true">{column.icon}</span> {column.title}</h3>
              {orders.filter(({ order }) => order.status === column.status).map(({ patient, order }) => (
                <button key={order.id} type="button" className={`lab-card ${selected?.order.id === order.id ? "selected" : ""}`} onClick={() => { setSelectedOrderId(order.id); setView("result"); }}>
                  <strong>{order.test}</strong>
                  <span>{patient.name}</span>
                  <span>{patient.patientCode} · {patient.visitCode}</span>
                  <span>{patient.age} yrs · {patient.gender} · {patient.department}</span>
                  {order.status === "done" && <span>{order.result} · {order.flag}</span>}
                </button>
              ))}
              {orders.every(({ order }) => order.status !== column.status) && <p className="empty">Nothing here.</p>}
            </div>
          ))}
        </div>
      </section>}

      <aside className="panel">
        <p className="eyebrow">Selected test</p>
        {selected ? (
          <>
            <h2>{selected.order.test}</h2>
            <div className="fact-grid single">
              <div><span>Patient</span><strong>{selected.patient.name}</strong></div>
              <div><span>Patient / Visit ID</span><strong>{selected.patient.patientCode} · {selected.patient.visitCode}</strong></div>
              <div><span>Age / Gender</span><strong>{selected.patient.age} · {selected.patient.gender}</strong></div>
              <div><span>Doctor</span><strong>{selected.patient.doctor}</strong></div>
            </div>
            {selected.order.status === "waiting" && (
              <button type="button" className="button primary full" onClick={() => {
                changeOrder(selected.patient.id, selected.order.id, { status: "testing" });
                setNotice(`${selected.order.test} for ${selected.patient.name} moved to Testing.`);
              }}>Start testing</button>
            )}
            {selected.order.status !== "done" && (
              <div className="form-grid one">
                <label>Result value
                  <input value={selected.order.result} onChange={(e) => changeOrder(selected.patient.id, selected.order.id, { result: e.target.value })} placeholder="Example: 120 mg/dL" />
                </label>
                <fieldset>
                  <legend>Result level</legend>
                  <div className="segmented">
                    {(["Normal", "High", "Low"] as ResultFlag[]).map((flag) => (
                      <button key={flag} type="button" className={selected.order.flag === flag ? "active" : ""} onClick={() => changeOrder(selected.patient.id, selected.order.id, { flag })}>{flag}</button>
                    ))}
                  </div>
                </fieldset>
                <div className="lab-upload-box">
                  <strong>Lab report PDF</strong>
                  <p>{selected.order.reportFileName ? `Uploaded: ${selected.order.reportFileName}` : "Upload the signed lab report PDF for doctor and reception."}</p>
                  <label className="button secondary upload-button">
                    {selected.order.reportFileName ? "Replace PDF" : "Upload lab PDF"}
                    <input type="file" accept="application/pdf,.pdf" onChange={(e) => uploadReportPdf(e.target.files?.[0])} />
                  </label>
                  {selected.order.reportFileUrl && <a className="text-button" href={selected.order.reportFileUrl} target="_blank" rel="noreferrer">Open uploaded PDF</a>}
                </div>
                <button type="button" className="button primary full" onClick={() => {
                  if (!selected.order.result.trim()) {
                    setNotice("Enter the result value before saving.");
                    return;
                  }
                  changeOrder(selected.patient.id, selected.order.id, { status: "done" });
                  setNotice(`${selected.order.test} result saved and sent to ${selected.patient.doctor}.`);
                }}>Save & send to doctor ✓</button>
              </div>
            )}
            {selected.order.status === "done" && (
              <>
                <p className="success-box">✅ Result sent: {selected.order.result} · {selected.order.flag}</p>
                <div className="lab-upload-box">
                  <strong>Lab report PDF</strong>
                  <p>{selected.order.reportFileName ? `Uploaded: ${selected.order.reportFileName}` : "No PDF uploaded yet."}</p>
                  <label className="button secondary upload-button">
                    {selected.order.reportFileName ? "Replace PDF" : "Upload lab PDF"}
                    <input type="file" accept="application/pdf,.pdf" onChange={(e) => uploadReportPdf(e.target.files?.[0])} />
                  </label>
                  {selected.order.reportFileUrl && <a className="text-button" href={selected.order.reportFileUrl} target="_blank" rel="noreferrer">Open uploaded PDF</a>}
                </div>
              </>
            )}
          </>
        ) : <p className="empty">No lab tests yet.</p>}
      </aside>
    </div>
      )}
    </DepartmentShell>
  );
}

function Pharmacy({
  staffName,
  patients,
  updatePatient,
  setNotice,
}: {
  staffName: string;
  patients: Patient[];
  updatePatient: (id: string, updater: (patient: Patient) => Patient) => void;
  setNotice: (message: string) => void;
}) {
  const [view, setView] = useState<"overview" | "waiting" | "dispense" | "completed">("overview");
  const queue = patients.filter((patient) => patient.status === "at_pharmacy" || patient.status === "completed");
  const [selectedId, setSelectedId] = useState(queue.find((patient) => patient.status === "at_pharmacy")?.id ?? queue[0]?.id ?? "");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const selected = queue.find((patient) => patient.id === selectedId) ?? queue[0];
  const allChecked = selected
    ? checked[`${selected.id}-verify`] && selected.prescription.every((_, index) => checked[`${selected.id}-${index}`])
    : false;

  const pharmacyCounts = {
    waiting: queue.filter((patient) => patient.status === "at_pharmacy").length,
    completed: queue.filter((patient) => patient.status === "completed").length,
    medicines: queue.filter((patient) => patient.status === "at_pharmacy").reduce((sum, patient) => sum + patient.prescription.length, 0),
    doctors: new Set(queue.map((patient) => patient.doctor)).size,
  };
  const pharmacyNav = [
    { id: "overview", icon: "▦", label: "Overview", detail: `${pharmacyCounts.waiting} waiting` },
    { id: "waiting", icon: "💊", label: "Waiting Prescriptions", detail: `${pharmacyCounts.waiting} patients` },
    { id: "dispense", icon: "✓", label: "Dispense Medicines", detail: selected?.name || "Select patient" },
    { id: "completed", icon: "✅", label: "Completed", detail: `${pharmacyCounts.completed} visits` },
  ] as const;
  const visibleQueue = queue.filter((patient) => view === "completed" ? patient.status === "completed" : patient.status === "at_pharmacy");

  return (
    <DepartmentShell staffName={staffName} roleLabel="Pharmacy" icon="💊" navItems={pharmacyNav} view={view} setView={setView} noteTitle="Pharmacy today" noteLines={[`${pharmacyCounts.waiting} waiting prescriptions`, `${pharmacyCounts.medicines} medicines to give`, `${pharmacyCounts.completed} completed`]}>
      {view === "overview" && (
        <DepartmentOverview
          staffName={staffName}
          title="Pharmacy overview"
          subtitle="Verify patient, give medicines, complete visit"
          actionLabel="Open waiting prescriptions"
          onAction={() => setView("waiting")}
          kpis={[
            { label: "Waiting", value: pharmacyCounts.waiting, detail: "Prescriptions", onClick: () => setView("waiting") },
            { label: "Medicines", value: pharmacyCounts.medicines, detail: "To dispense", onClick: () => setView("waiting") },
            { label: "Completed", value: pharmacyCounts.completed, detail: "Visits finished", onClick: () => setView("completed") },
            { label: "Doctors", value: pharmacyCounts.doctors, detail: "Prescriptions from", onClick: () => setView("waiting") },
            { label: "Total queue", value: queue.length, detail: "Waiting + completed", onClick: () => setView("waiting") },
            { label: "Pending", value: pharmacyCounts.waiting, detail: "Need dispensing", onClick: () => setView("dispense") },
          ]}
          leftTitle="Waiting prescriptions"
          leftItems={queue.filter((patient) => patient.status === "at_pharmacy").map((patient) => ({ label: patient.name, detail: `${patient.patientCode} · ${patient.prescription.length} medicine(s)`, value: "Dispense", onClick: () => { setSelectedId(patient.id); setView("dispense"); } }))}
          rightTitle="Completed visits"
          rightItems={queue.filter((patient) => patient.status === "completed").map((patient) => ({ label: patient.name, detail: `${patient.patientCode} · ${patient.visitCode}`, value: "Done", onClick: () => { setSelectedId(patient.id); setView("completed"); } }))}
        />
      )}
      {view !== "overview" && (
    <div className={view === "dispense" ? "grid pharmacy-grid department-single-grid" : "grid pharmacy-grid"}>
      {view !== "dispense" && <section className="panel">
        <div className="section-heading"><div><p className="eyebrow">Prescription queue</p><h2>Pharmacy</h2></div><span className="count">{queue.filter((patient) => patient.status === "at_pharmacy").length} waiting</span></div>
        <div className="patient-list">
          {visibleQueue.map((patient) => (
            <button key={patient.id} type="button" className={`patient-card ${selected?.id === patient.id ? "selected" : ""}`} onClick={() => { setSelectedId(patient.id); if (view === "waiting") setView("dispense"); }}>
              <span className="patient-main">
                <strong>{patient.name}</strong>
                <span>{patient.patientCode} · {patient.visitCode} · {patient.age} yrs · {patient.gender}</span>
                <span>{patient.prescription.length} medicine(s) · {patient.doctor}</span>
              </span>
              <StatusBadge status={patient.status} />
            </button>
          ))}
          {visibleQueue.length === 0 && <p className="empty">{view === "completed" ? "No completed visits yet." : "No prescriptions waiting."}</p>}
        </div>
      </section>}

      <section className="panel">
        {selected ? (
          <>
            <div className="patient-title">
              <div><p className="eyebrow">Verify before dispensing</p><h2>{selected.name}</h2></div>
              <StatusBadge status={selected.status} />
            </div>
            <div className="fact-grid">
              <div><span>Patient ID</span><strong>{selected.patientCode}</strong></div>
              <div><span>Visit ID</span><strong>{selected.visitCode}</strong></div>
              <div><span>Age / Gender</span><strong>{selected.age} · {selected.gender}</strong></div>
              <div><span>Doctor</span><strong>{selected.doctor}</strong></div>
            </div>
            <label className="check-card large">
              <input type="checkbox" disabled={selected.status === "completed"} checked={Boolean(checked[`${selected.id}-verify`])} onChange={(e) => setChecked({ ...checked, [`${selected.id}-verify`]: e.target.checked })} />
              <span>I verified the patient name and visit ID.</span>
            </label>
            <h3 className="subheading">Medicine checklist</h3>
            <div className="medicine-list">
              {selected.prescription.map((item, index) => (
                <label className="medicine-card" key={`${item.medicine}-${index}`}>
                  <input type="checkbox" disabled={selected.status === "completed"} checked={Boolean(checked[`${selected.id}-${index}`])} onChange={(e) => setChecked({ ...checked, [`${selected.id}-${index}`]: e.target.checked })} />
                  <span><strong>{item.medicine}</strong><small>{item.dosage} · {item.timing} · {item.days} day(s)</small></span>
                </label>
              ))}
            </div>
            {selected.status === "completed" ? (
              <p className="success-box">✅ Medicines given. Visit completed.</p>
            ) : (
              <button type="button" className="button primary full" disabled={!allChecked} onClick={() => {
                updatePatient(selected.id, (patient) => ({ ...patient, status: "completed" }));
                setNotice(`Medicines given to ${selected.name}. Visit ${selected.visitCode} completed.`);
              }}>Give medicines & complete ✓</button>
            )}
            {!allChecked && selected.status !== "completed" && <p className="hint">Tick patient verification and every medicine to enable completion.</p>}
          </>
        ) : <p className="empty">Select a prescription.</p>}
      </section>
    </div>
      )}
    </DepartmentShell>
  );
}


type StaffUserRecord = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  isActive: boolean;
  dateOfBirth: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  qualification: string | null;
  departmentName: string | null;
  createdAt: string;
};

function StaffUsers({ view, initialCategory = "ALL", setNotice, onUsersChange }: { view: "add-user" | "staff-users"; initialCategory?: string; setNotice: (message: string) => void; onUsersChange: (users: StaffUserRecord[]) => void }) {
  const [category, setCategory] = useState(initialCategory);
  const [staffSearch, setStaffSearch] = useState("");
  const [users, setUsers] = useState<StaffUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [credentials, setCredentials] = useState<{ username: string; temporaryPassword: string; passwordType?: string; displayName: string; role: string } | null>(null);
  const [passwordMode, setPasswordMode] = useState<"generate" | "manual">("generate");
  const [manualPassword, setManualPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordUser, setPasswordUser] = useState<StaffUserRecord | null>(null);
  const [resetManualPassword, setResetManualPassword] = useState("");
  const [form, setForm] = useState({
    fullName: "", dateOfBirth: "", gender: "Female", phone: "", email: "", address: "",
    qualification: "", departmentName: departments[0], role: "RECEPTION",
  });

  async function loadUsers() {
    setLoading(true);
    try {
      const response = await fetch("/api/management/users", { credentials: "include" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load staff users");
      setUsers(data.users || []);
      onUsersChange(data.users || []);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load staff users");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadUsers(); }, []);

  async function createUser(event: FormEvent) {
    event.preventDefault();
    if (passwordMode === "manual" && manualPassword.length < 8) { setError("Manual password must be at least 8 characters."); return; }
    if (passwordMode === "manual" && manualPassword !== confirmPassword) { setError("Manual password and confirm password do not match."); return; }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/management/users", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, manualPassword: passwordMode === "manual" ? manualPassword : "" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not create staff user");
      setCredentials({ ...data.credentials, displayName: data.user.displayName, role: data.user.role });
      setUsers((current) => { const next = [...current, data.user].sort((a, b) => a.displayName.localeCompare(b.displayName)); onUsersChange(next); return next; });
      setForm({ ...form, fullName: "", dateOfBirth: "", phone: "", email: "", address: "", qualification: "" });
      setManualPassword(""); setConfirmPassword("");
      setNotice(`${data.user.displayName} created. Share the username and ${data.credentials.passwordType === "manual" ? "manual" : "temporary"} password privately.`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create staff user");
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword(user: StaffUserRecord, manualPasswordValue = "") {
    setError("");
    const response = await fetch(`/api/management/users/${user.id}/reset-password`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ manualPassword: manualPasswordValue }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { setError(data.error || "Could not reset password"); return; }
    setCredentials({ ...data.credentials, displayName: data.user.displayName, role: data.user.role });
    setUsers((current) => { const next = current.map((item) => item.id === user.id ? data.user : item); onUsersChange(next); return next; });
    setNotice(data.credentials.passwordType === "manual" ? `Manual password set for ${user.displayName}.` : `New temporary password generated for ${user.displayName}.`);
    setPasswordUser(null); setResetManualPassword("");
  }

  async function toggleActive(user: StaffUserRecord) {
    setError("");
    const response = await fetch(`/api/management/users/${user.id}/active`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !user.isActive }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { setError(data.error || "Could not update staff user"); return; }
    setUsers((current) => { const next = current.map((item) => item.id === user.id ? data.user : item); onUsersChange(next); return next; });
    setNotice(`${user.displayName} ${data.user.isActive ? "activated" : "deactivated"}.`);
  }

  const staffCategories = [
    { id: "ALL", icon: "👥", label: "All Staff", detail: "Every account" },
    { id: "RECEPTION", icon: "🪪", label: "Reception", detail: "OP registration" },
    { id: "DOCTOR", icon: "🩺", label: "Doctors", detail: "Consultation" },
    { id: "LAB", icon: "🧪", label: "Lab", detail: "Lab technicians" },
    { id: "PHARMACY", icon: "💊", label: "Pharmacy", detail: "Dispensing" },
    { id: "MANAGEMENT", icon: "📊", label: "Management", detail: "Reports & users" },
    { id: "ADMIN", icon: "🔐", label: "Admin", detail: "System access" },
  ];
  const filteredUsers = users.filter((user) => {
    const inCategory = category === "ALL" || user.role === category;
    const query = staffSearch.trim().toLowerCase();
    const matchesSearch = !query || [user.displayName, user.username, user.phone, user.departmentName].filter(Boolean).join(" ").toLowerCase().includes(query);
    return inCategory && matchesSearch;
  });
  const selectedCategory = staffCategories.find((item) => item.id === category) || staffCategories[0];

  return (
    <section className="panel staff-users-panel">
      <div className="section-heading">
        <div><p className="eyebrow">Management · Staff accounts</p><h2>{view === "add-user" ? "Add user details" : "Staff users"}</h2></div>
        <span className="count">{users.length} users</span>
      </div>
      <p className="panel-copy">Add a receptionist, doctor, lab technician, pharmacy staff member, or management user. The system generates their username and temporary password for you to share privately.</p>

      {error && <div className="form-error" role="alert">{error}</div>}

      {credentials && (
        <div className="credentials-card" role="status">
          <div>
            <p className="eyebrow">Login details created</p>
            <h3>{credentials.displayName} · {credentials.role}</h3>
            <p>Share these privately with this staff member. {credentials.passwordType === "manual" ? "This is the manual password you set." : "The temporary password is shown only now; use Reset password if it is lost."}</p>
          </div>
          <dl>
            <div><dt>Username</dt><dd>{credentials.username}</dd></div>
            <div><dt>{credentials.passwordType === "manual" ? "Manual password" : "Temporary password"}</dt><dd>{credentials.temporaryPassword}</dd></div>
          </dl>
          <button type="button" className="button secondary" onClick={() => navigator.clipboard?.writeText(`Username: ${credentials.username}\nPassword: ${credentials.temporaryPassword}`)}>Copy login details</button>
        </div>
      )}

      <div className={view === "staff-users" ? "staff-users-layout staff-users-full-layout" : "staff-users-layout management-single-layout"}>
        {view === "add-user" && <form className="form-grid staff-user-form" onSubmit={createUser}>
          <label className="wide">Full name<input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Example: Priya Sharma" /></label>
          <label>Role
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="RECEPTION">Receptionist</option>
              <option value="DOCTOR">Doctor</option>
              <option value="LAB">Lab technician</option>
              <option value="PHARMACY">Pharmacy</option>
              <option value="MANAGEMENT">Management</option>
            </select>
          </label>
          <label>Department
            <select value={form.departmentName} onChange={(e) => setForm({ ...form, departmentName: e.target.value })}>
              {departments.map((department) => <option key={department}>{department}</option>)}
              <option>Reception</option><option>Laboratory</option><option>Pharmacy</option><option>Management</option>
            </select>
          </label>
          <label>Date of birth<input required type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} /></label>
          <label>Gender
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option>Female</option><option>Male</option><option>Other</option>
            </select>
          </label>
          <label>Phone<input required inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Mobile number" /></label>
          <label>Email <span className="optional">(optional)</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label>
          <label className="wide">Qualification <span className="optional">(optional)</span><input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder="Example: MBBS, B.Sc MLT, B.Pharm" /></label>
          <label className="wide">Address <span className="optional">(optional)</span><textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Staff address" /></label>
          <fieldset className="wide password-mode">
            <legend>Password</legend>
            <div className="segmented" aria-label="Password option">
              <button type="button" className={passwordMode === "generate" ? "active" : ""} onClick={() => setPasswordMode("generate")}>Generate temporary password</button>
              <button type="button" className={passwordMode === "manual" ? "active" : ""} onClick={() => setPasswordMode("manual")}>Set manual password</button>
            </div>
            {passwordMode === "manual" && (
              <div className="manual-password-grid">
                <label>Manual password<input required type="password" minLength={8} value={manualPassword} onChange={(e) => setManualPassword(e.target.value)} placeholder="Minimum 8 characters" autoComplete="new-password" /></label>
                <label>Confirm password<input required type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repeat password" autoComplete="new-password" /></label>
              </div>
            )}
          </fieldset>
          <button className="button primary wide" type="submit" disabled={saving}>{saving ? "Creating user…" : passwordMode === "manual" ? "Create user with manual password" : "Create user & generate login"}</button>
        </form>}

        {view === "staff-users" && <div className="staff-user-list" aria-label="Staff users">
          <div className="staff-category-grid" aria-label="Staff categories">
            {staffCategories.map((item) => {
              const categoryUsers = item.id === "ALL" ? users : users.filter((user) => user.role === item.id);
              const activeCount = categoryUsers.filter((user) => user.isActive).length;
              return (
                <button key={item.id} type="button" className={category === item.id ? `staff-category-card category-${item.id.toLowerCase()} active` : `staff-category-card category-${item.id.toLowerCase()}`} onClick={() => setCategory(item.id)} aria-pressed={category === item.id}>
                  <span className="staff-category-icon" aria-hidden="true">{item.icon}</span>
                  <span><strong>{item.label}</strong><small>{item.detail}</small></span>
                  <span className="staff-category-count"><strong>{categoryUsers.length}</strong><small>{activeCount} active</small></span>
                </button>
              );
            })}
          </div>
          <div className="staff-user-list-heading">
            <div><h3>{selectedCategory.label}</h3><p>{filteredUsers.length} {filteredUsers.length === 1 ? "user" : "users"} shown</p></div>
            <div className="staff-list-tools">
              <input aria-label="Search staff users" value={staffSearch} onChange={(e) => setStaffSearch(e.target.value)} placeholder="Search name, username, phone" />
              <button type="button" className="text-button" onClick={() => void loadUsers()}>Refresh</button>
            </div>
          </div>
          {loading && <p className="empty">Loading staff users…</p>}
          {!loading && filteredUsers.map((user) => (
            <article key={user.id} className="staff-user-card">
              <div>
                <strong>{user.displayName}</strong>
                <span>{user.role} · {user.username}</span>
                <small>{[user.departmentName, user.phone, user.dateOfBirth ? `DOB ${user.dateOfBirth}` : null].filter(Boolean).join(" · ")}</small>
              </div>
              <span className={user.isActive ? "user-status active" : "user-status"}>{user.isActive ? "Active" : "Inactive"}</span>
              <div className="staff-user-actions">
                <button type="button" onClick={() => void resetPassword(user)}>Generate new password</button>
                <button type="button" onClick={() => { setPasswordUser(passwordUser?.id === user.id ? null : user); setResetManualPassword(""); }}>Set manual password</button>
                <button type="button" onClick={() => void toggleActive(user)}>{user.isActive ? "Deactivate" : "Activate"}</button>
              </div>
              {passwordUser?.id === user.id && (
                <form className="manual-reset-form" onSubmit={(event) => { event.preventDefault(); if (resetManualPassword.length < 8) { setError("Manual password must be at least 8 characters."); return; } void resetPassword(user, resetManualPassword); }}>
                  <label>New manual password for {user.displayName}<input required type="password" minLength={8} value={resetManualPassword} onChange={(e) => setResetManualPassword(e.target.value)} placeholder="Minimum 8 characters" autoComplete="new-password" /></label>
                  <button type="submit" className="button primary">Save manual password</button>
                  <button type="button" className="button secondary" onClick={() => setPasswordUser(null)}>Cancel</button>
                </form>
              )}
            </article>
          ))}
          {!loading && filteredUsers.length === 0 && <p className="empty">No {selectedCategory.label.toLowerCase()} users found.</p>}
        </div>}
      </div>
    </section>
  );
}

function Management({ staffName, patients, setNotice }: { staffName: string; patients: Patient[]; setNotice: (message: string) => void }) {
  const [view, setView] = useState<"overview" | "add-user" | "staff-users" | "reports">("overview");
  const [staffUsers, setStaffUsers] = useState<StaffUserRecord[]>([]);
  const [staffCategory, setStaffCategory] = useState("ALL");

  useEffect(() => {
    fetch("/api/management/users", { credentials: "include" })
      .then((response) => response.ok ? response.json() : { users: [] })
      .then((data) => setStaffUsers(data.users || []))
      .catch(() => undefined);
  }, []);
  const [range, setRange] = useState<DateRange>("today");
  const [customFrom, setCustomFrom] = useState(dateDaysAgo(30));
  const [customTo, setCustomTo] = useState(dateDaysAgo(0));
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState("all");

  const filtered = patients.filter((patient) => {
    const inRange =
      range === "today" ? patient.visitDate === dateDaysAgo(0)
      : range === "week" ? patient.visitDate >= dateDaysAgo(7)
      : range === "month" ? patient.visitDate >= dateDaysAgo(30)
      : patient.visitDate >= customFrom && patient.visitDate <= customTo;
    return inRange && (department === "all" || patient.department === department) && (status === "all" || patient.status === status);
  });

  const metrics = [
    ["Total visits", filtered.length],
    ["Waiting", filtered.filter((patient) => patient.status === "waiting_doctor").length],
    ["In lab", filtered.filter((patient) => patient.status === "in_lab").length],
    ["Reports ready", filtered.filter((patient) => patient.status === "report_ready").length],
    ["At pharmacy", filtered.filter((patient) => patient.status === "at_pharmacy").length],
    ["Completed", filtered.filter((patient) => patient.status === "completed").length],
  ];

  function exportCsv() {
    const header = ["Patient ID", "Visit ID", "Patient", "Age", "Gender", "Place", "Department", "Doctor", "Date", "Time", "Status", "Lab tests", "Medicines"];
    const rows = filtered.map((patient) => [
      patient.patientCode, patient.visitCode, patient.name, patient.age, patient.gender, patient.place,
      patient.department, patient.doctor, patient.visitDate, patient.time, statusLabels[patient.status],
      patient.labOrders.map((order) => `${order.test}: ${order.result || order.status}`).join("; "),
      patient.prescription.map((item) => `${item.medicine} (${item.days} days)`).join("; "),
    ]);
    downloadFile("sasya-hospital-visits-sample.csv", [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n"), "text/csv;charset=utf-8");
    setNotice("Sample CSV downloaded. Real exports will use PostgreSQL data after the management backend is connected.");
  }

  function exportExcel() {
    const rows = filtered.map((patient) => `<tr><td>${patient.patientCode}</td><td>${patient.visitCode}</td><td>${patient.name}</td><td>${patient.age}</td><td>${patient.gender}</td><td>${patient.department}</td><td>${patient.doctor}</td><td>${patient.visitDate}</td><td>${statusLabels[patient.status]}</td></tr>`).join("");
    const html = `<html><head><meta charset="utf-8"></head><body><table border="1"><tr><th>Patient ID</th><th>Visit ID</th><th>Patient</th><th>Age</th><th>Gender</th><th>Department</th><th>Doctor</th><th>Date</th><th>Status</th></tr>${rows}</table></body></html>`;
    downloadFile("sasya-hospital-visits-sample.xls", html, "application/vnd.ms-excel;charset=utf-8");
    setNotice("Sample Excel file downloaded. Real .xlsx export comes with the management backend module.");
  }

  const todayPatients = patients.filter((patient) => patient.visitDate === dateDaysAgo(0));
  const todayCounts = {
    total: todayPatients.length,
    waiting: todayPatients.filter((patient) => patient.status === "waiting_doctor").length,
    lab: todayPatients.filter((patient) => patient.status === "in_lab").length,
    reports: todayPatients.filter((patient) => patient.status === "report_ready").length,
    pharmacy: todayPatients.filter((patient) => patient.status === "at_pharmacy").length,
    completed: todayPatients.filter((patient) => patient.status === "completed").length,
  };
  const activeStaff = staffUsers.filter((user) => user.isActive).length;
  const navItems = [
    { id: "overview", icon: "▦", label: "Overview", detail: `${todayCounts.total} visits today` },
    { id: "add-user", icon: "+", label: "Add User Details", detail: "Create staff login" },
    { id: "staff-users", icon: "☰", label: "Staff Users", detail: `${staffUsers.length} accounts` },
    { id: "reports", icon: "⎙", label: "Patient Reports", detail: "Excel · CSV · PDF" },
  ] as const;

  return (
    <div className="reception-app management-app">
      <aside className="reception-sidebar" aria-label="Management menu">
        <div className="sidebar-heading">
          <span aria-hidden="true">📊</span>
          <div><strong>{staffName}</strong><small>Management · Sasya Hospital</small></div>
        </div>
        <nav>
          {navItems.map((item) => (
            <button key={item.id} type="button" className={view === item.id ? "active" : ""} onClick={() => { if (item.id === "staff-users") setStaffCategory("ALL"); setView(item.id); }} aria-current={view === item.id ? "page" : undefined}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span><strong>{item.label}</strong><small>{item.detail}</small></span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <strong>Hospital today</strong>
          <span>{todayCounts.total} OP visits</span>
          <span>{todayCounts.completed} completed</span>
          <span>{activeStaff} active staff accounts</span>
        </div>
      </aside>

      <div className="reception-main">
        {(view === "add-user" || view === "staff-users") && (
          <StaffUsers key={`${view}-${staffCategory}`} view={view} initialCategory={staffCategory} setNotice={setNotice} onUsersChange={setStaffUsers} />
        )}

        {view === "overview" && (
          <div className="overview-page">
            <header className="overview-header">
              <div>
                <p className="eyebrow">Welcome, {staffName}</p>
                <h2>Hospital overview</h2>
                <p>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · Patient flow, staff accounts, and reports</p>
              </div>
              <button type="button" className="button primary" onClick={() => setView("add-user")}>+ Add User</button>
            </header>

            <section className="overview-kpis" aria-label="Today's hospital counts">
              <button type="button" onClick={() => setView("reports")}><span>Today&apos;s OP</span><strong>{todayCounts.total}</strong><small>All visits</small></button>
              <button type="button" onClick={() => setView("reports")}><span>Waiting</span><strong>{todayCounts.waiting}</strong><small>For doctor</small></button>
              <button type="button" onClick={() => setView("reports")}><span>In lab</span><strong>{todayCounts.lab}</strong><small>Tests running</small></button>
              <button type="button" onClick={() => setView("reports")}><span>Reports ready</span><strong>{todayCounts.reports}</strong><small>Doctor review</small></button>
              <button type="button" onClick={() => setView("reports")}><span>At pharmacy</span><strong>{todayCounts.pharmacy}</strong><small>Dispensing</small></button>
              <button type="button" onClick={() => setView("reports")}><span>Completed</span><strong>{todayCounts.completed}</strong><small>Visits finished</small></button>
            </section>

            <div className="overview-columns">
              <section className="panel overview-list-panel">
                <div className="section-heading">
                  <div><p className="eyebrow">Patient flow</p><h2>Where patients are now</h2></div>
                  <button type="button" className="text-button" onClick={() => setView("reports")}>Open reports →</button>
                </div>
                <div className="management-flow-list">
                  {[
                    ["Waiting for doctor", todayCounts.waiting],
                    ["In lab", todayCounts.lab],
                    ["Reports ready", todayCounts.reports],
                    ["At pharmacy", todayCounts.pharmacy],
                    ["Completed", todayCounts.completed],
                  ].map(([label, value]) => (
                    <button key={label} type="button" onClick={() => setView("reports")}>
                      <span>{label}</span><strong>{value}</strong>
                    </button>
                  ))}
                </div>
              </section>

              <section className="panel overview-list-panel">
                <div className="section-heading">
                  <div><p className="eyebrow">Staff accounts</p><h2>Hospital team</h2></div>
                  <span className="count">{activeStaff} active</span>
                </div>
                <div className="management-flow-list">
                  {["RECEPTION", "DOCTOR", "LAB", "PHARMACY", "MANAGEMENT"].map((roleName) => (
                    <button key={roleName} type="button" onClick={() => { setStaffCategory(roleName); setView("staff-users"); }}>
                      <span>{roleName}</span>
                      <strong>{staffUsers.filter((user) => user.role === roleName && user.isActive).length}</strong>
                    </button>
                  ))}
                </div>
                <button type="button" className="button secondary management-overview-action" onClick={() => setView("add-user")}>Add staff user</button>
              </section>
            </div>

            <section className="panel management-export-panel">
              <div>
                <p className="eyebrow">Reports & exports</p>
                <h2>Download hospital data yourself</h2>
                <p>Choose today, this week, this month, or custom dates in Patient Reports, then download Excel, CSV, or print/PDF.</p>
              </div>
              <button type="button" className="button primary" onClick={() => setView("reports")}>Open Patient Reports</button>
            </section>
          </div>
        )}

        {view === "reports" && (
    <section className="panel management-panel">
      <div className="section-heading">
        <div><p className="eyebrow">Management reports</p><h2>Patient visits</h2></div>
        <span className="sample-pill">Sample data</span>
      </div>
      <p className="panel-copy">These controls show the final report experience. Until the management backend is connected, numbers and downloads use the sample patients in this frontend preview.</p>

      <div className="report-controls">
        <div className="segmented" aria-label="Date range">
          {(["today", "week", "month", "custom"] as DateRange[]).map((item) => (
            <button key={item} type="button" className={range === item ? "active" : ""} onClick={() => setRange(item)}>
              {item === "today" ? "Today" : item === "week" ? "This week" : item === "month" ? "This month" : "Custom"}
            </button>
          ))}
        </div>
        {range === "custom" && (
          <>
            <label>From<input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} /></label>
            <label>To<input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} /></label>
          </>
        )}
        <label>Department
          <select value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option value="all">All departments</option>
            {departments.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      <div className="metric-grid">
        {metrics.map(([label, value]) => <article className="metric" key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </div>

      <div className="action-row export-row">
        <button type="button" className="button primary" onClick={exportExcel}>Download Excel sample</button>
        <button type="button" className="button secondary" onClick={exportCsv}>Download CSV</button>
        <button type="button" className="button secondary" onClick={() => printWithMode("print-report")}>Print / Save PDF</button>
      </div>

      <div className="table-wrap">
        <table>
          <thead><tr><th>Patient</th><th>Visit</th><th>Department / Doctor</th><th>Date</th><th>Status</th><th>Lab</th><th>Medicines</th></tr></thead>
          <tbody>
            {filtered.map((patient) => (
              <tr key={patient.id}>
                <td><strong>{patient.name}</strong><small>{patient.patientCode} · {patient.age} · {patient.gender} · {patient.place}</small></td>
                <td>{patient.visitCode}<small>{patient.time}</small></td>
                <td>{patient.department}<small>{patient.doctor}</small></td>
                <td>{patient.visitDate}</td>
                <td><StatusBadge status={patient.status} /></td>
                <td>{patient.labOrders.length ? patient.labOrders.map((order) => `${order.test}: ${order.result || order.status}`).join("; ") : "—"}</td>
                <td>{patient.prescription.length ? patient.prescription.map((item) => item.medicine).join("; ") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="empty">No visits match these filters.</p>}
      </div>
    </section>
        )}
      </div>
    </div>
  );
}
