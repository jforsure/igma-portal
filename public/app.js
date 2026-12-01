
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

// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyBvEnJquBEjVr3-jriDFia40Od7wkNtdd0",
  authDomain: "igma-portal-954bd.firebaseapp.com",
  projectId: "igma-portal-954bd",
  storageBucket: "igma-portal-954bd.firebasestorage.app",
  messagingSenderId: "1062483018148",
  appId: "1:1062483018148:web:1a5523a18d3df6d1d04131"
};

// INITIALIZE
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const ADMIN_EMAIL = "jamesgabriel.magtoto@smcb.igma.edu";

const $ = id => document.getElementById(id);

function msg(text) {
  $("message").textContent = text;
}

// ESCAPE HTML
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

// SIGN IN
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

// REQUEST ACCOUNT
$("register").onclick = async () => {
  try {
    msg("Creating your account...");

    const email = $("email").value.trim();
    const password = $("password").value;

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await setDoc(doc(db, "members", credential.user.uid), {
      email: credential.user.email,
      displayName: credential.user.displayName || "",
      department: "",
      role: "member",
      approved: false,
      points: 0,
      createdAt: new Date()
    });

    msg("Account requested successfully. Await admin approval.");
  } catch (error) {
    msg("Registration error: " + error.message);
  }
};

// GOOGLE SIGN IN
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

// PASSWORD RESET
$("reset").onclick = async () => {
  try {
    const email = $("email").value.trim();

    if (!email) {
      msg("Enter your email address first.");
      return;
    }

    await sendPasswordResetEmail(auth, email);

    msg("Password reset email sent.");
  } catch (error) {
    msg("Reset error: " + error.message);
  }
};

// LOGOUT
$("logout").onclick = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    msg(error.message);
  }
};

// AUTH STATE
onAuthStateChanged(auth, async user => {

  if (!user) {
    $("auth").classList.remove("hide");
    $("dashboard").classList.add("hide");
    $("logout").classList.add("hide");
    return;
  }

  $("auth").classList.add("hide");
  $("dashboard").classList.remove("hide");
  $("logout").classList.remove("hide");

  try {

    const memberRef = doc(db, "members", user.uid);
    const memberSnap = await getDoc(memberRef);

    // CREATE MISSING MEMBER PROFILE
    if (!memberSnap.exists()) {
      await setDoc(memberRef, {
        email: user.email,
        displayName: user.displayName || "",
        department: "",
        role: "member",
        approved: false,
        points: 0,
        createdAt: new Date()
      });

      $("welcome").textContent =
        "WELCOME, " + (user.displayName || user.email);

      $("profile").textContent =
        "Your account is awaiting admin approval.";

      $("projects").textContent =
        "Projects will be available after approval.";

      $("leaderboard").textContent =
        "Leaderboard will be available after approval.";

      return;
    }

    const member = memberSnap.data();

    // WELCOME
    const displayName =
      member.displayName || user.displayName || user.email;

    $("welcome").textContent = "WELCOME BACK, " + displayName;

    $("profile").textContent =
      `${member.displayName || user.displayName || ""} · ` +
      `${member.department || "Department not assigned"} · ` +
      `${member.approved ? "Approved member" : "Awaiting approval"}`;

    // PENDING APPROVAL
    if (!member.approved && user.email !== ADMIN_EMAIL) {

      $("projects").textContent =
        "Your account is awaiting admin approval.";

      $("leaderboard").textContent =
        "Available after approval.";

      $("adminnote").textContent = "";

      return;
    }

    // LOAD PROJECTS
    const projectQuery = query(
      collection(db, "projects"),
      where("memberUid", "==", user.uid)
    );

    const projectSnapshot = await getDocs(projectQuery);

    if (projectSnapshot.empty) {
      $("projects").textContent = "No projects assigned yet.";
    } else {

      $("projects").innerHTML = projectSnapshot.docs.map(docSnap => {

        const project = docSnap.data();

        return `
          <div class="project-row">
            <div>
              <strong>${esc(project.title || "Untitled project")}</strong>
              <br>
              <small>${esc(project.status || "No status")}</small>
            </div>
            <span>${Number(project.points || 0)} pts</span>
          </div>
        `;
      }).join("");
    }

    // LOAD DEPARTMENT LEADERBOARD
    if (member.department) {

      const leaderboardQuery = query(
        collection(db, "members"),
        where("department", "==", member.department),
        where("approved", "==", true),
        orderBy("points", "desc"),
        limit(20)
      );

      try {

        const leaderboardSnapshot =
          await getDocs(leaderboardQuery);

        if (leaderboardSnapshot.empty) {
          $("leaderboard").textContent =
            "No leaderboard entries yet.";
        } else {

          $("leaderboard").innerHTML =
            leaderboardSnapshot.docs.map((docSnap, index) => {

              const person = docSnap.data();

              return `
                <div class="leader-row">
                  <div>
                    <strong>#${index + 1} ${esc(
                      person.displayName || person.email || "Member"
                    )}</strong>
                  </div>
                  <span>${Number(person.points || 0)} pts</span>
                </div>
              `;
            }).join("");
        }

      } catch (error) {
        $("leaderboard").textContent =
          "Leaderboard setup pending.";
      }

    } else {

      $("leaderboard").textContent =
        "Your department has not yet been assigned.";
    }

    // ADMIN NOTICE
    if (user.email === ADMIN_EMAIL) {
      $("adminnote").textContent =
        "Admin account recognized.";
    }

  } catch (error) {

    $("profile").textContent =
      "Error loading profile: " + error.message;

    $("projects").textContent =
      "Unable to load projects.";

    $("leaderboard").textContent =
      "Unable to load leaderboard.";
  }
});
