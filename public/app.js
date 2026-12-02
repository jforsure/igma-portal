
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

// OFFICIAL IGMA ADMIN EMAIL
const ADMIN_EMAIL = "jamesgabriel.magtoto@smcb.igma.edu";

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
const googleProvider = new GoogleAuthProvider();

const $ = id => document.getElementById(id);

let user = null;
let profile = null;
let projects = [];
let ranks = [];
let updates = [];

const isAdmin = () =>
  user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

function showMessage(text, error = true) {
  $("msg").textContent = text;
  $("msg").style.color = error ? "#a33" : "#167b61";
}

function showToast(text) {
  $("toast").textContent = text;
  $("toast").style.display = "block";
  setTimeout(() => $("toast").style.display = "none", 3500);
}

function errorText(error) {
  const messages = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-not-found": "No account found. Choose Request account.",
    "auth/email-already-in-use": "This email already has an account. Sign in instead.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/unauthorized-domain": "Add this website domain in Firebase Authentication > Settings > Authorized domains.",
    "auth/operation-not-allowed": "Enable this sign-in provider in Firebase Authentication.",
    "permission-denied": "Firestore denied this action. Check your Firestore rules."
  };

  return messages[error.code] || error.message || "Something went wrong.";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"]/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;"
  }[c]));
}

async function ensureMember(account) {
  const ref = doc(db, "members", account.uid);
  const snapshot = await getDoc(ref);

  if (!snapshot.exists()) {
    await setDoc(ref, {
      uid: account.uid,
      email: account.email || "",
      name: account.displayName || account.email.split("@")[0],
      department: "Unassigned",
      role: "member",
      approved: false,
      points: 0,
      createdAt: serverTimestamp()
    });

    return { approved: false };
  }

  return snapshot.data();
}

// EMAIL AND PASSWORD LOGIN
$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  showMessage("Signing in…", false);

  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );
  } catch (error) {
    showMessage(errorText(error));
  }
});

// REQUEST A MEMBER ACCOUNT
$("request").onclick = async () => {
  const email = $("email").value.trim();
  const password = $("password").value;

  if (!email || password.length < 6) {
    showMessage("Enter your email and a password with at least 6 characters.");
    return;
  }

  try {
    const account = await createUserWithEmailAndPassword(auth, email, password);
    await ensureMember(account.user);
    await signOut(auth);

    showMessage("Account request submitted. Wait for admin approval.", false);
  } catch (error) {
    showMessage(errorText(error));
  }
};

// GOOGLE LOGIN
$("google").onclick = async () => {
  try {
    showMessage("Opening Google sign-in…", false);
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    showMessage(errorText(error));
  }
};

// PASSWORD RESET
$("reset").onclick = async () => {
  const email = $("email").value.trim();

  if (!email) {
    showMessage("Enter your email first.");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("Password reset email sent. Check your inbox.", false);
  } catch (error) {
    showMessage(errorText(error));
  }
};

$("logout").onclick = () => signOut(auth);

// NAVIGATION
document.querySelectorAll("[data-page]").forEach(button => {
  button.onclick = () => goToPage(button.dataset.page);
});

document.querySelectorAll("[data-goto]").forEach(button => {
  button.onclick = () => goToPage(button.dataset.goto);
});

function goToPage(page) {
  document.querySelectorAll(".page").forEach(section => {
    section.classList.remove("active");
  });

  $(page).classList.add("active");

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });
}

// AUTHENTICATION STATE
onAuthStateChanged(auth, async account => {
  user = account;

  if (!account) {
    $("login").style.display = "grid";
    $("app").style.display = "none";
    return;
  }

  try {
    profile = await ensureMember(account);

    if (!profile.approved && !isAdmin()) {
      await signOut(auth);
      showMessage("Your account is pending admin approval. Please check back later.", false);
      return;
    }

    $("login").style.display = "none";
    $("app").style.display = "block";
    $("admin").style.display = isAdmin() ? "block" : "none";

    const displayName = profile.name || account.email.split("@")[0];

    $("name").textContent = displayName.split(" ")[0].toUpperCase() + ".";
    $("userPill").textContent =
      displayName + " · " + (profile.department || "Member");

    $("deptSubtitle").textContent = profile.department || "Department";

    await refreshPortal();

  } catch (error) {
    await signOut(auth);
    showMessage(errorText(error));
  }
});

