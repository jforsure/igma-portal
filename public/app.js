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
   FIREBASE CONFIGURATION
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

/* ==========================================
   HELPERS
========================================== */

const $ = id => document.getElementById(id);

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

function getName(user, member) {
  return (
    member.displayName ||
    user.displayName ||
    user.email?.split("@")[0] ||
    "Member"
  );
}

function getFirstName(fullName) {
  return String(fullName).trim().split(/\s+/)[0] || "Member";
}

function formatDate(date) {
  if (!date) return "RECENTLY";

  let d;

  if (date.toDate) {
    d = date.toDate();
  } else if (date.seconds) {
    d = new Date(date.seconds * 1000);
  } else {
    d = new Date(date);
  }

  if (isNaN(d.getTime())) return "RECENTLY";

  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  }).toUpperCase();
}

function normalizedStatus(status) {
  return String(status || "In Progress").toLowerCase().trim();
}

function isCompleted(status) {
  const s = normalizedStatus(status);

  return (
    s === "completed" ||
    s === "complete" ||
    s === "done" ||
    s === "finished"
  );
}

function getProgress(project) {
  if (isCompleted(project.status)) return 100;

  const value = Number(project.progress ?? project.percentage ?? 0);

  return Math.max(0, Math.min(100, value));
}

function getStatusLabel(status) {
  if (isCompleted(status)) return "COMPLETED";

  const s = normalizedStatus(status);

  if (s.includes("pending")) return "PENDING";
  if (s.includes("review")) return "FOR REVIEW";
  if (s.includes("cancel")) return "CANCELLED";

  return "IN PROGRESS";
}

/* ==========================================
   NAVIGATION
========================================== */

function openPage(pageId) {

  document.querySelectorAll(".content-page").forEach(page => {
    page.classList.remove("active");
  });

  const selected = $(pageId);

  if (selected) {
    selected.classList.add("active");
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

  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });

});

document.querySelectorAll("[data-goto]").forEach(button => {

  button.addEventListener("click", () => {
    openPage(button.dataset.goto);
  });

});

$("profileShortcut").onclick = () => {
  openPage("profile-page");
};

/* ==========================================
   EMAIL SIGN IN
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

    msg("Creating your account...");

    const email = $("email").value.trim();
    const password = $("password").value;

    if (!email || !password) {
      msg("Enter your email and password.");
      return;
    }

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

    msg("Account created successfully. Awaiting admin approval.");

  } catch (error) {

    msg("Registration error: " + error.message);

  }

};

/* ==========================================
   GOOGLE SIGN IN
========================================== */

$("google").onclick = async () => {

  try {

    msg("Opening Google sign-in...");

    const provider = new GoogleAuthProvider();

    const credential = await signInWithPopup(auth, provider);

    const memberRef = doc(db, "members", credential.user.uid);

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

  } catch (error) {

    msg(error.message);

  }

};

/* ==========================================
   PROJECT DISPLAY
========================================== */

