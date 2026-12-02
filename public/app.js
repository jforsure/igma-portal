
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc,
  query, where, writeBatch, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getFunctions, httpsCallable } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

const firebaseConfig = {
  apiKey: "AIzaSyBvEnJquBEjVr3-jriDFia40Od7wkNtdd0",
  authDomain: "igma-portal-954bd.firebaseapp.com",
  projectId: "igma-portal-954bd",
  storageBucket: "igma-portal-954bd.firebasestorage.app",
  messagingSenderId: "1062483018148",
  appId: "1:1062483018148:web:1a5523a18d3df6d1d04131"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const createMember = httpsCallable(
  getFunctions(app, "asia-southeast1"), "createMemberAccount"
);

const $ = id => document.getElementById(id);
const state = {
  user: null, profile: null, members: [], projects: [], events: []
};

const isAdmin = () =>
  state.profile?.role === "admin" && state.profile?.active === true;

const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);

function message(text, error = false, target = "portalMessage") {
  const el = $(target);
  if (!el) return;
  el.textContent = text;
  el.style.color = error ? "#b42318" : "#16803c";
}

function showTab(tab) {
  document.querySelectorAll(".tab-panel").forEach(el => {
    el.hidden = el.id !== `tab-${tab}`;
  });

  document.querySelectorAll(".nav-button").forEach(el => {
    el.classList.toggle("active", el.dataset.tab === tab);
  });

  if ($("pageTitle")) $("pageTitle").textContent = tab;
}

function displayDate(value) {
  if (!value) return "—";
  if (value.toDate) return value.toDate().toLocaleDateString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

async function loadProfile() {
  const snap = await getDoc(doc(db, "members", state.user.uid));

  if (!snap.exists()) throw Error("Member profile not found.");

  state.profile = snap.data();

  if (!state.profile.active) throw Error("Your account is inactive.");

  $("loginScreen").hidden = true;
  $("portalScreen").hidden = false;

  $("signedInName").textContent =
    state.profile.name || state.user.email;

  $("welcomeName").textContent =
    state.profile.name || "Member";

  document.querySelectorAll(".admin-only").forEach(el => {
    el.hidden = !isAdmin();
  });

  await refreshPortal();
}

async function refreshPortal() {
  const [members, projects, events] = await Promise.all([
    getDocs(collection(db, "members")),
    isAdmin()
      ? getDocs(collection(db, "projects"))
      : getDocs(query(
          collection(db, "projects"),
          where("assignedUid", "==", state.user.uid)
        )),
    getDocs(collection(db, "events"))
  ]);

  state.members = members.docs.map(d => ({ id: d.id, ...d.data() }));
  state.projects = projects.docs.map(d => ({ id: d.id, ...d.data() }));
  state.events = events.docs.map(d => ({ id: d.id, ...d.data() }));

  renderPortal();
}

function renderList(id, items, template) {
  const el = $(id);
  if (!el) return;

  el.innerHTML = items.length
    ? items.map(template).join("")
    : "<p>Nothing to display yet.</p>";
}

function renderPortal() {
  const completed = state.projects.filter(p => p.status === "completed");
  const pending = state.projects.filter(p => p.status !== "completed");

  $("pendingCount").textContent = pending.length;
  $("completedCount").textContent = completed.length;
  $("totalPoints").textContent = state.profile.points || 0;

  renderList("projectList", state.projects, p => `
    <article>
      <h3>${escapeHTML(p.title)}</h3>
      <p>${escapeHTML(p.description)}</p>
      <p>Status: ${escapeHTML(p.status || "pending")}</p>
      <p>Points: ${Number(p.points) || 0}</p>
      <p>Due: ${displayDate(p.dueDate)}</p>
      ${isAdmin() && p.status !== "completed"
        ? `<button data-complete="${escapeHTML(p.id)}">Mark Complete</button>`
        : ""}
    </article>
  `);

  renderList("eventList", state.events, e => `
    <article>
      <h3>${escapeHTML(e.name)}</h3>
      <p>${escapeHTML(e.description)}</p>
      <p>Date: ${displayDate(e.date)}</p>
    </article>
  `);

  const ranked = [...state.members].sort(
    (a, b) => (Number(b.points) || 0) - (Number(a.points) || 0)
  );

  renderList("memberList", state.members, m => `
    <p><strong>${escapeHTML(m.name)}</strong>
    — ${escapeHTML(m.department)}</p>
  `);

  renderList("leaderboardList", ranked, (m, i) => `
    <p>${i + 1}. ${escapeHTML(m.name)}
    — ${Number(m.points) || 0} points</p>
  `);

  renderList("dashboardLeaderboard", ranked.slice(0, 5), (m, i) => `
    <p>${i + 1}. ${escapeHTML(m.name)}
    — ${Number(m.points) || 0} points</p>
  `);

  renderList("historyList", completed, p => `
    <p>${escapeHTML(p.title)} — ${Number(p.points) || 0} points</p>
  `);

  renderList("dashboardHistory", completed.slice(0, 5), p => `
    <p>${escapeHTML(p.title)}</p>
  `);

  if ($("newProjectMember")) {
    $("newProjectMember").innerHTML =
      '<option value="">Select member</option>' +
      state.members.map(m => `
        <option value="${escapeHTML(m.id)}">
          ${escapeHTML(m.name)}
        </option>
      `).join("");
  }
}

// LOGIN
$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  message("", false, "loginMessage");

  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );
  } catch (error) {
    message(error.message, true, "loginMessage");
  }
});