// LOAD PORTAL DATA
async function refreshPortal() {
  const [projectSnapshot, rankSnapshot, announcementSnapshot] =
    await Promise.all([
      getDocs(query(
        collection(db, "projects"),
        where("memberUid", "==", user.uid)
      )),
      getDocs(query(
        collection(db, "leaderboard"),
        orderBy("points", "desc")
      )),
      getDocs(query(
        collection(db, "announcements"),
        orderBy("createdAt", "desc")
      ))
    ]);

  projects = projectSnapshot.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));

  ranks = rankSnapshot.docs.map(d => d.data());
  updates = announcementSnapshot.docs.map(d => d.data());

  renderPortal();

  if (isAdmin()) {
    await loadPendingMembers();
  }
}

// PROJECT CARD
function projectCard(project) {
  const completed = project.status === "completed";

  const percentage = Math.min(
    100,
    Math.max(0, Number(project.progress) || (completed ? 100 : 0))
  );

  return `
    <article class="project">
      <div>
        <div class="meta">
          ${completed ? "COMPLETED" : "IN PROGRESS"}
        </div>
        <h3>${escapeHTML(project.title)}</h3>
        <p>
          ${escapeHTML(project.department || "IgMa")}
          · ${escapeHTML(project.category || "Project")}
        </p>
        <div class="bar">
          <span style="width:${percentage}%"></span>
        </div>
      </div>
      <div class="foot">
        <span>${escapeHTML(project.nextStep || (completed ? "Project complete" : "In progress"))}</span>
        <b>+${Number(project.points) || 0} pts · ${percentage}%</b>
      </div>
    </article>
  `;
}

// LEADERBOARD ROW
function rankRow(member, index) {
  return `
    <div class="rank">
      <div class="ranknum">${index + 1}</div>
      <div>
        <div class="rname">
          ${escapeHTML(member.name || "Member")}
          ${member.uid === user.uid ? " · YOU" : ""}
        </div>
        <div class="dept">${escapeHTML(member.department || "Department")}</div>
      </div>
      <div class="pts">${Number(member.points) || 0} pts</div>
    </div>
  `;
}

// DISPLAY ALL DATA
function renderPortal() {
  const completed = projects.filter(p => p.status === "completed").length;

  $("done").textContent = completed;
  $("progress").textContent = projects.length - completed;
  $("points").textContent = Number(profile.points) || 0;

  $("projectCards").innerHTML =
    projects.slice(0, 4).map(projectCard).join("") ||
    '<div class="panel">No projects assigned yet.</div>';

  $("allProjects").innerHTML =
    projects.map(projectCard).join("") ||
    '<div class="panel">No projects assigned yet.</div>';

  $("topRanks").innerHTML =
    ranks.slice(0, 5).map(rankRow).join("") ||
    "No leaderboard entries yet.";

  $("allRanks").innerHTML =
    ranks.map(rankRow).join("") ||
    "No leaderboard entries yet.";

  const departmentRanks = ranks.filter(member =>
    (member.department || "").toLowerCase() ===
    (profile.department || "").toLowerCase()
  );

  $("deptRanks").innerHTML =
    departmentRanks.map(rankRow).join("") ||
    "No department standings yet.";

  const myPosition = ranks.findIndex(member => member.uid === user.uid);

  $("myRank").textContent =
    myPosition < 0
      ? "Your rank will appear when published."
      : "Your overall rank: #" + (myPosition + 1);

  $("updates").innerHTML = updates.slice(0, 4).map(item => `
    <div class="announce">
      <small>${escapeHTML(item.dateLabel || "IGMA UPDATE")}</small>
      <b>${escapeHTML(item.title)}</b>
      <p>${escapeHTML(item.body)}</p>
    </div>
  `).join("") || "No announcements yet.";
}

