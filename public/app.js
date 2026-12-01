import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

/* ==========================================
   FIREBASE
========================================== */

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

const ADMIN_EMAIL = "jamesgabriel.magtoto@smcb.igma.edu";

const $ = id => document.getElementById(id);

/* ==========================================
   HELPERS
========================================== */

function msg(text) {
  $("message").textContent = text;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function firstName(name) {
  return String(name || "Member")
    .trim()
    .split(/\s+/)[0];
}

function getMemberName(user, member) {
  return member.displayName ||
    user.displayName ||
    user.email?.split("@")[0] ||
    "Member";
}

function dateToTimestamp(date) {

  if (!date) return 0;

  if (date.seconds) {
    return date.seconds * 1000;
  }

  if (typeof date.toDate === "function") {
    return date.toDate().getTime();
  }

  const converted = new Date(date).getTime();

  return isNaN(converted) ? 0 : converted;
}

function formatDate(date) {

  const timestamp = dateToTimestamp(date);

  if (!timestamp) return "RECENTLY";

  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  }).toUpperCase();
}

function isCompleted(status) {

  const value = String(status || "").toLowerCase().trim();

  return [
    "completed",
    "complete",
    "done",
    "finished"
  ].includes(value);
}

function getProgress(project) {

  if (isCompleted(project.status)) {
    return 100;
  }

  let progress = Number(
    project.progress ??
    project.percentage ??
    0
  );

  return Math.max(0, Math.min(100, progress));
}

function getStatus(status) {

  const value = String(status || "In Progress")
    .toLowerCase()
    .trim();

  if (isCompleted(value)) return "COMPLETED";
  if (value.includes("review")) return "FOR REVIEW";
  if (value.includes("pending")) return "PENDING";
  if (value.includes("cancel")) return "CANCELLED";

  return "IN PROGRESS";
}

/* ==========================================
   NAVIGATION
========================================== */

function openPage(pageId) {

  document.querySelectorAll(".content-page").forEach(page => {
    page.classList.remove("active");
  });

  const page = $(pageId);

  if (page) {
    page.classList.add("active");
  }

  document.querySelectorAll(".nav-btn[data-page]").forEach(button => {

    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );

  });

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

document.querySelectorAll(".nav-btn[data-page]").forEach(button => {

  button.onclick = () => {
    openPage(button.dataset.page);
  };

});

document.querySelectorAll("[data-goto]").forEach(button => {

  button.onclick = () => {
    openPage(button.dataset.goto);
  };

});

$("profileShortcut").onclick = () => {
  openPage("profile-page");
};

/* ==========================================
   SIGN IN
========================================== */

$("signin").onclick = async () => {

  try {

    msg("Signing in...");

    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );

    msg("");

  } catch (error) {

    msg("Sign-in error: " + error.message);

  }

};

/* ==========================================
   REQUEST ACCOUNT
========================================== */

$("register").onclick = async () => {

  try {

    const email = $("email").value.trim();
    const password = $("password").value;

    if (!email || !password) {
      msg("Enter your email and password.");
      return;
    }

    msg("Creating account...");

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await setDoc(
      doc(db, "members", credential.user.uid),
      {
        email: credential.user.email,
        displayName: credential.user.displayName || "",
        department: "",
        role: "member",
        approved: false,
        points: 0,
        createdAt: new Date()
      }
    );

    msg("Account created. Awaiting admin approval.");

  } catch (error) {

    msg("Registration error: " + error.message);

  }

};

/* ==========================================
   GOOGLE SIGN-IN
========================================== */

$("google").onclick = async () => {

  try {

    msg("Opening Google sign-in...");

    const provider = new GoogleAuthProvider();

    const credential = await signInWithPopup(
      auth,
      provider
    );

    const memberRef = doc(
      db,
      "members",
      credential.user.uid
    );

    const snapshot = await getDoc(memberRef);

    if (!snapshot.exists()) {

      await setDoc(memberRef, {
        email: credential.user.email,
        displayName: credential.user.displayName || "",
        department: "",
        role: "member",
        approved: false,
        points: 0,
        createdAt: new Date()
      });

    }

    msg("");

  } catch (error) {

    msg("Google sign-in error: " + error.message);

  }

};

