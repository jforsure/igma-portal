
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getFunctions,
  httpsCallable
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

// YOUR FIREBASE PROJECT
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
const functions = getFunctions(app, "asia-southeast1");

const createMemberAccount = httpsCallable(functions, "createMemberAccount");

let currentUser = null;
let currentProfile = null;
let members = [];
let projects = [];
let events = [];

const $ = id => document.getElementById(id);

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(id, message, type = "") {
  const element = $(id);
  if (!element) return;
  element.textContent = message;
  element.className = "message " + type;
}

function isAdmin() {
  return currentProfile?.role === "admin";
}

function requireAdmin() {
  if (!isAdmin()) {
    throw new Error("Only administrators can perform this action.");
  }
}

function showScreen(screen) {
  $("loginScreen").classList.toggle("hidden", screen !== "login");
  $("portalScreen").classList.toggle("hidden", screen !== "portal");
}

function openTab(tab) {
  if (tab === "admin" && !isAdmin()) return;

  document.querySelectorAll(".tab-panel").forEach(panel => {
    panel.classList.add("hidden");
  });

  document.querySelectorAll(".nav-button").forEach(button => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });

  const selected = $("tab-" + tab);
  if (selected) selected.classList.remove("hidden");

  const titles = {
    dashboard: "Dashboard",
    events: "Events",
    projects: "Projects",
    leaderboard: "Leaderboard",
    history: "Project History",
    members: "Members",
    admin: "Administrator Workspace"
  };

  $("pageTitle").textContent = titles[tab] || "Dashboard";
}

function formatDate(value) {
  if (!value) return "Not specified";
  if (value.toDate) return value.toDate().toLocaleDateString();
  return new Date(value + "T00:00:00").toLocaleDateString();
}

function emptyText(text) {
  return `<p class="empty">${escapeHTML(text)}</p>`;
}

function statusClass(status) {
  return String(status || "pending").toLowerCase().replace(/\s+/g, "-");
}

function statusBadge(status) {
  const safe = escapeHTML(status || "pending");
  return `<span class="status ${statusClass(status)}">${safe}</span>`;
}

// LOGIN
$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("email").value.trim();
  const password = $("password").value;

  $("signInButton").disabled = true;
  $("signInButton").textContent = "SIGNING IN...";
  showMessage("loginMessage", "");

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    currentUser = credential.user;

    await loadProfile();
    await loadPortal();

    showScreen("portal");
    openTab("dashboard");
  } catch (error) {
    console.error(error);
    const messages = {
      "auth/invalid-credential": "Incorrect email or password.",
      "auth/invalid-email": "Please enter a valid email address.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/too-many-requests": "Too many attempts. Try again later.",
      "permission-denied": "Your profile cannot be read. Check Firestore rules and your member document."
    };

    showMessage(
      "loginMessage",
      messages[error.code] || error.message || "Unable to sign in.",
      "error"
    );

    if (auth.currentUser) await signOut(auth);
  } finally {
    $("signInButton").disabled = false;
    $("signInButton").textContent = "IGMA+ SIGN IN";
  }
});

// LOAD PROFILE
async function loadProfile() {
  const profileRef = doc(db, "members", currentUser.uid);
  const snapshot = await getDoc(profileRef);

  if (!snapshot.exists()) {
    throw new Error("Your member profile is missing. Ask the administrator to create or link your member profile.");
  }

  currentProfile = { id: snapshot.id, ...snapshot.data() };

  if (currentProfile.active === false) {
    await signOut(auth);
    throw new Error("Your account is not active. Contact the administrator.");
  }

  $("signedInName").textContent = currentProfile.name || currentUser.email;
  $("userPill").textContent = currentProfile.role || "member";
  $("welcomeName").textContent = currentProfile.name || "Member";

  document.querySelectorAll(".admin-only").forEach(element => {
    element.classList.toggle("hidden", !isAdmin());
  });
}

// LOAD FIRESTORE DATA
async function loadPortal() {
  const [memberSnapshot, projectSnapshot, eventSnapshot] = await Promise.all([
    getDocs(collection(db, "members")),
    getDocs(collection(db, "projects")),
    getDocs(collection(db, "events"))
  ]);

  members = memberSnapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  projects = projectSnapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  events = eventSnapshot.docs.map(item => ({ id: item.id, ...item.data() }));

  renderAll();
}

function visibleProjects() {
  if (isAdmin()) return projects;
  return projects.filter(project =>
    project.assignedUid === currentUser.uid ||
    project.assignedEmail === currentUser.email
  );
}

function renderAll() {
  renderDashboard();
  renderProjects();
  renderEvents();
  renderMembers();
  renderLeaderboard();
  renderHistory();
}

