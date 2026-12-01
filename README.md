# IgMa Portal Firebase Starter

This starter provides a basic Firebase Authentication + Firestore member portal.

## 1. Create Firebase project
- Firebase Console: https://console.firebase.google.com/
- Create project, add a Web app, copy its config into `public/app.js`.
- Enable Authentication: Email/Password and Google.
- Create Firestore database.
- Enable Storage if using file uploads later.

## 2. Install Firebase CLI
Install Node.js, then:
```bash
npm install -g firebase-tools
firebase login
firebase use --add
```
Copy `.firebaserc.example` to `.firebaserc` and set project ID, or use `firebase use --add`.
Deploy rules and site:
```bash
firebase deploy --only firestore:rules,storage:rules,hosting
```

## 3. Admin and approval
The rules identify the designated admin by verified Firebase Auth email:
`jamesgabriel.magtoto@smcb.igma.edu`

Create a member using sign-up, then in Firestore `members/{uid}`, set `approved: true`, assign `department`, and initialize `points: 0`. Admin-only Firestore writes are enforced in the rules.

## Important
This is a starter, not a production-ready complete admin console. Email-based admin recognition in rules is suitable for initial bootstrap only; for production, use Firebase custom claims assigned using a trusted Admin SDK environment and enforce claims in rules. Keep service-account credentials private. Never expose Admin SDK keys in frontend files. Configure App Check, billing alerts, backups, and appropriate privacy notice before launch.

## Data model (suggested)
- `members/{uid}`: displayName, email, department, role, approved, points
- `projects/{projectId}`: title, description, memberUid, department, status, points, completedAt
- `announcements/{id}`: title, body, createdAt