function createProjectCard(project) {

  const completed = isCompleted(project.status);
  const progress = getProgress(project);
  const title = esc(project.title || "Untitled project");
  const category = esc(
    project.department ||
    project.category ||
    project.type ||
    "Creative Project"
  );

  const points = Number(project.points || 0);
  const status = getStatusLabel(project.status);

  const date = formatDate(
    project.completedAt ||
    project.updatedAt ||
    project.createdAt
  );

  const progressLabel = completed
    ? "Project complete"
    : project.description
      ? esc(project.description)
      : "Work in progress";

  return `
    <div class="project-card">

      <div class="project-meta">

        <span class="project-status">
          ${status}${completed && date ? " · " + date : ""}
        </span>

        <span class="project-points">
          +${points} pts
        </span>

      </div>

      <h3>${title}</h3>

      <p>${category}</p>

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

function renderProjects(projects) {

  const completedProjects = projects.filter(project =>
    isCompleted(project.status)
  );

  const ongoingProjects = projects.filter(project =>
    !isCompleted(project.status)
  );

  $("completedCount").textContent =
    completedProjects.length;

  $("progressCount").textContent =
    ongoingProjects.length;

  const projectPoints = projects.reduce((total, project) => {
    return total + Number(project.points || 0);
  }, 0);

  $("totalPoints").textContent = projectPoints;

  if (!projects.length) {

    $("projects").innerHTML = `
      <div class="project-card">
        <h3>No projects yet</h3>
        <p>Your assigned projects will appear here.</p>
      </div>
    `;

    $("allProjects").innerHTML = `
      <div class="project-card">
        <h3>No projects assigned</h3>
        <p>Check back when your department assigns projects.</p>
      </div>
    `;

    return;
  }

  // Dashboard preview
  const recentProjects = projects.slice(0, 4);

  $("projects").innerHTML = recentProjects
    .map(createProjectCard)
    .join("");

  // Full project page
  $("allProjects").innerHTML = projects
    .map(createProjectCard)
    .join("");

}

/* ==========================================
   LEADERBOARD
========================================== */

function renderLeaderboard(members, currentUid) {

  if (!members.length) {

    $("leaderboard").innerHTML =
      `<p class="leader-department">No leaderboard entries yet.</p>`;

    $("fullLeaderboard").innerHTML =
      `<p>No leaderboard entries yet.</p>`;

    $("departmentLeaderboard").innerHTML =
      `<p>No leaderboard entries yet.</p>`;

    $("rankValue").textContent = "—";

    return;
  }

  // Sort by points
  members.sort((a, b) => {
    return Number(b.points || 0) - Number(a.points || 0);
  });

  const currentRank = members.findIndex(member =>
    member.uid === currentUid
  ) + 1;

  $("rankValue").textContent =
    currentRank > 0 ? "#" + currentRank : "—";

  function createLeaderRow(member, index) {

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

  // Dashboard shows top five
  $("leaderboard").innerHTML = members
    .slice(0, 5)
    .map(createLeaderRow)
    .join("");

  // Full leaderboard page
  $("fullLeaderboard").innerHTML = members
    .map(createLeaderRow)
    .join("");

  // Department page
  $("departmentLeaderboard").innerHTML = members
    .map(createLeaderRow)
    .join("");

}

/* ==========================================
   DEPARTMENT LEADERBOARD
========================================== */

async function loadLeaderboard(member, user) {

  if (!member.department) {

    $("leaderboard").innerHTML =
      `<p class="leader-department">
        Your department has not yet been assigned.
      </p>`;

    $("fullLeaderboard").innerHTML =
      `<p>Your department has not yet been assigned.</p>`;

    $("departmentLeaderboard").innerHTML =
      `<p>Your department has not yet been assigned.</p>`;

    $("rankValue").textContent = "—";

    return;
  }

  try {

    const leaderboardQuery = query(
      collection(db, "members"),
      where("department", "==", member.department),
      where("approved", "==", true)
    );

    const snapshot = await getDocs(leaderboardQuery);

    const members = snapshot.docs.map(docSnap => ({
      uid: docSnap.id,
      ...docSnap.data()
    }));

    renderLeaderboard(members, user.uid);

  } catch (error) {

    console.error("Leaderboard error:", error);

    $("leaderboard").innerHTML =
      `<p class="leader-department">
        Unable to load leaderboard.
      </p>`;

    $("fullLeaderboard").innerHTML =
      `<p>Unable to load leaderboard.</p>`;

    $("departmentLeaderboard").innerHTML =
      `<p>Unable to load leaderboard.</p>`;

  }

}

/* ==========================================
   DEPARTMENT UPDATES
========================================== */

async function loadUpdates() {

  const updatesContainer = $("updates");

  try {

    const updatesQuery = query(
      collection(db, "announcements"),
      orderBy("createdAt", "desc"),
      limit(5)
    );

    const snapshot = await getDocs(updatesQuery);

    if (snapshot.empty) {

      updatesContainer.innerHTML = `
        <div class="update-item">
          <div class="update-date">WELCOME</div>
          <h3>Welcome to IgMa+ Portal</h3>
          <p>Your team announcements will appear here.</p>
        </div>
      `;

      return;
    }

    updatesContainer.innerHTML = snapshot.docs
      .map(docSnap => {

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

      })
      .join("");

  } catch (error) {

    console.log("Announcements collection unavailable:", error);

    updatesContainer.innerHTML = `
      <div class="update-item">
        <div class="update-date">IGMA+</div>
        <h3>Welcome to your member portal</h3>
        <p>Your projects, contributions, and updates will appear here.</p>
      </div>
    `;

  }

}

/* ==========================================
   PROFILE
========================================== */

function renderProfile(user, member) {

  const name = getName(user, member);
  const firstName = getFirstName(name);

  $("welcomeName").textContent =
    firstName.toUpperCase() + ".";

  $("headerName").textContent = name;

  $("headerDepartment").textContent =
    member.department || "Department not assigned";

  $("avatar").textContent =
    firstName.charAt(0).toUpperCase();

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
      ? `You are part of the ${member.department}. Your department's projects, contributions, and rankings will be displayed here.`
      : "Your department has not yet been assigned. Please wait for the administrator to update your account.";

}