function renderDashboard() {
  const ownProjects = visibleProjects();
  const pending = ownProjects.filter(p => p.status !== "completed").length;
  const completed = ownProjects.filter(p => p.status === "completed").length;
  const points = Number(currentProfile.points || 0);

  $("pendingCount").textContent = pending;
  $("completedCount").textContent = completed;
  $("totalPoints").textContent = points;

  $("recentActivity").innerHTML = ownProjects.length
    ? ownProjects.slice(0, 6).map(p => `
      <div class="record">
        <div>${escapeHTML(p.title)}
          <small>${escapeHTML(p.assignedEmail || "")}</small>
        </div>
        ${statusBadge(p.status)}
      </div>`).join("")
    : emptyText("No projects assigned yet.");

  const leaders = [...members]
    .sort((a, b) => Number(b.points || 0) - Number(a.points || 0))
    .slice(0, 5);

  $("dashboardLeaderboard").innerHTML = leaders.length
    ? leaders.map((m, index) => `
      <div class="record">
        <div>${index + 1}. ${escapeHTML(m.name || m.email)}
          <small>${escapeHTML(m.department || "No department")}</small>
        </div>
        <strong>${Number(m.points || 0)} pts</strong>
      </div>`).join("")
    : emptyText("No leaderboard data yet.");

  const completedProjects = ownProjects
    .filter(p => p.status === "completed")
    .slice(0, 4);

  $("dashboardHistory").innerHTML = completedProjects.length
    ? completedProjects.map(p => `
      <div class="record">
        <div>${escapeHTML(p.title)}
          <small>${formatDate(p.completedAt)}</small>
        </div>
        <strong>${Number(p.points || 0)} pts</strong>
      </div>`).join("")
    : emptyText("No completed projects yet.");
}

function renderProjects() {
  const list = visibleProjects();

  $("projectList").innerHTML = list.length ? `
    <table>
      <thead>
        <tr>
          <th>Project</th>
          <th>Member</th>
          <th>Status</th>
          <th>Points</th>
          <th>Due</th>
          ${isAdmin() ? "<th>Action</th>" : ""}
        </tr>
      </thead>
      <tbody>
        ${list.map(p => `
          <tr>
            <td>${escapeHTML(p.title)}</td>
            <td>${escapeHTML(p.assignedEmail || "—")}</td>
            <td>${statusBadge(p.status)}</td>
            <td>${Number(p.points || 0)}</td>
            <td>${formatDate(p.dueDate)}</td>
            ${isAdmin() ? `
              <td>
                ${p.status !== "completed"
                  ? `<button class="small-button" data-complete="${p.id}">Complete</button>`
                  : "Done"}
              </td>` : ""}
          </tr>`).join("")}
      </tbody>
    </table>` : emptyText("No projects have been created.");

  document.querySelectorAll("[data-complete]").forEach(button => {
    button.addEventListener("click", () => completeProject(button.dataset.complete));
  });
}

function renderEvents() {
  $("eventList").innerHTML = events.length
    ? events.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
      .map(event => `
        <article class="data-card">
          <h3>${escapeHTML(event.title)}</h3>
          <p>${escapeHTML(event.description || "No description")}</p>
          <small>Event date: ${formatDate(event.date)}</small>
        </article>`).join("")
    : emptyText("No events have been added.");
}

function renderMembers() {
  const list = isAdmin()
    ? members
    : members.filter(m => m.id === currentUser.uid);

  $("memberList").innerHTML = list.length ? `
    <table>
      <thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Role</th><th>Points</th></tr></thead>
      <tbody>
        ${list.map(m => `
          <tr>
            <td>${escapeHTML(m.name || "")}</td>
            <td>${escapeHTML(m.email || "")}</td>
            <td>${escapeHTML(m.department || "")}</td>
            <td>${escapeHTML(m.role || "member")}</td>
            <td>${Number(m.points || 0)}</td>
          </tr>`).join("")}
      </tbody>
    </table>` : emptyText("No member profiles found.");
}

function renderLeaderboard() {
  const leaders = [...members]
    .sort((a, b) => Number(b.points || 0) - Number(a.points || 0));

  $("leaderboardList").innerHTML = leaders.length
    ? leaders.map((m, index) => `
      <div class="record">
        <div><strong>#${index + 1} ${escapeHTML(m.name || m.email)}</strong>
          <small>${escapeHTML(m.department || "No department")}</small>
        </div>
        <strong>${Number(m.points || 0)} pts</strong>
      </div>`).join("")
    : emptyText("No members available.");
}