// ADMIN: LOAD PENDING MEMBERS
async function loadPendingMembers() {
  try {
    const snapshot = await getDocs(query(
      collection(db, "members"),
      where("approved", "==", false)
    ));

    const pending = snapshot.docs
      .map(d => ({ uid: d.id, ...d.data() }))
      .filter(member => member.uid !== user.uid);

    $("pending").innerHTML = pending.length
      ? `
        <table>
          <tr><th>Member</th><th>UID</th><th>Action</th></tr>
          ${pending.map(member => `
            <tr>
              <td>
                ${escapeHTML(member.name)}
                <br>${escapeHTML(member.email)}
              </td>
              <td>${escapeHTML(member.uid)}</td>
              <td>
                <button class="btn primary"
                  data-approve="${escapeHTML(member.uid)}"
                  data-name="${escapeHTML(member.name)}">
                  Approve
                </button>
              </td>
            </tr>
          `).join("")}
        </table>
      `
      : "No pending requests.";

    document.querySelectorAll("[data-approve]").forEach(button => {
      button.onclick = () =>
        approveMember(button.dataset.approve, button.dataset.name);
    });

  } catch (error) {
    $("pending").textContent = errorText(error);
  }
}

// ADMIN: APPROVE MEMBER
async function approveMember(uid, name) {
  const department = prompt(
    "Assign department for " + name + ":",
    "Creative"
  );

  if (department === null) return;

  try {
    const memberRef = doc(db, "members", uid);
    const snapshot = await getDoc(memberRef);

    await updateDoc(memberRef, {
      approved: true,
      department
    });

    const member = snapshot.data();

    await setDoc(doc(db, "leaderboard", uid), {
      uid,
      name: member.name || member.email,
      department,
      points: Number(member.points) || 0,
      updatedAt: serverTimestamp()
    });

    showToast("Member approved.");

    await loadPendingMembers();
    await refreshPortal();

  } catch (error) {
    showToast(errorText(error));
  }
}

$("refresh").onclick = loadPendingMembers;

// ADMIN: ASSIGN PROJECT
$("projectForm").onsubmit = async event => {
  event.preventDefault();

  try {
    const uid = $("pUid").value.trim();
    const memberSnapshot = await getDoc(doc(db, "members", uid));

    if (!memberSnapshot.exists()) {
      throw new Error("Member UID not found.");
    }

    const project = {
      memberUid: uid,
      title: $("pTitle").value.trim(),
      department: $("pDept").value.trim(),
      category: $("pCategory").value.trim(),
      status: $("pStatus").value,
      progress: Number($("pProgress").value) || 0,
      points: Number($("pPoints").value) || 0,
      nextStep: $("pNext").value.trim(),
      createdAt: serverTimestamp()
    };

    await addDoc(collection(db, "projects"), project);

    if (project.status === "completed" && project.points > 0) {
      const member = memberSnapshot.data();
      const total = (Number(member.points) || 0) + project.points;

      await updateDoc(doc(db, "members", uid), {
        points: total
      });

      await setDoc(doc(db, "leaderboard", uid), {
        uid,
        name: member.name || member.email,
        department: member.department || project.department,
        points: total,
        updatedAt: serverTimestamp()
      });
    }

    event.target.reset();
    showToast("Project saved.");
    await refreshPortal();

  } catch (error) {
    showToast(errorText(error));
  }
};

// ADMIN: PUBLISH ANNOUNCEMENT
$("announcementForm").onsubmit = async event => {
  event.preventDefault();

  try {
    await addDoc(collection(db, "announcements"), {
      title: $("aTitle").value.trim(),
      body: $("aBody").value.trim(),
      dateLabel: $("aDate").value || new Date().toLocaleDateString(),
      createdAt: serverTimestamp()
    });

    event.target.reset();
    showToast("Announcement published.");
    await refreshPortal();

  } catch (error) {
    showToast(errorText(error));
  }
};