/* ==========================================
   PASSWORD RESET
========================================== */

$("reset").onclick = async () => {

  try {

    const email = $("email").value.trim();

    if (!email) {
      msg("Enter your email address first.");
      return;
    }

    await sendPasswordResetEmail(auth, email);

    msg("Password reset email sent. Check your inbox.");

  } catch (error) {

    msg("Reset error: " + error.message);

  }

};

/* ==========================================
   LOG OUT
========================================== */

$("logout").onclick = async () => {

  try {

    await signOut(auth);

    openPage("overview-page");

  } catch (error) {

    msg("Logout error: " + error.message);

  }

};

/* ==========================================
   PROFILE
========================================== */

function loadProfile(user, member) {

  const name = getMemberName(user, member);
  const initial = firstName(name).charAt(0).toUpperCase();

  $("headerName").textContent = name;

  $("headerDepartment").textContent =
    member.department || "Department not assigned";

  $("avatar").textContent = initial;

  $("profileAvatar").textContent = initial;

  $("profileName").textContent = name;

  $("profileEmail").textContent =
    member.email || user.email || "—";

  $("profileDept").textContent =
    member.department || "Not assigned";

  $("profileStatus").textContent =
    member.approved ? "Approved" : "Awaiting approval";

  $("profileRole").textContent =
    member.role || "Member";

  $("profilePoints").textContent =
    Number(member.points || 0).toLocaleString();

  $("departmentName").textContent =
    member.department || "Department not assigned";

  $("departmentDescription").textContent =
    member.department
      ? `You are part of ${member.department}. Explore your department's contributions, projects, and team rankings.`
      : "Your department has not yet been assigned. Please wait for the administrator to update your account.";

  $("welcomeName").textContent =
    firstName(name).toUpperCase() + ".";

}

/* ==========================================
   PROJECT CARD
========================================== */

function projectCard(project) {

  const completed = isCompleted(project.status);
  const progress = getProgress(project);

  const title = esc(project.title || "Untitled project");

  const department = esc(
    project.department ||
    project.category ||
    project.type ||
    "Creative Project"
  );

  const points = Number(project.points || 0);

  const status = getStatus(project.status);

  const date = formatDate(
    project.completedAt ||
    project.updatedAt ||
    project.createdAt
  );

  const progressLabel = completed
    ? "Project complete"
    : esc(project.description || "Next: continue working");

  return `
    <div class="project-card">

      <div class="project-meta">

        <span class="project-status">
          ${status}${completed ? " · " + date : ""}
        </span>

        <span class="project-points">
          +${points} pts
        </span>

      </div>

      <h3>${title}</h3>

      <p>${department}</p>

      <div class="progress-bar">
        <div
          class="progress-fill"
          style="width:${progress}%"
        ></div>
      </div>

      <div class="progress-text">
        <span>${progressLabel}</span>
        <span>${progress}%</span>
      </div>

    </div>
  `;
}

/* ==========================================
   PROJECTS
========================================== */

async function loadProjects(user, member) {

  try {

    const projectQuery = query(
      collection(db, "projects"),
      where("memberUid", "==", user.uid)
    );

    const snapshot = await getDocs(projectQuery);

    const projects = snapshot.docs.map(docSnap => ({
      id: docSnap.id,
      ...docSnap.data()
    }));

    projects.sort((a, b) => {

      const dateA = dateToTimestamp(
        a.updatedAt || a.createdAt
      );

      const dateB = dateToTimestamp(
        b.updatedAt || b.createdAt
      );

      return dateB - dateA;

    });

    const completed = projects.filter(project =>
      isCompleted(project.status)
    );

    const ongoing = projects.filter(project =>
      !isCompleted(project.status)
    );

    $("completedCount").textContent =
      completed.length;

    $("progressCount").textContent =
      ongoing.length;

    $("totalPoints").textContent =
      Number(member.points || 0).toLocaleString();

    // OVERVIEW: four latest projects
    const latest = projects.slice(0, 4);

    if (!latest.length) {

      $("projects").innerHTML = `
        <div class="project-card">
          <h3>No projects yet</h3>
          <p>Your assigned projects will appear here.</p>
        </div>
      `;

    } else {

      $("projects").innerHTML =
        latest.map(projectCard).join("");

    }

    // FULL PROJECTS PAGE
    if (!projects.length) {

      $("allProjects").innerHTML = `
        <div class="project-card">
          <h3>No projects assigned</h3>
          <p>Check back when your department assigns projects.</p>
        </div>
      `;

    } else {

      $("allProjects").innerHTML =
        projects.map(projectCard).join("");

    }

  } catch (error) {

    console.error("Project error:", error);

    $("projects").innerHTML = `
      <div class="project-card">
        <h3>Unable to load projects</h3>
        <p>Please check your connection.</p>
      </div>
    `;

    $("allProjects").textContent =
      "Unable to load projects.";

  }

}