function renderHistory() {
  const completed = visibleProjects().filter(p => p.status === "completed");

  $("historyList").innerHTML = completed.length
    ? completed.map(p => `
      <article class="data-card">
        <h3>${escapeHTML(p.title)}</h3>
        <p>${escapeHTML(p.description || "")}</p>
        <small>Member: ${escapeHTML(p.assignedEmail || "")}</small><br>
        <small>Completed: ${formatDate(p.completedAt)}</small><br>
        <strong>${Number(p.points || 0)} points</strong>
      </article>`).join("")
    : emptyText("No completed projects yet.");
}

// NAVIGATION
document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => openTab(button.dataset.tab));
});

$("logoutButton").addEventListener("click", async () => {
  await signOut(auth);
  currentUser = null;
  currentProfile = null;
  showScreen("login");
  $("loginForm").reset();
});

// OPEN ADMIN FORMS
$("addMemberButton").addEventListener("click", () => openTab("admin"));
$("addProjectButton").addEventListener("click", () => openTab("admin"));
$("addEventButton").addEventListener("click", () => openTab("admin"));

// CREATE MEMBER THROUGH SECURE CLOUD FUNCTION
$("memberForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    requireAdmin();

    const result = await createMemberAccount({
      name: $("newMemberName").value.trim(),
      email: $("newMemberEmail").value.trim(),
      department: $("newMemberDepartment").value.trim(),
      password: $("newMemberPassword").value
    });

    $("memberForm").reset();
    showMessage("portalMessage", "Member account created successfully.", "success");
    await loadPortal();
  } catch (error) {
    console.error(error);
    showMessage("portalMessage", error.message, "error");
  }
});

// CREATE PROJECT
$("projectForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    requireAdmin();

    const email = $("newProjectMember").value.trim().toLowerCase();
    const member = members.find(m => (m.email || "").toLowerCase() === email);

    if (!member) throw new Error("Member not found. Create the member account first.");

    await addDoc(collection(db, "projects"), {
      title: $("newProjectTitle").value.trim(),
      description: $("newProjectDescription").value.trim(),
      assignedUid: member.id,
      assignedEmail: member.email,
      points: Number($("newProjectPoints").value),
      dueDate: $("newProjectDue").value || "",
      status: "pending",
      createdAt: serverTimestamp(),
      completedAt: null,
      pointsAwarded: false
    });

    $("projectForm").reset();
    showMessage("portalMessage", "Project saved to Firebase.", "success");
    await loadPortal();
  } catch (error) {
    showMessage("portalMessage", error.message, "error");
  }
});

// COMPLETE PROJECT AND AWARD POINTS ONCE
async function completeProject(projectId) {
  try {
    requireAdmin();

    const projectRef = doc(db, "projects", projectId);
    const projectSnapshot = await getDoc(projectRef);

    if (!projectSnapshot.exists()) throw new Error("Project not found.");

    const project = projectSnapshot.data();
    if (project.status === "completed" || project.pointsAwarded) {
      throw new Error("This project has already been completed and awarded.");
    }

    const memberRef = doc(db, "members", project.assignedUid);
    const memberSnapshot = await getDoc(memberRef);

    if (!memberSnapshot.exists()) throw new Error("Assigned member profile not found.");

    const member = memberSnapshot.data();
    const points = Number(project.points || 0);
    const batch = writeBatch(db);

    batch.update(projectRef, {
      status: "completed",
      completedAt: serverTimestamp(),
      pointsAwarded: true
    });

    batch.update(memberRef, {
      points: Number(member.points || 0) + points
    });

    const transactionRef = doc(collection(db, "pointTransactions"));
    batch.set(transactionRef, {
      memberUid: project.assignedUid,
      memberEmail: project.assignedEmail,
      projectId,
      projectTitle: project.title,
      points,
      type: "project_completion",
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid
    });

    await batch.commit();

    showMessage("portalMessage", "Project completed and points awarded.", "success");
    await loadProfile();
    await loadPortal();
  } catch (error) {
    showMessage("portalMessage", error.message, "error");
  }
}

// CREATE EVENT
$("eventForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    requireAdmin();

    await addDoc(collection(db, "events"), {
      title: $("newEventName").value.trim(),
      description: $("newEventDescription").value.trim(),
      date: $("newEventDate").value,
      createdAt: serverTimestamp(),
      createdBy: currentUser.uid
    });

    $("eventForm").reset();
    showMessage("portalMessage", "Event saved to Firebase.", "success");
    await loadPortal();
  } catch (error) {
    showMessage("portalMessage", error.message, "error");
  }
});

// AUTH STATE
onAuthStateChanged(auth, async user => {
  if (!user) {
    currentUser = null;
    currentProfile = null;
    showScreen("login");
    return;
  }

  try {
    currentUser = user;
    await loadProfile();
    await loadPortal();
    showScreen("portal");
    openTab("dashboard");
  } catch (error) {
    console.error(error);
    showScreen("login");
    showMessage("loginMessage", error.message, "error");
    await signOut(auth);
  }
});
