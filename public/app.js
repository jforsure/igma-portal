
import { initializeApp } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword
} from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Your IgMa Portal Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBvEnJquBEjVr3-jriDFia40Od7wkNtdd0",
  authDomain: "igma-portal-954bd.firebaseapp.com",
  projectId: "igma-portal-954bd",
  storageBucket: "igma-portal-954bd.firebasestorage.app",
  messagingSenderId: "1062483018148",
  appId: "1:1062483018148:web:1a5523a18d3df6d1d04131"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Get page elements
const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const signInButton = document.getElementById("signInButton");
const messageBox = document.getElementById("message");

// Display messages
function showMessage(message, type) {
  messageBox.textContent = message;
  messageBox.className = "message " + type;
}

// Login
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("Please enter your email and password.", "error");
    return;
  }

  signInButton.disabled = true;
  signInButton.textContent = "SIGNING IN...";

  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = userCredential.user;

    showMessage(
      "Welcome! Authentication successful for " + user.email,
      "success"
    );

    // Dashboard navigation can be added here
    // once your dashboard page is ready.

  } catch (error) {
    console.error("Login error:", error.code, error.message);

    let errorMessage = "Unable to sign in. Please try again.";

    switch (error.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        errorMessage = "Incorrect email or password.";
        break;

      case "auth/invalid-email":
        errorMessage = "Please enter a valid email address.";
        break;

      case "auth/user-disabled":
        errorMessage = "This account has been disabled.";
        break;

      case "auth/too-many-requests":
        errorMessage = "Too many attempts. Please try again later.";
        break;

      case "auth/network-request-failed":
        errorMessage = "Network error. Check your internet connection.";
        break;

      case "auth/operation-not-allowed":
        errorMessage = "Email/Password sign-in is not enabled in Firebase.";
        break;
    }

    showMessage(errorMessage, "error");

  } finally {
    signInButton.disabled = false;
    signInButton.textContent = "IGMA+ SIGN IN";
  }
});
