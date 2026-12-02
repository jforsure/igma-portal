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
const state = { user: null, profile: null, members: [], projects: [], events: [] };
const message = (text, error = false) => {
  if ($("portalMessage")) {
    $("portalMessage").textContent = text;
    $("portalMessage").style.color = error ? "red" : "green";
  }
};

const admin = () => state.profile?.role === "admin" && state.profile.active === true;
const clean = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
);
const date = value => value?.toDate?.().toLocaleDateString() || "—";
const show = id => {
  document.querySelectorAll(".tab-panel").forEach(x => x.hidden = x.id !== `tab-${id}`);
  document.querySelectorAll(".nav-button").forEach(x =>
    x.classList.toggle("active", x.dataset.tab === id)
  );
  if ($("pageTitle")) $("pageTitle").textContent = id;
};

async function load() {
  const profile = await getDoc(doc(db, "members", state.user.uid));
  if (!profile.exists()) throw Error("Your member profile was not found.");

  state.profile = profile.data();
  if (!state.profile.active) throw Error("Your account is inactive.");

  $("loginScreen").hidden = true;
  $("portalScreen").hidden = false;
  $("signedInName").textContent = state.profile.name || state.user.email;
  $("welcomeName").textContent = state.profile.name || "Member";

  document.querySelectorAll(".admin-only").forEach(x => {
    x.hidden = !admin();
  });

  await refresh();
}

async function refresh() {
  const [members, projects, events] = await Promise.all([
    getDocs(collection(db, "members")),
    admin()
      ? getDocs(collection(db, "projects"))
      : getDocs(query(collection(db, "projects"), where("assignedUid", "==", state.user.uid))),
    getDocs(collection(db, "events"))
  ]);

  state.members = members.docs.map(d => ({ id: d.id, ...d.data() }));
  state.projects = projects.docs.map(d => ({ id: d.id, ...d.data() }));
  state.events = events.docs.map(d => ({ id: d.id, ...d.data() }));

  render();
}

function render() {
  const completed = state.projects.filter(p => p.status === "completed");
  const pending = state.projects.filter(p => p.status !== "completed");

  $("pendingCount").textContent = pending.length;
  $("completedCount").textContent = completed.length;
  $("totalPoints").textContent = state.profile.points || 0;

  const list = (id, items, html) => {
    $(id).innerHTML = items.length ? items.map(html).join("") : "<p>Nothing here yet.</p>";
  };

  list("projectList", state.projects, p => `
    <article>
      <h3>${clean(p.title)}</h3>
      <p>${clean(p.description)}</p>
      <p>${clean(p.status)} · ${p.points || 0} points</p>
      ${admin() && p.status !== "completed"
        ? `<button data-complete="${p.id}">Mark complete</button>` : ""}
    </article>`);

  list("eventList", state.events, e => `
    <article><h3>${clean(e.name)}</h3>
    <p>${clean(e.description)}</p><p>${date(e.date)}</p></article>`);

  const ranked = [...state.members].sort((a, b) => (b.points || 0) - (a.points || 0));
  list("memberList", state.members, m =>
    `<p>${clean(m.name)} · ${clean(m.department)}</p>`);
  list("leaderboardList", ranked, (m, i) =>
    `<p>${ranked.indexOf(m) + 1}. ${clean(m.name)} — ${m.points || 0} points</p>`);
  list("dashboardLeaderboard", ranked.slice(0, 5), m =>
    `<p>${clean(m.name)} — ${m.points || 0} points</p>`);
  list("historyList", completed, p =>
    `<p>${clean(p.title)} — ${p.points || 0} points</p>`);
  list("dashboardHistory", completed.slice(0, 5), p =>
    `<p>${clean(p.title)}</p>`);

  if ($("newProjectMember")) {
    $("newProjectMember").innerHTML = state.members.map(m =>
      `<option value="${m.id}">${clean(m.name)}</option>`).join("");
  }
}

$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
    message("");
  } catch (err) {
    $("loginMessage").textContent = err.message;
  }
});

$("logoutButton")?.addEventListener("click", () => signOut(auth));

document.querySelectorAll(".nav-button").forEach(button =>
  button.addEventListener("click", () => show(button.dataset.tab))
);

$("memberForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!admin()) return message("Admin access required.", true);
  try {
    await createMember({
      name: $("newMemberName").value.trim(),
      email: $("newMemberEmail").value.trim(),
      department: $("newMemberDepartment").value.trim(),
      password: $("newMemberPassword").value
    });
    e.target.reset();
    await refresh();
    message("Member created.");
  } catch (err) { message(err.message, true); }
});

$("projectForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!admin()) return message("Admin access required.", true);
  try {
    const uid = $("newProjectMember").value;
    const member = state.members.find(m => m.id === uid);
    await addDoc(collection(db, "projects"), {
      title: $("newProjectTitle").value.trim(),
      description: $("newProjectDescription").value.trim(),
      points: Number($("newProjectPoints").value) || 0,
      dueDate: $("newProjectDue").value || null,
      assignedUid: uid,
      assignedName: member?.name || "",
      status: "pending",
      pointsAwarded: false,
      createdAt: serverTimestamp()
    });
    e.target.reset();
    await refresh();
    message("Project created.");
  } catch (err) { message(err.message, true); }
});

$("eventForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!admin()) return message("Admin access required.", true);
  try {
    await addDoc(collection(db, "events"), {
      name: $("newEventName").value.trim(),
      description: $("newEventDescription").value.trim(),
      date: $("newEventDate").value || null,
      createdAt: serverTimestamp()
    });
    e.target.reset();
    await refresh();
    message("Event created.");
  } catch (err) { message(err.message, true); }
});

$("projectList")?.addEventListener("click", async e => {
  const id = e.target.dataset.complete;
  if (!id || !admin()) return;
  try {
    const project = state.projects.find(p => p.id === id);
    if (!project || project.status === "completed" || project.pointsAwarded) return;

    const batch = writeBatch(db);
    const projectRef = doc(db, "projects", id);
    const memberRef = doc(db, "members", project.assignedUid);
    const member = state.members.find(m => m.id === project.assignedUid);
    if (!member) throw Error("Member not found.");

    batch.update(projectRef, {
      status: "completed", pointsAwarded: true,
      completedAt: serverTimestamp()
    });
    batch.update(memberRef, {
      points: (member.points || 0) + (project.points || 0)
    });
    batch.set(doc(collection(db, "pointTransactions")), {
      memberUid: project.assignedUid,
      projectId: id,
      points: project.points || 0,
      createdAt: serverTimestamp()
    });

    await batch.commit();
    await refresh();
    message("Project completed and points awarded.");
  } catch (err) { message(err.message, true); }
});

onAuthStateChanged(auth, async user => {
  state.user = user;
  if (!user) {
    $("loginScreen").hidden = false;
    $("portalScreen").hidden = true;
    return;
  }
  try { await load(); }
  catch (err) {
    message(err.message, true);
    await signOut(auth);
  }
});