/* ==========================================
   LEADERBOARD
========================================== */

function leaderRow(member, index, currentUid) {

  const rankClass =
    index === 0 ? "first" :
    index === 1 ? "second" :
    index === 2 ? "third" : "";

  const isMe = member.uid === currentUid;

  return `
    <div class="leader-row">

      <div class="leader-left">

        <div class="rank ${rankClass}">
          ${index + 1}
        </div>

        <div>

          <div class="leader-name">
            ${esc(member.displayName || member.email || "Member")}
            ${isMe ? " · YOU" : ""}
          </div>

          <div class="leader-department">
            ${esc(member.department || "Member")}
          </div>

        </div>

      </div>

      <div class="leader-points">
        ${Number(member.points || 0).toLocaleString()} pts
      </div>

    </div>
  `;
}

async function loadLeaderboard(member, user) {

  if (!member.department) {

    $("leaderboard").innerHTML =
      "<p>Your department has not yet been assigned.</p>";

    $("fullLeaderboard").innerHTML =
      "<p>Your department has not yet been assigned.</p>";

    $("departmentLeaderboard").innerHTML =
      "<p>Your department has not yet been assigned.</p>";

    $("rankValue").textContent = "—";

    return;
  }

  try {

    const membersQuery = query(
      collection(db, "members"),
      where("department", "==", member.department),
      where("approved", "==", true)
    );

    const snapshot = await getDocs(membersQuery);

    const members = snapshot.docs.map(docSnap => ({
      uid: docSnap.id,
      ...docSnap.data()
    }));

    members.sort((a, b) =>
      Number(b.points || 0) - Number(a.points || 0)
    );

    const rank = members.findIndex(person =>
      person.uid === user.uid
    ) + 1;

    $("rankValue").textContent =
      rank > 0 ? "#" + rank : "—";

    if (!members.length) {

      const empty = "<p>No leaderboard entries yet.</p>";

      $("leaderboard").innerHTML = empty;
      $("fullLeaderboard").innerHTML = empty;
      $("departmentLeaderboard").innerHTML = empty;

      return;
    }

    // Overview: top 5
    $("leaderboard").innerHTML =
      members.slice(0, 5)
        .map((person, index) =>
          leaderRow(person, index, user.uid)
        )
        .join("");

    // Full ranking
    $("fullLeaderboard").innerHTML =
      members.map((person, index) =>
        leaderRow(person, index, user.uid)
      ).join("");

    // Department ranking
    $("departmentLeaderboard").innerHTML =
      members.map((person, index) =>
        leaderRow(person, index, user.uid)
      ).join("");

  } catch (error) {

    console.error("Leaderboard error:", error);

    $("leaderboard").innerHTML =
      "<p>Unable to load leaderboard.</p>";

    $("fullLeaderboard").innerHTML =
      "<p>Unable to load leaderboard.</p>";

    $("departmentLeaderboard").innerHTML =
      "<p>Unable to load leaderboard.</p>";

  }

}

/* ==========================================
   ANNOUNCEMENTS
========================================== */

