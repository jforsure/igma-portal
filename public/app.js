import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, signOut, sendPasswordResetEmail, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, query, where, getDocs, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
// Replace with your Firebase project's web config (Firebase Console > Project settings).
const firebaseConfig = {
  apiKey: "AIzaSyBvEnJquBEjVr3-jriDFia40Od7wkNtdd0",
  authDomain: "igma-portal-954bd.firebaseapp.com",
  projectId: "igma-portal-954bd",
  storageBucket: "igma-portal-954bd.firebasestorage.app",
  messagingSenderId: "1062483018148",
  appId: "1:1062483018148:web:1a5523a18d3df6d1d04131"
};
const ADMIN_EMAIL="jamesgabriel.magtoto@smcb.igma.edu";
const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app);
const $=id=>document.getElementById(id), msg=s=>$("message").textContent=s;
$("signin").onclick=async()=>{try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value)}catch(e){msg(e.message)}};
$("register").onclick=async()=>{try{const cred=await createUserWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);await setDoc(doc(db,"members",cred.user.uid),{email:cred.user.email,displayName:cred.user.displayName||"",department:"",role:"member",approved:false,createdAt:new Date()});msg("Account created. Await admin approval before portal access.")}catch(e){msg(e.message)}};
$("google").onclick=async()=>{try{const cred=await signInWithPopup(auth,new GoogleAuthProvider());const ref=doc(db,"members",cred.user.uid);if(!(await getDoc(ref)).exists())await setDoc(ref,{email:cred.user.email,displayName:cred.user.displayName||"",department:"",role:"member",approved:false,createdAt:new Date()})}catch(e){msg(e.message)}};
$("reset").onclick=async()=>{try{await sendPasswordResetEmail(auth,$("email").value.trim());msg("Password reset email sent.")}catch(e){msg(e.message)}};
$("logout").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async user=>{if(!user){$("auth").classList.remove("hide");$("dashboard").classList.add("hide");$("logout").classList.add("hide");return}
$("auth").classList.add("hide");$("logout").classList.remove("hide");$("dashboard").classList.remove("hide");
const ref=doc(db,"members",user.uid), snap=await getDoc(ref);if(!snap.exists()){await setDoc(ref,{email:user.email,displayName:user.displayName||"",department:"",role:"member",approved:false});return}
const m=snap.data();$("welcome").textContent=`Welcome, ${m.displayName||user.displayName||user.email}`;
$("profile").textContent=`${m.displayName||""} · ${m.department||"Department not assigned"} · ${m.approved?"Approved":"Awaiting approval"}`;
if(!m.approved&&user.email!==ADMIN_EMAIL){$("projects").textContent="Your account is awaiting admin approval."; $("leaderboard").textContent="Available after approval.";return}
const pq=query(collection(db,"projects"),where("memberUid","==",user.uid));const ps=await getDocs(pq);$("projects").innerHTML=ps.empty?"No projects assigned yet.":ps.docs.map(d=>{let x=d.data();return `<div class="row"><div><strong>${esc(x.title||"Project")}</strong><br><small>${esc(x.status||"")}</small></div><span>${x.points||0} pts</span></div>`}).join("");
if(m.department){const lq=query(collection(db,"members"),where("department","==",m.department),where("approved","==",true),orderBy("points","desc"),limit(20));try{const ls=await getDocs(lq);$("leaderboard").innerHTML=ls.docs.map((d,i)=>`<div class="row"><strong>#${i+1} ${esc(d.data().displayName||d.data().email||"Member")}</strong><span>${d.data().points||0} pts</span></div>`).join("")||"No leaderboard entries yet"}catch(e){$("leaderboard").textContent="Leaderboard setup pending (Firestore index may be required)."}
if(user.email===ADMIN_EMAIL){$("adminnote").textContent="Admin email recognized. Use Firebase Console / secured admin endpoints to manage accounts and project records in this starter.";}}
});
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