/* ==========================================
   MEMBER PROJECTS
========================================== */

async function loadProjects(user) {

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

    // Sort newest first if date is available
    projects.sort((a, b) => {

      const dateA = a.updatedAt?.seconds ||
        a.createdAt?.seconds || 0;

      const dateB = b.updatedAt?.seconds ||
        b.createdAt?.seconds || 0;

      return dateB - dateA;

    });

    renderProjects(projects);

  } catch (error) {

    console.error("Project loading error:", error);

    $("projects").innerHTML =
      `<div class="project-card">
        <h3>Unable to load projects</h3>
        <p>Please check your connection.</p>
      </div>`;

    $("allProjects").textContent =
      "Unable to load projects.";

  }

}

/* ==========================================
   DASHBOARD AUTH STATE
========================================== */

onAuthStateChanged(auth, async user => {

  if (!user) {

    $("auth").classList.remove("hide");
    $("dashboard").classList.add("hide");

    return;
  }

  $("auth").classList.add("hide");
  $("dashboard").classList.remove("hide");

  try {

    const memberRef = doc(db, "members", user.uid);
    const memberSnap = await getDoc(memberRef);

    // CREATE MISSING MEMBER PROFILE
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

      renderProfile(user, newMember);

      $("contributionMessage").textContent =
        "Welcome to IgMa+!";

      $("projects").innerHTML = `
        <div class="project-card">
          <h3>Awaiting approval</h3>
          <p>Your projects will become available after approval.</p>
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

    const member = memberSnap.data();

    // RENDER PROFILE
    renderProfile(user, member);

    const isAdmin = user.email === ADMIN_EMAIL;

    // APPROVAL CHECK
    if (!member.approved && !isAdmin) {

      $("contributionMessage").textContent =
        "Your account is awaiting approval.";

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

    // ADMIN MESSAGE
    if (isAdmin) {

      $("adminnote").textContent =
        "Administrator account recognized.";

    } else {

      $("adminnote").textContent = "";

    }

    // LOAD DATA
    await Promise.all([
      loadProjects(user),
      loadLeaderboard(member, user),
      loadUpdates()
    ]);

    // PERSONAL SUMMARY
    const firstName = getFirstName(getName(user, member));

    $("contributionMessage").textContent =
      `You're making things happen, ${firstName}.`;

  } catch (error) {

    console.error("Dashboard error:", error);

    $("profile").textContent =
      "Error loading profile: " + error.message;

    $("projects").textContent =
      "Unable to load projects.";

    $("leaderboard").textContent =
      "Unable to load leaderboard.";

  }

});