// LOGOUT
$("logoutButton")?.addEventListener("click", () => signOut(auth));

// NAVIGATION
document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => {
    if (button.classList.contains("admin-only") && !isAdmin()) return;
    showTab(button.dataset.tab);
  });
});

// CREATE MEMBER
$("memberForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin()) return message("Admin access required.", true);

  try {
    await createMember({
      name: $("newMemberName").value.trim(),
      email: $("newMemberEmail").value.trim(),
      department: $("newMemberDepartment").value.trim(),
      password: $("newMemberPassword").value
    });

    e.target.reset();
    await refreshPortal();
    message("Member account created.");
  } catch (error) {
    message(error.message, true);
  }
});

// CREATE PROJECT
$("projectForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin()) return message("Admin access required.", true);

  try {
    const uid = $("newProjectMember").value;
    const member = state.members.find(m => m.id === uid);

    if (!member) throw Error("Please select a member.");

    await addDoc(collection(db, "projects"), {
      title: $("newProjectTitle").value.trim(),
      description: $("newProjectDescription").value.trim(),
      points: Number($("newProjectPoints").value) || 0,
      dueDate: $("newProjectDue").value || null,
      assignedUid: uid,
      assignedName: member.name || "",
      status: "pending",
      pointsAwarded: false,
      createdAt: serverTimestamp()
    });

    e.target.reset();
    await refreshPortal();
    message("Project assigned successfully.");
  } catch (error) {
    message(error.message, true);
  }
});

// CREATE EVENT
$("eventForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin()) return message("Admin access required.", true);

  try {
    await addDoc(collection(db, "events"), {
      name: $("newEventName").value.trim(),
      description: $("newEventDescription").value.trim(),
      date: $("newEventDate").value || null,
      createdAt: serverTimestamp()
    });

    e.target.reset();
    await refreshPortal();
    message("Event added successfully.");
  } catch (error) {
    message(error.message, true);
  }
});

// COMPLETE PROJECT AND AWARD POINTS
$("projectList")?.addEventListener("click", async e => {
  const id = e.target.dataset.complete;
  if (!id || !isAdmin()) return;

  try {
    const project = state.projects.find(p => p.id === id);

    if (!project || project.status === "completed" || project.pointsAwarded) {
      return;
    }

    const member = state.members.find(
      m => m.id === project.assignedUid
    );

    if (!member) throw Error("Assigned member not found.");

    const batch = writeBatch(db);

    batch.update(doc(db, "projects", id), {
      status: "completed",
      pointsAwarded: true,
      completedAt: serverTimestamp()
    });

    batch.update(doc(db, "members", project.assignedUid), {
      points: (Number(member.points) || 0) + (Number(project.points) || 0)
    });

    batch.set(doc(collection(db, "pointTransactions")), {
      memberUid: project.assignedUid,
      projectId: id,
      points: Number(project.points) || 0,
      createdAt: serverTimestamp()
    });

    await batch.commit();
    await refreshPortal();
    message("Project completed and points awarded.");
  } catch (error) {
    message(error.message, true);
  }
});

// AUTHENTICATION STATE
onAuthStateChanged(auth, async user => {
  state.user = user;

  if (!user) {
    state.profile = null;
    $("loginScreen").hidden = false;
    $("portalScreen").hidden = true;
    return;
  }

  try {
    await loadProfile();
  } catch (error) {
    message(error.message, true);
    await signOut(auth);
  }
});
