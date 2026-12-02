
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

const db = getFirestore();
const auth = getAuth();

exports.createMemberAccount = onCall(
  { region: "asia-southeast1", maxInstances: 5 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Please sign in first.");
    }

    const adminUid = request.auth.uid;
    const adminDoc = await db.collection("members").doc(adminUid).get();

    if (!adminDoc.exists || adminDoc.data().role !== "admin") {
      throw new HttpsError("permission-denied", "Administrator access required.");
    }

    const { name, email, department, password } = request.data || {};

    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !email.includes("@") ||
      typeof department !== "string" || !department.trim() ||
      typeof password !== "string" || password.length < 8
    ) {
      throw new HttpsError("invalid-argument", "Please provide a name, valid email, department, and password of at least 8 characters.");
    }

    const cleanEmail = email.trim().toLowerCase();

    let createdUser;

    try {
      createdUser = await auth.createUser({
        email: cleanEmail,
        password,
        displayName: name.trim(),
        emailVerified: false,
        disabled: false
      });

      await db.collection("members").doc(createdUser.uid).set({
        name: name.trim(),
        email: cleanEmail,
        department: department.trim(),
        role: "member",
        points: 0,
        active: true,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: adminUid
      });

      return {
        success: true,
        uid: createdUser.uid,
        email: cleanEmail
      };
    } catch (error) {
      if (createdUser) {
        await auth.deleteUser(createdUser.uid).catch(() => {});
      }

      if (error.code === "auth/email-already-exists") {
        throw new HttpsError("already-exists", "This email already has an account.");
      }

      console.error("Member creation failed:", error);
      throw new HttpsError("internal", "Unable to create member account.");
    }
  }
);
