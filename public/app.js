
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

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

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const signInButton = document.getElementById("signInButton");
const messageBox = document.getElementById("message");

function showMessage(message, type) {
  messageBox.textContent = message;
  messageBox.className = "message " + type;
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  signInButton.disabled = true;
  signInButton.textContent = "SIGNING IN...";

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    showMessage(
      "Sign-in successful! Welcome, " + result.user.email,
      "success"
    );

    // Dashboard integration will be added next.

  } catch (error) {
    console.error("Firebase login error:", error.code);

    const errors = {
      "auth/invalid-credential": "Incorrect email or password.",
      "auth/wrong-password": "Incorrect password.",
      "auth/user-not-found": "Account not found.",
      "auth/invalid-email": "Please enter a valid email address.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/too-many-requests": "Too many attempts. Try again later.",
      "auth/network-request-failed": "Check your internet connection.",
      "auth/operation-not-allowed": "Email and Password sign-in is not enabled."
    };

    showMessage(
      errors[error.code] || "Unable to sign in. Please try again.",
      "error"
    );

  } finally {
    signInButton.disabled = false;
    signInButton.textContent = "IGMA+ SIGN IN";
  }
});
