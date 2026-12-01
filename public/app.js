import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signInWithPopup,GoogleAuthProvider,signOut,sendPasswordResetEmail,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {getFirestore,doc,setDoc,getDoc,collection,query,where,getDocs,orderBy,limit} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

const firebaseConfig={
apiKey:'AIzaSyBvEnJquBEjVr3-jriDFia40Od7wkNtdd0',
authDomain:'igma-portal-954bd.firebaseapp.com',
projectId:'igma-portal-954bd',
storageBucket:'igma-portal-954bd.firebasestorage.app',
messagingSenderId:'1062483018148',
appId:'1:1062483018148:web:1a5523a18d3df6d1d04131'
};

const ADMIN_EMAIL='jamesgabriel.magtoto@smcb.igma.edu';
const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=getFirestore(app);
const $=id=>document.getElementById(id);
const msg=s=>$('message').textContent=s;

$('signin').onclick=async()=>{
try{
await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);
}catch(e){msg(e.message)}
};

$('register').onclick=async()=>{
try{
const c=await createUserWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);
await setDoc(doc(db,'members',c.user.uid),{
email:c.user.email,
displayName:'',
department:'',
role:'member',
approved:false,
points:0,
createdAt:new Date()
});
msg('Account created. Await admin approval.');
}catch(e){msg(e.message)}
};

$('google').onclick=async()=>{
try{
const c=await signInWithPopup(auth,new GoogleAuthProvider());
const r=doc(db,'members',c.user.uid);
if(!(await getDoc(r)).exists()){
await setDoc(r,{
email:c.user.email,
displayName:c.user.displayName||'',
department:'',
role:'member',
approved:false,
points:0,
createdAt:new Date()
});
}
}catch(e){msg(e.message)}
};

$('reset').onclick=async()=>{
try{
await sendPasswordResetEmail(auth,$('email').value.trim());
msg('Password reset email sent.');
}catch(e){msg(e.message)}
};

$('logout').onclick=()=>signOut(auth);

onAuthStateChanged(auth,async user=>{
if(!user){
$('auth').classList.remove('hide');
$('dashboard').classList.add('hide');
return;
}

$('auth').classList.add('hide');
$('dashboard').classList.remove('hide');

const ref=doc(db,'members',user.uid);
const snap=await getDoc(ref);

if(!snap.exists()){
await setDoc(ref,{
email:user.email,
displayName:user.displayName||'',
department:'',
role:'member',
approved:false,
points:0
});
$('dashboard').classList.add('hide');
$('auth').classList.remove('hide');
msg('Profile created. Awaiting approval.');
return;
}

const m=snap.data();

if(!m.approved&&user.email!==ADMIN_EMAIL){
$('welcomeName').textContent=(m.displayName||user.email)+'.';
$('profile').textContent='Your account is awaiting admin approval.';
$('projects').innerHTML='<div class="panel">Account awaiting approval.</div>';
$('leaderboard').textContent='Available after approval.';
return;
}

const name=m.displayName||user.displayName||user.email;
$('userName').textContent=name;
$('welcomeName').textContent=name+'.';
$('avatar').textContent=name.charAt(0).toUpperCase();
$('profile').textContent=(m.department||'Department not assigned')+' · Member contribution overview';
$('points').textContent=m.points||0;

try{
const ps=await getDocs(query(collection(db,'projects'),where('memberUid','==',user.uid)));
let done=0,ongoing=0;

ps.docs.forEach(d=>{
let x=d.data();
if((x.status||'').toLowerCase().includes('complete'))done++;
else ongoing++;
});

$('completed').textContent=done;
$('progressCount').textContent=ongoing;

$('projects').innerHTML=ps.empty
?'No projects assigned yet.'
:ps.docs.map(d=>{
let x=d.data();
let pct=Number(x.progress||((x.status||'').toLowerCase().includes('complete')?100:0));
return `<article class="project">
<span class="pts">+${x.points||0} pts</span>
<div class="tag">${esc(x.status||'PROJECT')}</div>
<h3>${esc(x.title||'Project')}</h3>
<p>${esc(x.department||m.department||'IgMa')} · ${esc(x.type||'')}</p>
<div class="bar"><span style="width:${Math.min(100,Math.max(0,pct))}%"></span></div>
<div class="footrow"><span>${esc(x.note||x.status||'Project update')}</span><span>${pct}%</span></div>
</article>`;
}).join('');

}catch(e){
$('projects').innerHTML='Projects will appear once your access is configured.';
}

if(m.department){
try{
const ls=await getDocs(query(
collection(db,'members'),
where('department','==',m.department),
where('approved','==',true),
orderBy('points','desc'),
limit(10)
));

$('leaderboard').innerHTML=ls.empty
?'No leaderboard entries yet.'
:ls.docs.map((d,i)=>{
let x=d.data();
return `<div class="rankrow">
<div class="ranknum">${i+1}</div>
<div class="person">${esc(x.displayName||x.email||'Member')}<small>${esc(x.department||'')}</small></div>
<div class="score">${x.points||0} pts</div>
</div>`;
}catch(e){
$('leaderboard').textContent='Leaderboard setup pending.';
}
}

try{
const as=await getDocs(query(
collection(db,'announcements'),
orderBy('createdAt','desc'),
limit(5)
));

if(!as.empty){
$('announcements').innerHTML=as.docs.map(d=>{
let x=d.data();
return `<div class="update">
<small>${esc(x.dateLabel||'DEPARTMENT UPDATE')}</small>
<h3>${esc(x.title||'Update')}</h3>
<p>${esc(x.message||'')}</p>
</div>`;
}).join('');
}
}catch(e){}

if(user.email===ADMIN_EMAIL){
$('adminnote').textContent='Admin account recognized; management tools need a separate secured setup.';
}
});

function esc(s){
return String(s??'').replace(/[&<>"']/g,c=>({
'&':'&amp;',
'<':'&lt;',
'>':'&gt;',
'"':'&quot;',
"'":'&#39;'
}[c]));
}