async function loadUpdates() {

  try {

    const announcementsQuery = query(
      collection(db, "announcements"),
      orderBy("createdAt", "desc"),
      limit(5)
    );

    const snapshot = await getDocs(announcementsQuery);

    if (snapshot.empty) {

      $("updates").innerHTML = `
        <div class="update-item">
          <div class="update-date">WELCOME</div>
          <h3>Welcome to IgMa+ Portal</h3>
          <p>Your department updates will appear here.</p>
        </div>
      `;

      return;
    }

    $("updates").innerHTML = snapshot.docs.map(docSnap => {

      const announcement = docSnap.data();

      return `
        <div class="update-item">

          <div class="update-date">
            ${formatDate(announcement.createdAt)}
          </div>

          <h3>
            ${esc(announcement.title || "Announcement")}
          </h3>

          <p>
            ${esc(announcement.message || announcement.description || "")}
          </p>

        </div>
      `;

    }).join("");

  } catch (error) {

    console.warn("Announcements unavailable:", error);

    $("updates").innerHTML = `
      <div class="update-item">
        <div class="update-date">IGMA+</div>
        <h3>Welcome to your member portal</h3>
        <p>Department updates will appear here.</p>
      </div>
    `;

  }

}

/* ==========================================
   AUTH STATE
========================================== */

onAuthStateChanged(auth, async user => {

  if (!user) {

    $("auth").style.display = "flex";
    $("dashboard").classList.remove("active");

    openPage("overview-page");

    return;
  }

  $("auth").style.display = "none";
  $("dashboard").classList.add("active");

  try {

    const memberRef = doc(
      db,
      "members",
      user.uid
    );

    const memberSnap = await getDoc(memberRef);

    // CREATE MEMBER IF MISSING
    if (!memberSnap.exists()) {

      const newMember = {
        email: user.email,
        displayName: user.displayName || "",
        department: "",
        role: "member",
        approved: false,
        points: 0,
        createdAt: new Date()
      };

      await setDoc(memberRef, newMember);

      loadProfile(user, newMember);

      $("contributionMessage").textContent =
        "Welcome to IgMa+!";

      $("completedCount").textContent = "0";
      $("progressCount").textContent = "0";
      $("totalPoints").textContent = "0";

      $("projects").innerHTML = `
        <div class="project-card">
          <h3>Awaiting approval</h3>
          <p>Your projects will appear after your account is approved.</p>
        </div>
      `;

      $("allProjects").textContent =
        "Projects will be available after approval.";

      $("leaderboard").textContent =
        "Available after approval.";

      $("fullLeaderboard").textContent =
        "Available after approval.";

      $("departmentLeaderboard").textContent =
        "Available after approval.";

      await loadUpdates();

      return;
    }

    const member = memberSnap.data();

    // PROFILE
    loadProfile(user, member);

    const isAdmin =
      user.email === ADMIN_EMAIL;

    // APPROVAL CHECK
    if (!member.approved && !isAdmin) {

      $("contributionMessage").textContent =
        "Your account is awaiting approval.";

      $("completedCount").textContent = "0";
      $("progressCount").textContent = "0";

      $("totalPoints").textContent =
        Number(member.points || 0).toLocaleString();

      $("projects").innerHTML = `
        <div class="project-card">
          <h3>Account pending approval</h3>
          <p>Your administrator will approve your account before projects become available.</p>
        </div>
      `;

      $("allProjects").textContent =
        "Projects will be available after approval.";

      $("leaderboard").textContent =
        "Available after approval.";

      $("fullLeaderboard").textContent =
        "Available after approval.";

      $("departmentLeaderboard").textContent =
        "Available after approval.";

      $("adminnote").textContent = "";

      await loadUpdates();

      return;
    }

    // ADMIN IDENTIFICATION
    if (isAdmin) {

      $("adminnote").textContent =
        "Administrator account recognized.";

    } else {

      $("adminnote").textContent = "";

    }

    // PERSONAL GREETING
    const name = getMemberName(user, member);

    $("contributionMessage").textContent =
      "You're making things happen, " + firstName(name) + ".";

    // LOAD DASHBOARD CONTENT
    await Promise.all([
      loadProjects(user, member),
      loadLeaderboard(member, user),
      loadUpdates()
    ]);

  } catch (error) {

    console.error("Dashboard error:", error);

    $("projects").innerHTML = `
      <div class="project-card">
        <h3>Something went wrong</h3>
        <p>Unable to load your dashboard data.</p>
      </div>
    `;

    $("leaderboard").textContent =
      "Unable to load leaderboard.";

    $("profileName").textContent =
      "Unable to load profile.";

  }

});
