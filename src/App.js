import { useState, useEffect, useCallback, useMemo } from "react";
import { collection, doc, addDoc, updateDoc, onSnapshot, setDoc, query, orderBy, writeBatch } from "firebase/firestore";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail } from "firebase/auth";
import { db, auth } from "./firebase";

const DAYS=["Dom","Seg","Ter","Qua","Qui","Sex","Sab"];
const MONTHS=["Janeiro","Fevereiro","Marco","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
function formatDate(d){return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0")+"/"+d.getFullYear();}
function dateKey(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function parseKey(k){const[y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d);}
function sameDay(a,b){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
function genSlots(start,end){const slots=[];const[sh]=start.split(":").map(Number);const[eh]=end.split(":").map(Number);for(let h=sh;h<eh;h++)slots.push(String(h).padStart(2,"0")+":00");return slots;}
function fmt(v){return"R$ "+Number(v).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});}
function formatPhone(v){const d=v.replace(/\D/g,"").slice(0,11);if(d.length<=2)return d;if(d.length<=7)return"("+d.slice(0,2)+") "+d.slice(2);return"("+d.slice(0,2)+") "+d.slice(2,7)+"-"+d.slice(7);}
function addDays(d,n){const r=new Date(d);r.setDate(r.getDate()+n);return r;}
function endOfYear(){const n=new Date();return new Date(n.getFullYear(),11,31);}
function downloadJSON(data,filename){const b=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=filename;a.click();URL.revokeObjectURL(u);}

const DEFAULT_CONFIG={professionalName:"Dr. Fabio Soares",specialty:"Psicologo",duration:50,breakBetween:10,workDays:[1,2,3,4,5],workStart:"08:00",workEnd:"18:00",sessionPrice:200,minAdvanceHours:24,vacationDates:[]};
const DEFAULT_CREDS={username:"fabio",password:"1234"};

function useFirebaseDoc(docPath,defaultVal){
  const[val,setVal]=useState(defaultVal);const[ready,setReady]=useState(false);
  useEffect(()=>{const ref=doc(db,docPath);const unsub=onSnapshot(ref,snap=>{if(snap.exists())setVal({...defaultVal,...snap.data()});else setVal(defaultVal);setReady(true);});return unsub;},[docPath]);
  const save=useCallback(async(data)=>{await setDoc(doc(db,docPath),data,{merge:true});},[docPath]);
  return[val,save,ready];
}
function useAppointments(){
  const[appointments,setAppointments]=useState([]);const[ready,setReady]=useState(false);
  useEffect(()=>{const q=query(collection(db,"appointments"),orderBy("createdAt","desc"));const unsub=onSnapshot(q,snap=>{setAppointments(snap.docs.map(d=>({id:d.id,...d.data()})));setReady(true);});return unsub;},[]);
  const addAppt=async(appt)=>{await addDoc(collection(db,"appointments"),{...appt,createdAt:new Date().toISOString()});};
  const addApptsBatch=async(appts)=>{const batch=writeBatch(db);appts.forEach(a=>{const ref=doc(collection(db,"appointments"));batch.set(ref,{...a,createdAt:new Date().toISOString()});});await batch.commit();};
  const updateAppt=async(id,data)=>{await updateDoc(doc(db,"appointments",id),data);};
  const cancelAllFuture=async(clientName,fromKey,allAppts)=>{const toCancel=allAppts.filter(a=>a.clientName===clientName&&a.status!=="cancelled"&&a.dateKey>=fromKey);const batch=writeBatch(db);toCancel.forEach(a=>{batch.update(doc(db,"appointments",a.id),{status:"cancelled"});});await batch.commit();return toCancel.length;};
  return[appointments,addAppt,addApptsBatch,updateAppt,cancelAllFuture,ready];
}
function usePatients(){
  const[patients,setPatients]=useState([]);const[ready,setReady]=useState(false);
  useEffect(()=>{const unsub=onSnapshot(collection(db,"patients"),snap=>{setPatients(snap.docs.map(d=>({id:d.id,...d.data()})));setReady(true);});return unsub;},[]);
  const savePatient=async(name,data)=>{const key=btoa(unescape(encodeURIComponent(name))).replace(/[^a-zA-Z0-9]/g,"_").slice(0,100);await setDoc(doc(db,"patients",key),data,{merge:true});};
  return[patients,savePatient,ready];
}
function useClientAuth(){
  const[user,setUser]=useState(undefined);
  useEffect(()=>{const unsub=onAuthStateChanged(auth,u=>setUser(u||null));return unsub;},[]);
  const register=async(email,password)=>createUserWithEmailAndPassword(auth,email,password);
  const login=async(email,password)=>signInWithEmailAndPassword(auth,email,password);
  const logout=async()=>signOut(auth);
  const resetPassword=async(email)=>sendPasswordResetEmail(auth,email);
  return{user,register,login,logout,resetPassword,ready:user!==undefined};
}

const css=`
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
  :root{--cream:#faf8f4;--ink:#1a1208;--sage:#7a9e7e;--sage-light:#c8deca;--sage-dark:#4d7452;--accent:#c06b3a;--accent-light:#f0d5c5;--muted:#8a8070;--card:#ffffff;--border:#e2dbd3;--red:#d94f3d;--red-light:#fde8e6;--yellow:#e8a83a;--yellow-light:#fdf3e0;--green:#2d7a3a;--green-light:#e6f4e8;--blue:#2255cc;--blue-light:#e8f0fe;}
  body{font-family:'DM Sans',sans-serif;background:var(--cream);color:var(--ink);min-height:100vh;}
  .app{min-height:100vh;display:flex;flex-direction:column;}
  .header{background:var(--ink);padding:0 2rem;display:flex;align-items:center;justify-content:space-between;height:64px;position:sticky;top:0;z-index:100;box-shadow:0 2px 20px rgba(0,0,0,0.3);}
  .logo{font-family:'Playfair Display',serif;color:var(--cream);font-size:1.4rem;letter-spacing:-0.02em;}.logo span{color:var(--sage-light);}
  .tab-bar{display:flex;gap:0.25rem;}
  .tab-btn{background:transparent;border:none;color:rgba(250,248,244,0.5);padding:0.5rem 1.25rem;border-radius:8px;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:0.85rem;font-weight:500;transition:all 0.2s;}
  .tab-btn:hover{color:var(--cream);background:rgba(255,255,255,0.08);}.tab-btn.active{background:var(--sage);color:white;}
  .main{flex:1;padding:2.5rem 2rem;max-width:1150px;margin:0 auto;width:100%;}
  .section-title{font-family:'Playfair Display',serif;font-size:1.8rem;font-weight:700;color:var(--ink);margin-bottom:0.4rem;letter-spacing:-0.03em;}
  .section-sub{color:var(--muted);font-size:0.9rem;margin-bottom:2rem;}
  .card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:1.5rem;box-shadow:0 2px 12px rgba(0,0,0,0.04);}
  .card-title{font-family:'Playfair Display',serif;font-size:1.1rem;margin-bottom:1.25rem;color:var(--ink);}
  .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;}
  label{display:block;font-size:0.82rem;font-weight:600;color:var(--muted);margin-bottom:0.4rem;letter-spacing:0.04em;text-transform:uppercase;}
  input,select,textarea{width:100%;padding:0.65rem 0.9rem;border:1.5px solid var(--border);border-radius:10px;font-family:'DM Sans',sans-serif;font-size:0.95rem;color:var(--ink);background:var(--cream);transition:border-color 0.2s;outline:none;}
  textarea{resize:vertical;min-height:90px;}
  input:focus,select:focus,textarea:focus{border-color:var(--sage);box-shadow:0 0 0 3px rgba(122,158,126,0.15);}
  input.err{border-color:var(--red);}.form-row{margin-bottom:1rem;}.req{color:var(--red);margin-left:2px;}
  .hint{font-size:0.75rem;color:var(--muted);margin-top:0.3rem;}.hint.err{color:var(--red);}
  .btn{display:inline-flex;align-items:center;gap:0.4rem;padding:0.65rem 1.4rem;border-radius:10px;border:none;font-family:'DM Sans',sans-serif;font-size:0.9rem;font-weight:600;cursor:pointer;transition:all 0.2s;text-decoration:none;}
  .btn-primary{background:var(--sage-dark);color:white;}.btn-primary:hover{background:var(--sage);transform:translateY(-1px);box-shadow:0 4px 12px rgba(77,116,82,0.35);}
  .btn-primary:disabled{background:var(--muted);cursor:not-allowed;transform:none;box-shadow:none;}
  .btn-ghost{background:transparent;color:var(--muted);border:1.5px solid var(--border);}.btn-ghost:hover{border-color:var(--sage);color:var(--sage-dark);}
  .btn-danger{background:var(--red);color:white;}.btn-danger:hover{background:#b83d2d;}
  .btn-yellow{background:var(--yellow);color:white;}.btn-green{background:#25D366;color:white;}.btn-sm{padding:0.4rem 0.9rem;font-size:0.8rem;}
  .login-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--ink);padding:1rem;}
  .login-card{background:white;border-radius:24px;padding:2.5rem;width:100%;max-width:420px;box-shadow:0 32px 80px rgba(0,0,0,0.4);animation:popIn 0.3s ease;}
  .login-logo{font-family:'Playfair Display',serif;font-size:1.6rem;color:var(--ink);margin-bottom:0.25rem;}.login-logo span{color:var(--sage);}
  .login-sub{color:var(--muted);font-size:0.88rem;margin-bottom:2rem;}
  .login-lock{font-size:2.5rem;margin-bottom:1.25rem;}
  .login-err{background:var(--red-light);color:var(--red);border-radius:10px;padding:0.65rem 1rem;font-size:0.88rem;margin-bottom:1rem;}
  .login-ok{background:var(--green-light);color:var(--green);border-radius:10px;padding:0.65rem 1rem;font-size:0.88rem;margin-bottom:1rem;}
  .eye-wrap{position:relative;}.eye-wrap input{padding-right:2.5rem;}
  .eye-btn{position:absolute;right:0.75rem;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--muted);font-size:1rem;padding:0;}
  .login-hint{margin-top:1.5rem;padding-top:1.25rem;border-top:1px solid var(--border);font-size:0.8rem;color:var(--muted);}
  .login-hint code{background:var(--cream);padding:0.15rem 0.45rem;border-radius:5px;}
  .login-tabs{display:flex;margin-bottom:1.5rem;border-bottom:1.5px solid var(--border);}
  .login-tab{flex:1;padding:0.6rem;background:transparent;border:none;border-bottom:2.5px solid transparent;font-family:'DM Sans',sans-serif;font-weight:600;font-size:0.88rem;color:var(--muted);cursor:pointer;margin-bottom:-1.5px;}
  .login-tab.active{border-bottom-color:var(--sage-dark);color:var(--sage-dark);}
  .cal-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:1.2rem;}
  .cal-month{font-family:'Playfair Display',serif;font-size:1.2rem;}
  .cal-nav{background:transparent;border:1.5px solid var(--border);border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:1rem;color:var(--muted);}
  .cal-nav:hover{border-color:var(--sage);color:var(--sage-dark);}
  .cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;}
  .cal-dow{text-align:center;font-size:0.72rem;font-weight:700;color:var(--muted);padding:0.3rem 0;text-transform:uppercase;letter-spacing:0.05em;}
  .cal-day{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:10px;font-size:0.88rem;cursor:pointer;border:1.5px solid transparent;transition:all 0.15s;}
  .cal-day:hover:not(.empty):not(.past):not(.blocked){background:var(--sage-light);border-color:var(--sage);}
  .cal-day.today{font-weight:700;color:var(--sage-dark);}.cal-day.selected{background:var(--sage-dark);color:white;}
  .cal-day.has-slots{position:relative;}.cal-day.has-slots::after{content:'';position:absolute;bottom:3px;left:50%;transform:translateX(-50%);width:5px;height:5px;border-radius:50%;background:var(--sage);}
  .cal-day.selected::after{background:white;}.cal-day.past{color:var(--border);cursor:default;}.cal-day.empty{cursor:default;}.cal-day.full::after{background:var(--accent);}
  .cal-day.blocked{background:#f5f0eb;color:var(--muted);cursor:not-allowed;}
  .slots-grid{display:flex;flex-wrap:wrap;gap:0.6rem;margin-top:1rem;}
  .slot{padding:0.5rem 1rem;border-radius:8px;font-size:0.88rem;font-weight:500;border:1.5px solid var(--border);cursor:pointer;transition:all 0.15s;background:white;}
  .slot.free{background:#f0faf1;border-color:var(--sage-light);}.slot.free:hover{border-color:var(--sage-dark);background:var(--sage-light);}
  .slot.occupied{background:#f5f0eb;color:var(--muted);border-color:var(--border);cursor:not-allowed;font-style:italic;}
  .slot.selected{background:var(--sage-dark);color:white;border-color:var(--sage-dark);}
  .slot.pro-booked{background:var(--accent-light);color:var(--accent);border-color:var(--accent);cursor:default;}
  .appt{display:flex;align-items:center;gap:1rem;padding:1rem 1.25rem;border-radius:12px;border:1.5px solid var(--border);background:white;margin-bottom:0.75rem;transition:box-shadow 0.15s;}
  .appt:hover{box-shadow:0 4px 16px rgba(0,0,0,0.07);}
  .appt-time{font-family:'Playfair Display',serif;font-size:1.1rem;min-width:60px;}
  .appt-info{flex:1;min-width:0;}.appt-name{font-weight:600;font-size:0.95rem;}
  .appt-detail{font-size:0.8rem;color:var(--muted);margin-top:0.15rem;display:flex;gap:0.75rem;flex-wrap:wrap;}
  .appt-actions{display:flex;gap:0.5rem;flex-wrap:wrap;flex-shrink:0;}
  .badge{display:inline-block;padding:0.2rem 0.65rem;border-radius:20px;font-size:0.75rem;font-weight:600;}
  .badge-pending{background:var(--yellow-light);color:var(--yellow);}.badge-confirmed{background:var(--green-light);color:var(--green);}
  .badge-cancelled{background:var(--red-light);color:var(--red);}.badge-paid{background:var(--green-light);color:var(--green);}
  .badge-unpaid{background:var(--red-light);color:var(--red);}.badge-partial{background:var(--yellow-light);color:var(--yellow);}
  .empty-state{text-align:center;padding:3rem 1rem;color:var(--muted);}.empty-icon{font-size:2.5rem;margin-bottom:0.75rem;}
  .toast{position:fixed;bottom:2rem;right:2rem;background:var(--ink);color:var(--cream);padding:0.9rem 1.5rem;border-radius:12px;font-size:0.9rem;z-index:999;box-shadow:0 8px 32px rgba(0,0,0,0.25);animation:slideIn 0.3s ease;max-width:340px;}
  .toast.success{background:var(--sage-dark);}.toast.error{background:var(--red);}
  @keyframes slideIn{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
  .overlay{position:fixed;inset:0;background:rgba(26,18,8,0.5);display:flex;align-items:center;justify-content:center;z-index:200;backdrop-filter:blur(4px);padding:1rem;}
  .modal{background:white;border-radius:20px;padding:2rem;width:100%;max-width:560px;box-shadow:0 24px 64px rgba(0,0,0,0.2);animation:popIn 0.25s ease;max-height:90vh;overflow-y:auto;}
  @keyframes popIn{from{opacity:0;transform:scale(0.96);}to{opacity:1;transform:scale(1);}}
  .modal-title{font-family:'Playfair Display',serif;font-size:1.4rem;margin-bottom:1.5rem;}
  .modal-actions{display:flex;justify-content:flex-end;gap:0.75rem;margin-top:1.5rem;flex-wrap:wrap;}
  .stats-row{display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;margin-bottom:2rem;}
  .stat-card{background:white;border:1.5px solid var(--border);border-radius:14px;padding:1.25rem;text-align:center;}
  .stat-num{font-family:'Playfair Display',serif;font-size:1.4rem;font-weight:700;color:var(--sage-dark);line-height:1.1;}
  .stat-num.red{color:var(--red);}.stat-num.yellow{color:var(--yellow);}.stat-num.green{color:var(--green);}
  .stat-label{font-size:0.75rem;color:var(--muted);margin-top:0.35rem;text-transform:uppercase;letter-spacing:0.04em;font-weight:600;}
  .alert{background:var(--yellow-light);border:1.5px solid #f0c96a;border-radius:12px;padding:1rem 1.25rem;margin-bottom:1.5rem;display:flex;gap:0.75rem;font-size:0.88rem;color:#7a5c10;}
  .pro-tabs{display:flex;margin-bottom:1.5rem;border-bottom:1.5px solid var(--border);overflow-x:auto;}
  .pro-tab{padding:0.6rem 1.25rem;background:transparent;border:none;border-bottom:2.5px solid transparent;font-family:'DM Sans',sans-serif;font-weight:600;font-size:0.9rem;color:var(--muted);cursor:pointer;margin-bottom:-1.5px;transition:color 0.15s;white-space:nowrap;}
  .pro-tab.active{border-bottom-color:var(--sage-dark);color:var(--sage-dark);}
  .fin-card{border-radius:14px;padding:1.25rem 1.5rem;}
  .fin-card.green{background:var(--green-light);border:1.5px solid #a8d8ae;}.fin-card.red{background:var(--red-light);border:1.5px solid #f5b5ae;}
  .fin-card.yellow{background:var(--yellow-light);border:1.5px solid #f0d080;}.fin-card.blue{background:var(--blue-light);border:1.5px solid #93b4f7;}
  .fin-card.gray{background:#f5f0eb;border:1.5px solid #d9cfc5;}
  .fin-val{font-family:'Playfair Display',serif;font-size:1.4rem;font-weight:700;}
  .fin-card.green .fin-val{color:var(--green);}.fin-card.red .fin-val{color:var(--red);}
  .fin-card.yellow .fin-val{color:var(--yellow);}.fin-card.blue .fin-val{color:var(--blue);}.fin-card.gray .fin-val{color:var(--muted);}
  .fin-label{font-size:0.78rem;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:0.04em;margin-top:0.25rem;}
  .month-nav{display:flex;align-items:center;gap:0.75rem;}
  .month-btn{background:transparent;border:1.5px solid var(--border);border-radius:8px;padding:0.4rem 0.9rem;cursor:pointer;font-size:0.88rem;color:var(--muted);font-family:'DM Sans',sans-serif;}
  .month-btn:hover{border-color:var(--sage);color:var(--sage-dark);}
  .month-label{font-family:'Playfair Display',serif;font-size:1.1rem;min-width:150px;text-align:center;}
  .fin-table{width:100%;border-collapse:collapse;font-size:0.88rem;}
  .fin-table th{text-align:left;font-size:0.75rem;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:0.05em;padding:0.6rem 0.75rem;border-bottom:1.5px solid var(--border);}
  .fin-table td{padding:0.75rem;border-bottom:1px solid var(--border);vertical-align:middle;}
  .fin-table tr:last-child td{border-bottom:none;}.fin-table tr:hover td{background:var(--cream);}
  .cobr-preview{background:var(--cream);border:1.5px solid var(--border);border-radius:12px;padding:1.25rem;font-size:0.88rem;line-height:1.7;white-space:pre-wrap;max-height:260px;overflow-y:auto;}
  .day-toggle{display:flex;align-items:center;gap:0.75rem;padding:0.75rem 1rem;border-radius:10px;border:1.5px solid var(--border);cursor:pointer;background:white;}
  .day-toggle.on{border-color:var(--sage);background:#f0faf1;}.day-dot{width:12px;height:12px;border-radius:50%;background:var(--border);flex-shrink:0;}
  .day-toggle.on .day-dot{background:var(--sage-dark);}
  .pro-badge{display:inline-flex;align-items:center;gap:0.4rem;background:rgba(255,255,255,0.12);color:var(--sage-light);border-radius:8px;padding:0.3rem 0.75rem;font-size:0.8rem;font-weight:600;}
  .loading{display:flex;align-items:center;justify-content:center;min-height:60vh;flex-direction:column;gap:1rem;color:var(--muted);}
  .spinner{width:36px;height:36px;border:3px solid var(--border);border-top-color:var(--sage-dark);border-radius:50%;animation:spin 0.8s linear infinite;}
  @keyframes spin{to{transform:rotate(360deg);}}
  .patient-card{border:1.5px solid var(--border);border-radius:12px;padding:1.1rem 1.25rem;margin-bottom:0.75rem;background:white;cursor:pointer;transition:box-shadow 0.15s;}
  .patient-card:hover{box-shadow:0 4px 16px rgba(0,0,0,0.08);border-color:var(--sage-light);}
  .search-input{position:relative;margin-bottom:1.25rem;}.search-input input{padding-left:2.25rem;}
  .search-icon{position:absolute;left:0.75rem;top:50%;transform:translateY(-50%);color:var(--muted);font-size:1rem;}
  .tag{display:inline-block;background:var(--cream);border:1px solid var(--border);border-radius:6px;padding:0.2rem 0.6rem;font-size:0.75rem;color:var(--muted);margin:0.15rem;}
  .repeat-box{background:var(--cream);border:1.5px solid var(--border);border-radius:12px;padding:1rem 1.25rem;margin-bottom:1rem;}
  .progress-bar{height:8px;background:var(--border);border-radius:4px;overflow:hidden;margin-top:0.5rem;}
  .progress-fill{height:100%;background:var(--sage-dark);border-radius:4px;transition:width 0.3s;}
  .chart-bar-wrap{display:flex;align-items:flex-end;gap:0.5rem;height:160px;padding:0 0.25rem;}
  .chart-bar-col{display:flex;flex-direction:column;align-items:center;flex:1;gap:0.3rem;}
  .chart-bar{width:100%;border-radius:6px 6px 0 0;min-height:4px;transition:height 0.5s;}
  .chart-label{font-size:0.68rem;color:var(--muted);text-align:center;}
  .chart-val{font-size:0.7rem;font-weight:700;color:var(--ink);}
  .vac-item{display:flex;align-items:center;justify-content:space-between;padding:0.6rem 0.9rem;border-radius:8px;background:var(--cream);border:1px solid var(--border);margin-bottom:0.4rem;}
  .client-hist{display:flex;align-items:center;gap:0.75rem;padding:0.75rem 1rem;border-radius:10px;border:1px solid var(--border);background:white;margin-bottom:0.5rem;}
  .client-area{max-width:720px;margin:0 auto;}
  @media(max-width:700px){
    .grid-2,.fin-summary{grid-template-columns:1fr;}
    .stats-row{grid-template-columns:1fr 1fr;}
    .main{padding:1.5rem 1rem;}.header{padding:0 1rem;}
    .tab-btn{padding:0.5rem 0.75rem;font-size:0.78rem;}
    .fin-table td,.fin-table th{padding:0.5rem 0.35rem;font-size:0.78rem;}
    .chart-bar-wrap{height:110px;}
  }
`;

function Toast({msg,type,onDone}){useEffect(()=>{const t=setTimeout(onDone,3500);return()=>clearTimeout(t);},[onDone]);return <div className={"toast "+type}>{msg}</div>;}

function MiniCalendar({selected,onSelect,markedDates={},minDate,blockedDates=[]}){
  const today=new Date();
  const[view,setView]=useState(new Date(today.getFullYear(),today.getMonth(),1));
  const yr=view.getFullYear(),mo=view.getMonth();
  const first=new Date(yr,mo,1).getDay(),dim=new Date(yr,mo+1,0).getDate();
  const cells=[];for(let i=0;i<first;i++)cells.push(null);for(let d=1;d<=dim;d++)cells.push(new Date(yr,mo,d));
  const isPast=d=>{if(!d||!minDate)return false;return new Date(d.getFullYear(),d.getMonth(),d.getDate())<new Date(minDate.getFullYear(),minDate.getMonth(),minDate.getDate());};
  return(<div>
    <div className="cal-header">
      <button className="cal-nav" onClick={()=>setView(new Date(yr,mo-1,1))}>&#8249;</button>
      <span className="cal-month">{MONTHS[mo]} {yr}</span>
      <button className="cal-nav" onClick={()=>setView(new Date(yr,mo+1,1))}>&#8250;</button>
    </div>
    <div className="cal-grid">
      {DAYS.map(d=><div key={d} className="cal-dow">{d}</div>)}
      {cells.map((d,i)=>{
        if(!d)return<div key={"e"+i} className="cal-day empty"/>;
        const k=dateKey(d),past=isPast(d),isT=sameDay(d,today),isSel=selected&&sameDay(d,selected),mark=markedDates[k],isBlocked=blockedDates.includes(k);
        let cls="cal-day";
        if(past)cls+=" past";if(isT)cls+=" today";if(isSel)cls+=" selected";
        if(isBlocked)cls+=" blocked";else if(mark==="available")cls+=" has-slots";else if(mark==="full")cls+=" full has-slots";
        return<div key={k} className={cls} onClick={()=>!past&&!isBlocked&&onSelect(d)} title={isBlocked?"Sem atendimento":""}>{d.getDate()}</div>;
      })}
    </div>
  </div>);
}

function ProLoginScreen({credentials,onLogin}){
  const[u,setU]=useState(""),[p,setP]=useState(""),[show,setShow]=useState(false),[err,setErr]=useState(""),[loading,setLoading]=useState(false);
  const go=()=>{if(!u.trim()||!p){setErr("Preencha usuario e senha.");return;}setLoading(true);setTimeout(()=>{if(u.trim()===credentials.username&&p===credentials.password)onLogin();else{setErr("Usuario ou senha incorretos.");setLoading(false);}},600);};
  return(<div className="login-wrap"><div className="login-card"><div className="login-lock">&#128274;</div><div className="login-logo">agenda<span>.</span>app</div><div className="login-sub">Area exclusiva do profissional</div>{err&&<div className="login-err">&#9888;&#65039; {err}</div>}<div className="form-row"><label>Usuario</label><input value={u} onChange={e=>{setU(e.target.value);setErr("");}} placeholder="Seu usuario" onKeyDown={e=>e.key==="Enter"&&go()} autoFocus/></div><div className="form-row"><label>Senha</label><div className="eye-wrap"><input type={show?"text":"password"} value={p} onChange={e=>{setP(e.target.value);setErr("");}} placeholder="Sua senha" onKeyDown={e=>e.key==="Enter"&&go()}/><button className="eye-btn" onClick={()=>setShow(s=>!s)} tabIndex={-1}>{show?"&#128584;":"&#128065;&#65039;"}</button></div></div><button className="btn btn-primary" style={{width:"100%",justifyContent:"center",marginTop:"0.5rem"}} onClick={go} disabled={loading}>{loading?"Entrando...":"Entrar no painel"}</button><div className="login-hint">&#128273; Padrao: <code>fabio</code> / <code>1234</code> - altere em Configurar.</div></div></div>);
}

function ClientAuthScreen({authHook,proName}){
  const{login,register,resetPassword}=authHook;
  const[mode,setMode]=useState("login"),[email,setEmail]=useState(""),[pass,setPass]=useState(""),[name,setName]=useState(""),[phone,setPhone]=useState(""),[show,setShow]=useState(false),[err,setErr]=useState(""),[ok,setOk]=useState(""),[loading,setLoading]=useState(false);
  const go=async()=>{
    setErr("");setOk("");
    if(mode==="reset"){if(!email){setErr("Informe o e-mail.");return;}setLoading(true);try{await resetPassword(email);setOk("E-mail de recuperacao enviado!");}catch(e){setErr("E-mail nao encontrado.");}setLoading(false);return;}
    if(!email||!pass){setErr("Preencha e-mail e senha.");return;}
    if(mode==="register"&&(!name.trim()||phone.replace(/\D/g,"").length<10)){setErr("Preencha nome completo e telefone.");return;}
    setLoading(true);
    try{
      if(mode==="login"){await login(email,pass);}
      else{await register(email,pass);localStorage.setItem("cn",name.trim());localStorage.setItem("cp",formatPhone(phone));}
    }catch(e){
      if(e.code==="auth/email-already-in-use")setErr("E-mail ja cadastrado. Faca login.");
      else if(e.code==="auth/wrong-password"||e.code==="auth/user-not-found"||e.code==="auth/invalid-credential")setErr("E-mail ou senha incorretos.");
      else if(e.code==="auth/weak-password")setErr("Senha fraca. Use pelo menos 6 caracteres.");
      else if(e.code==="auth/invalid-email")setErr("E-mail invalido.");
      else setErr("Erro ao entrar. Tente novamente.");
      setLoading(false);
    }
  };
  return(<div className="login-wrap"><div className="login-card">
    <div className="login-lock">&#128197;</div>
    <div className="login-logo">agenda<span>.</span>app</div>
    <div className="login-sub">Agende sua consulta com {proName}</div>
    <div className="login-tabs">
      <button className={"login-tab"+(mode==="login"?" active":"")} onClick={()=>{setMode("login");setErr("");setOk("");}}>Entrar</button>
      <button className={"login-tab"+(mode==="register"?" active":"")} onClick={()=>{setMode("register");setErr("");setOk("");}}>Criar conta</button>
    </div>
    {err&&<div className="login-err">&#9888;&#65039; {err}</div>}
    {ok&&<div className="login-ok">&#9989; {ok}</div>}
    {mode==="register"&&<>
      <div className="form-row"><label>Nome completo<span className="req">*</span></label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Maria Silva"/></div>
      <div className="form-row"><label>Telefone<span className="req">*</span></label><input value={phone} onChange={e=>setPhone(formatPhone(e.target.value))} placeholder="(11) 99999-9999"/></div>
    </>}
    {mode!=="reset"&&<>
      <div className="form-row"><label>E-mail<span className="req">*</span></label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="seu@email.com" onKeyDown={e=>e.key==="Enter"&&go()}/></div>
      <div className="form-row"><label>Senha<span className="req">*</span></label><div className="eye-wrap"><input type={show?"text":"password"} value={pass} onChange={e=>setPass(e.target.value)} placeholder={mode==="register"?"Minimo 6 caracteres":"Sua senha"} onKeyDown={e=>e.key==="Enter"&&go()}/><button className="eye-btn" onClick={()=>setShow(s=>!s)} tabIndex={-1}>{show?"&#128584;":"&#128065;&#65039;"}</button></div></div>
    </>}
    {mode==="reset"&&<div className="form-row"><label>E-mail</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="seu@email.com"/></div>}
    <button className="btn btn-primary" style={{width:"100%",justifyContent:"center",marginTop:"0.5rem"}} onClick={go} disabled={loading}>
      {loading?"Aguarde...":(mode==="login"?"Entrar":mode==="register"?"Criar conta":"Enviar e-mail de recuperacao")}
    </button>
    {mode==="login"&&<div style={{textAlign:"center",marginTop:"0.75rem"}}><button style={{background:"none",border:"none",color:"var(--muted)",fontSize:"0.82rem",cursor:"pointer",textDecoration:"underline"}} onClick={()=>{setMode("reset");setErr("");setOk("");}}>Esqueci minha senha</button></div>}
    {mode==="reset"&&<div style={{textAlign:"center",marginTop:"0.75rem"}}><button style={{background:"none",border:"none",color:"var(--muted)",fontSize:"0.82rem",cursor:"pointer",textDecoration:"underline"}} onClick={()=>setMode("login")}>Voltar para login</button></div>}
  </div></div>);
}

function DashboardView({config,appointments}){
  const today=new Date();
  const last6=[];for(let i=5;i>=0;i--){const d=new Date(today.getFullYear(),today.getMonth()-i,1);last6.push({yr:d.getFullYear(),mo:d.getMonth(),label:MONTHS[d.getMonth()].slice(0,3)});}
  const monthData=last6.map(({yr,mo,label})=>{
    const appts=appointments.filter(a=>{const d=parseKey(a.dateKey);return d.getFullYear()===yr&&d.getMonth()===mo&&a.status==="confirmed";});
    const revenue=appts.filter(a=>a.payStatus==="paid").reduce((s,a)=>s+(a.price??config.sessionPrice),0);
    const total=appts.reduce((s,a)=>s+(a.price??config.sessionPrice),0);
    return{label,sessions:appts.length,revenue,total};
  });
  const maxRevenue=Math.max(...monthData.map(m=>m.total),1);
  const maxSessions=Math.max(...monthData.map(m=>m.sessions),1);
  const clientFreq={};appointments.filter(a=>a.status==="confirmed").forEach(a=>{clientFreq[a.clientName]=(clientFreq[a.clientName]||0)+1;});
  const topClients=Object.entries(clientFreq).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const hourFreq={};appointments.filter(a=>a.status==="confirmed").forEach(a=>{hourFreq[a.time]=(hourFreq[a.time]||0)+1;});
  const topHours=Object.entries(hourFreq).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const thisMonth=appointments.filter(a=>{const d=parseKey(a.dateKey);return d.getMonth()===today.getMonth()&&d.getFullYear()===today.getFullYear();});
  const totalPaid=appointments.filter(a=>a.status==="confirmed"&&a.payStatus==="paid").reduce((s,a)=>s+(a.price??config.sessionPrice),0);
  return(<div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:"1rem",marginBottom:"2rem"}}>
      <div className="stat-card"><div className="stat-num green" style={{fontSize:"1.1rem"}}>{fmt(totalPaid)}</div><div className="stat-label">Total recebido</div></div>
      <div className="stat-card"><div className="stat-num">{appointments.filter(a=>a.status==="confirmed").length}</div><div className="stat-label">Total sessoes</div></div>
      <div className="stat-card"><div className="stat-num">{Object.keys(clientFreq).length}</div><div className="stat-label">Clientes ativos</div></div>
      <div className="stat-card"><div className="stat-num yellow">{thisMonth.filter(a=>a.status==="confirmed").length}</div><div className="stat-label">Sessoes este mes</div></div>
      <div className="stat-card"><div className="stat-num red">{thisMonth.filter(a=>a.status==="cancelled").length}</div><div className="stat-label">Cancelamentos</div></div>
    </div>
    <div className="grid-2" style={{marginBottom:"1.5rem"}}>
      <div className="card">
        <div className="card-title">&#128200; Faturamento - 6 meses</div>
        <div className="chart-bar-wrap">
          {monthData.map((m,i)=>(<div key={i} className="chart-bar-col">
            <div className="chart-val">{m.total>0?fmt(m.total).replace("R$ ","").split(",")[0]+"k":"—"}</div>
            <div className="chart-bar" style={{height:Math.max(m.total>0?(m.total/maxRevenue)*120:0,m.total>0?6:0)+"px",background:i===5?"var(--sage-dark)":"var(--sage-light)"}}/>
            <div className="chart-label">{m.label}</div>
          </div>))}
        </div>
      </div>
      <div className="card">
        <div className="card-title">&#128202; Sessoes - 6 meses</div>
        <div className="chart-bar-wrap">
          {monthData.map((m,i)=>(<div key={i} className="chart-bar-col">
            <div className="chart-val">{m.sessions||"—"}</div>
            <div className="chart-bar" style={{height:Math.max(m.sessions>0?(m.sessions/maxSessions)*120:0,m.sessions>0?6:0)+"px",background:i===5?"var(--accent)":"var(--accent-light)"}}/>
            <div className="chart-label">{m.label}</div>
          </div>))}
        </div>
      </div>
    </div>
    <div className="grid-2">
      <div className="card">
        <div className="card-title">&#127942; Clientes mais frequentes</div>
        {topClients.length===0?<div className="empty-state"><div className="empty-icon">&#128100;</div><p>Sem dados</p></div>:topClients.map(([name,count],i)=>(
          <div key={name} style={{display:"flex",alignItems:"center",gap:"0.75rem",padding:"0.6rem 0",borderBottom:i<topClients.length-1?"1px solid var(--border)":"none"}}>
            <div style={{width:24,height:24,borderRadius:"50%",background:i===0?"var(--yellow)":i===1?"#aaa":i===2?"var(--accent)":"var(--border)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"0.7rem",color:"white",fontWeight:700,flexShrink:0}}>{i+1}</div>
            <div style={{flex:1,fontWeight:600,fontSize:"0.9rem"}}>{name}</div>
            <div style={{fontSize:"0.85rem",color:"var(--muted)"}}>{count}x</div>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="card-title">&#9200; Horarios mais procurados</div>
        {topHours.length===0?<div className="empty-state"><div className="empty-icon">&#128336;</div><p>Sem dados</p></div>:topHours.map(([time,count],i)=>{
          const max=topHours[0][1];
          return(<div key={time} style={{marginBottom:"0.75rem"}}>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:"0.88rem",marginBottom:"0.25rem"}}><span style={{fontWeight:600}}>{time}</span><span style={{color:"var(--muted)"}}>{count}x</span></div>
            <div className="progress-bar"><div className="progress-fill" style={{width:(count/max*100)+"%"}}/></div>
          </div>);
        })}
      </div>
    </div>
  </div>);
}

function VacoesView({config,saveConfig,showToast}){
  const[from,setFrom]=useState(""),[to,setTo]=useState("");
  const vacDates=config.vacationDates||[];
  const addPeriod=async()=>{
    if(!from||!to){showToast("Selecione inicio e fim.","error");return;}
    if(from>to){showToast("Inicio deve ser antes do fim.","error");return;}
    const dates=[];let cur=parseKey(from);const end=parseKey(to);
    while(cur<=end){dates.push(dateKey(cur));cur=addDays(cur,1);}
    const merged=[...new Set([...vacDates,...dates])].sort();
    await saveConfig({...config,vacationDates:merged});
    showToast(dates.length+" dia(s) bloqueado(s)! &#127958;&#65039;");
    setFrom("");setTo("");
  };
  const grouped=[];let gs=null,ge=null;
  [...vacDates].sort().forEach((d,i,arr)=>{
    if(!gs){gs=d;ge=d;}
    else if(parseKey(d)-parseKey(arr[i-1])===86400000){ge=d;}
    else{grouped.push({from:gs,to:ge});gs=d;ge=d;}
    if(i===arr.length-1)grouped.push({from:gs,to:ge});
  });
  return(<div>
    <div className="card" style={{marginBottom:"1.5rem"}}>
      <div className="card-title">&#127958;&#65039; Bloquear periodo de atendimento</div>
      <p style={{fontSize:"0.88rem",color:"var(--muted)",marginBottom:"1.25rem"}}>Ferias, feriados ou ausencias. Clientes nao poderao agendar nesses dias.</p>
      <div className="grid-2">
        <div className="form-row"><label>De</label><input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></div>
        <div className="form-row"><label>Ate</label><input type="date" value={to} onChange={e=>setTo(e.target.value)}/></div>
      </div>
      <button className="btn btn-primary" onClick={addPeriod}>&#128274; Bloquear periodo</button>
    </div>
    <div className="card">
      <div className="card-title" style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <span>Periodos bloqueados ({vacDates.length} dia(s))</span>
        {vacDates.length>0&&<button className="btn btn-ghost btn-sm" onClick={()=>saveConfig({...config,vacationDates:[]}).then(()=>showToast("Todos removidos."))}>Remover todos</button>}
      </div>
      {grouped.length===0?<div className="empty-state"><div className="empty-icon">&#9989;</div><p>Nenhum periodo bloqueado</p></div>:grouped.map((g,i)=>(
        <div key={i} className="vac-item">
          <div><div style={{fontWeight:600,fontSize:"0.9rem"}}>&#127958;&#65039; {g.from===g.to?formatDate(parseKey(g.from)):formatDate(parseKey(g.from))+" - "+formatDate(parseKey(g.to))}</div><div style={{fontSize:"0.78rem",color:"var(--muted)"}}>{g.from===g.to?"1 dia":Math.round((parseKey(g.to)-parseKey(g.from))/86400000)+1+" dias"}</div></div>
          <button className="btn btn-ghost btn-sm" onClick={async()=>{const dates=[];let cur=parseKey(g.from);const end=parseKey(g.to);while(cur<=end){dates.push(dateKey(cur));cur=addDays(cur,1);}await saveConfig({...config,vacationDates:vacDates.filter(d=>!dates.includes(d))});showToast("Periodo desbloqueado.");}}>Desbloquear</button>
        </div>
      ))}
    </div>
  </div>);
}

function BackupView({appointments,patients,config}){
  const[loading,setLoading]=useState(false);
  const doBackup=async()=>{setLoading(true);const backup={exportedAt:new Date().toISOString(),version:"1.0",config,appointments,patients};downloadJSON(backup,"backup-agenda-"+dateKey(new Date())+".json");setLoading(false);};
  const s={total:appointments.length,confirmed:appointments.filter(a=>a.status==="confirmed").length,cancelled:appointments.filter(a=>a.status==="cancelled").length,patients:patients.length};
  return(<div>
    <div className="card" style={{marginBottom:"1.5rem"}}>
      <div className="card-title">&#128190; Backup completo dos dados</div>
      <p style={{fontSize:"0.88rem",color:"var(--muted)",marginBottom:"1.5rem"}}>Exporte todos os dados em JSON. Recomendamos fazer backup mensalmente.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:"1rem",marginBottom:"1.5rem"}}>
        <div className="fin-card blue"><div className="fin-val" style={{color:"var(--blue)"}}>{s.total}</div><div className="fin-label">Agendamentos</div></div>
        <div className="fin-card green"><div className="fin-val">{s.confirmed}</div><div className="fin-label">Confirmados</div></div>
        <div className="fin-card gray"><div className="fin-val">{s.cancelled}</div><div className="fin-label">Cancelados</div></div>
        <div className="fin-card yellow"><div className="fin-val">{s.patients}</div><div className="fin-label">Prontuarios</div></div>
      </div>
      <button className="btn btn-primary" onClick={doBackup} disabled={loading} style={{fontSize:"1rem",padding:"0.8rem 2rem"}}>{loading?"Gerando...":"&#8681; Baixar backup"}</button>
    </div>
    <div className="card" style={{background:"var(--yellow-light)",borderColor:"#f0c96a"}}>
      <div className="card-title">&#9888;&#65039; Importante</div>
      <p style={{fontSize:"0.88rem",color:"#7a5c10",lineHeight:1.6}}>Os dados continuam salvos automaticamente no Firebase. Este backup e para seguranca pessoal adicional.</p>
    </div>
  </div>);
}

function FinanceView({config,appointments,updateAppt}){
  const today=new Date();
  const[vm,setVm]=useState(new Date(today.getFullYear(),today.getMonth(),1));
  const[modal,setModal]=useState(null),[toast,setToast]=useState(null);
  const st=(msg,type="success")=>setToast({msg,type});
  const mo=vm.getMonth(),yr=vm.getFullYear();
  const allMo=appointments.filter(a=>{const d=parseKey(a.dateKey);return d.getMonth()===mo&&d.getFullYear()===yr;});
  const confirmed=allMo.filter(a=>a.status==="confirmed");
  const cancelled=allMo.filter(a=>a.status==="cancelled");
  const paid=confirmed.filter(a=>a.payStatus==="paid").reduce((s,a)=>s+(a.price??config.sessionPrice),0);
  const pend=confirmed.filter(a=>a.payStatus!=="paid").reduce((s,a)=>s+(a.price??config.sessionPrice),0);
  const total=confirmed.reduce((s,a)=>s+(a.price??config.sessionPrice),0);
  const cancelRate=allMo.length>0?Math.round((cancelled.length/allMo.length)*100):0;
  const pendByClient={};confirmed.filter(a=>a.payStatus!=="paid").forEach(a=>{if(!pendByClient[a.clientName])pendByClient[a.clientName]=[];pendByClient[a.clientName].push(a);});
  const buildMsg=(name,appts)=>{const tot=appts.reduce((s,a)=>s+(a.price??config.sessionPrice),0);const lines=appts.map(a=>"  * "+formatDate(parseKey(a.dateKey))+" as "+a.time+" - "+fmt(a.price??config.sessionPrice)).join("\n");return"Ola, "+name+"!\n\nSessoes em aberto de "+MONTHS[mo]+"/"+yr+":\n\n"+lines+"\n\nTotal: "+fmt(tot)+"\n\n- "+config.professionalName;};
  const save=async()=>{const{id,_s,_p}=modal.data;await updateAppt(id,{payStatus:_s,price:_p!==undefined?Number(_p):(modal.data.price??config.sessionPrice)});st(_s==="paid"?"Pagamento registrado!":"Status atualizado.");setModal(null);};
  return(<div>
    {toast&&<Toast msg={toast.msg} type={toast.type} onDone={()=>setToast(null)}/>}
    {modal&&modal.t==="cobr"&&(<div className="overlay" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-title">Cobranca - {modal.data.name}</div><div className="cobr-preview">{modal.data.text}</div><div className="modal-actions"><button className="btn btn-ghost" onClick={()=>setModal(null)}>Fechar</button><button className="btn btn-primary" onClick={()=>{navigator.clipboard.writeText(modal.data.text);st("Copiado!");}}>Copiar</button></div></div></div>)}
    {modal&&modal.t==="pay"&&(<div className="overlay" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-title">Pagamento</div><p style={{fontSize:"0.9rem",color:"var(--muted)",marginBottom:"1.25rem"}}><strong>{modal.data.clientName}</strong></p><div className="form-row"><label>Valor (R$)</label><input type="number" defaultValue={modal.data.price??config.sessionPrice} onChange={e=>setModal(m=>({...m,data:{...m.data,_p:e.target.value}}))}/></div><div className="form-row"><label>Status</label><select value={modal.data._s} onChange={e=>setModal(m=>({...m,data:{...m.data,_s:e.target.value}}))}><option value="unpaid">Pendente</option><option value="paid">Pago</option><option value="partial">Parcial</option></select></div><div className="modal-actions"><button className="btn btn-ghost" onClick={()=>setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={save}>Salvar</button></div></div></div>)}
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"1.5rem",flexWrap:"wrap",gap:"1rem"}}>
      <div className="month-nav"><button className="month-btn" onClick={()=>setVm(new Date(yr,mo-1,1))}>Anterior</button><span className="month-label">{MONTHS[mo]} {yr}</span><button className="month-btn" onClick={()=>setVm(new Date(yr,mo+1,1))}>Proximo</button></div>
    </div>
    <div className="card" style={{marginBottom:"1.5rem"}}>
      <div className="card-title">Relatorio - {MONTHS[mo]} {yr}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:"1rem"}}>
        <div className="fin-card green"><div className="fin-val">{fmt(paid)}</div><div className="fin-label">Recebido</div></div>
        <div className="fin-card red"><div className="fin-val">{fmt(pend)}</div><div className="fin-label">A receber</div></div>
        <div className="fin-card yellow"><div className="fin-val">{fmt(total)}</div><div className="fin-label">Total faturado</div></div>
        <div className="fin-card blue"><div className="fin-val" style={{color:"var(--blue)"}}>{confirmed.length}</div><div className="fin-label">Sessoes</div></div>
        <div className="fin-card gray"><div className="fin-val">{cancelled.length}</div><div className="fin-label">Cancelamentos</div></div>
        <div className="fin-card gray"><div className="fin-val" style={{color:cancelRate>30?"var(--red)":"var(--muted)"}}>{cancelRate}%</div><div className="fin-label">Taxa cancel.</div></div>
      </div>
      {confirmed.length>0&&<div style={{marginTop:"0.75rem",fontSize:"0.82rem",color:"var(--muted)"}}>Ticket medio: <strong>{fmt(total/confirmed.length)}</strong></div>}
    </div>
    {Object.keys(pendByClient).length>0&&(<div className="card" style={{marginBottom:"1.5rem"}}><div className="card-title">Clientes com pendencia</div>{Object.entries(pendByClient).map(([name,appts])=>{const t=appts.reduce((s,a)=>s+(a.price??config.sessionPrice),0);return(<div key={name} className="appt"><div style={{fontSize:"1.5rem"}}>&#128100;</div><div className="appt-info"><div className="appt-name">{name}</div><div className="appt-detail"><span>{appts[0].clientPhone||""}</span><span>{appts.length} sessao(oes) - {fmt(t)}</span></div></div><button className="btn btn-yellow btn-sm" onClick={()=>setModal({t:"cobr",data:{name,text:buildMsg(name,appts)}})}>Gerar cobranca</button></div>);})}</div>)}
    <div className="card"><div className="card-title">Sessoes - {MONTHS[mo]}</div>{confirmed.length===0?<div className="empty-state"><div className="empty-icon">&#128188;</div><p>Nenhuma sessao</p></div>:(<div style={{overflowX:"auto"}}><table className="fin-table"><thead><tr><th>Data</th><th>Horario</th><th>Cliente</th><th>Valor</th><th>Pagamento</th><th></th></tr></thead><tbody>{confirmed.sort((a,b)=>a.dateKey.localeCompare(b.dateKey)||a.time.localeCompare(b.time)).map(a=>(<tr key={a.id}><td>{formatDate(parseKey(a.dateKey))}</td><td>{a.time}</td><td style={{fontWeight:600}}>{a.clientName}</td><td style={{fontWeight:600}}>{fmt(a.price??config.sessionPrice)}</td><td><span className={"badge badge-"+(a.payStatus==="paid"?"paid":a.payStatus==="partial"?"partial":"unpaid")}>{a.payStatus==="paid"?"Pago":a.payStatus==="partial"?"Parcial":"Pendente"}</span></td><td><button className="btn btn-ghost btn-sm" onClick={()=>setModal({t:"pay",data:{...a,_s:a.payStatus||"unpaid"}})}>Editar</button></td></tr>))}</tbody></table></div>)}</div>
  </div>);
}

function ProntuarioView({appointments,patients,savePatient}){
  const[search,setSearch]=useState(""),[selected,setSelected]=useState(null),[form,setForm]=useState({notes:"",tags:"",customPrice:""}),[toast,setToast]=useState(null);
  const st=(msg,type="success")=>setToast({msg,type});
  const clientNames=[...new Set(appointments.filter(a=>a.status!=="cancelled").map(a=>a.clientName))].sort();
  const filtered=clientNames.filter(n=>n.toLowerCase().includes(search.toLowerCase()));
  const patientMap={};patients.forEach(p=>patientMap[p.id]=p);
  const getKey=name=>btoa(unescape(encodeURIComponent(name))).replace(/[^a-zA-Z0-9]/g,"_").slice(0,100);
  const getPatient=name=>patientMap[getKey(name)]||{};
  const selectClient=name=>{setSelected(name);const p=getPatient(name);setForm({notes:p.notes||"",tags:p.tags||"",customPrice:p.customPrice||""});};
  const save=async()=>{await savePatient(selected,{name:selected,notes:form.notes,tags:form.tags,customPrice:form.customPrice?Number(form.customPrice):null,updatedAt:new Date().toISOString()});st("Prontuario salvo!");};
  const clientAppts=selected?appointments.filter(a=>a.clientName===selected).sort((a,b)=>b.dateKey.localeCompare(a.dateKey)):[];
  const phone=clientAppts.find(a=>a.clientPhone)?.clientPhone||"";
  return(<div>
    {toast&&<Toast msg={toast.msg} type={toast.type} onDone={()=>setToast(null)}/>}
    {!selected?(<div><div className="search-input"><span className="search-icon">&#128269;</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar cliente..."/></div>{filtered.length===0?<div className="empty-state"><div className="empty-icon">&#128100;</div><p>Nenhum cliente</p></div>:filtered.map(name=>{const p=getPatient(name);const ct=appointments.filter(a=>a.clientName===name&&a.status==="confirmed").length;return(<div key={name} className="patient-card" onClick={()=>selectClient(name)}><div style={{fontWeight:600}}>{name}</div><div style={{fontSize:"0.8rem",color:"var(--muted)",marginTop:"0.2rem",display:"flex",gap:"0.75rem",flexWrap:"wrap"}}><span>{ct} sessao(oes)</span>{p.tags&&p.tags.split(",").filter(Boolean).map(t=><span key={t} className="tag">{t.trim()}</span>)}{p.customPrice&&<span>{fmt(p.customPrice)}</span>}</div></div>);})}</div>)
    :(<div><div style={{display:"flex",alignItems:"center",gap:"1rem",marginBottom:"1.5rem",flexWrap:"wrap"}}><button className="btn btn-ghost btn-sm" onClick={()=>setSelected(null)}>Voltar</button><div><div className="section-title" style={{fontSize:"1.4rem",marginBottom:0}}>{selected}</div>{phone&&<div style={{fontSize:"0.88rem",color:"var(--muted)"}}>{phone}</div>}</div></div>
      <div className="grid-2">
        <div><div className="card" style={{marginBottom:"1.5rem"}}><div className="card-title">Prontuario</div><div className="form-row"><label>Anotacoes internas</label><textarea value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Observacoes (plano de saude, historico...)"/><div className="hint">Visivel apenas para voce.</div></div><div className="form-row"><label>Tags</label><input value={form.tags} onChange={e=>setForm(f=>({...f,tags:e.target.value}))} placeholder="plano de saude, convenio..."/></div><div className="form-row"><label>Valor especial (R$)</label><input type="number" min={0} step={10} value={form.customPrice} onChange={e=>setForm(f=>({...f,customPrice:e.target.value}))} placeholder="Deixe vazio para usar o padrao"/></div><button className="btn btn-primary" onClick={save}>Salvar</button></div>
          <div className="card"><div className="card-title">Resumo</div><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0.75rem"}}><div style={{background:"var(--green-light)",borderRadius:10,padding:"0.75rem",textAlign:"center"}}><div style={{fontFamily:"'Playfair Display',serif",fontSize:"1.4rem",fontWeight:700,color:"var(--green)"}}>{clientAppts.filter(a=>a.status==="confirmed").length}</div><div style={{fontSize:"0.75rem",color:"var(--muted)",textTransform:"uppercase",fontWeight:600}}>Sessoes</div></div><div style={{background:"var(--yellow-light)",borderRadius:10,padding:"0.75rem",textAlign:"center"}}><div style={{fontFamily:"'Playfair Display',serif",fontSize:"1.4rem",fontWeight:700,color:"var(--yellow)"}}>{clientAppts.filter(a=>a.status==="cancelled").length}</div><div style={{fontSize:"0.75rem",color:"var(--muted)",textTransform:"uppercase",fontWeight:600}}>Cancelamentos</div></div></div></div>
        </div>
        <div className="card"><div className="card-title">Historico</div>{clientAppts.length===0?<div className="empty-state"><div className="empty-icon">&#128219;</div><p>Nenhuma consulta</p></div>:clientAppts.map(a=>(<div key={a.id} style={{display:"flex",alignItems:"center",gap:"0.75rem",padding:"0.6rem 0",borderBottom:"1px solid var(--border)"}}><div style={{minWidth:55,fontFamily:"'Playfair Display',serif",fontSize:"0.95rem"}}>{a.time}</div><div style={{flex:1}}><div style={{fontSize:"0.88rem",fontWeight:500}}>{formatDate(parseKey(a.dateKey))}</div>{a.note&&<div style={{fontSize:"0.78rem",color:"var(--muted)"}}>{a.note}</div>}</div><span className={"badge badge-"+a.status}>{a.status==="confirmed"?"OK":a.status==="pending"?"...":"X"}</span></div>))}</div>
      </div>
    </div>)}
  </div>);
}

function LembretesView({config,appointments}){
  const today=new Date();
  const tomorrow=new Date(today.getFullYear(),today.getMonth(),today.getDate()+1);
  const dayAfter=new Date(today.getFullYear(),today.getMonth(),today.getDate()+2);
  const tAppts=appointments.filter(a=>a.dateKey===dateKey(tomorrow)&&a.status==="confirmed").sort((a,b)=>a.time.localeCompare(b.time));
  const dAppts=appointments.filter(a=>a.dateKey===dateKey(dayAfter)&&a.status==="confirmed").sort((a,b)=>a.time.localeCompare(b.time));
  const buildUrl=(appt,dia)=>{const raw=appt.clientPhone?appt.clientPhone.replace(/\D/g,""):"";const phone=raw.startsWith("55")?raw:"55"+raw;const nome=appt.clientName.split(" ")[0];const msg="Ola, "+nome+"!\n\nPassando para lembrar da sua consulta com "+config.professionalName+":\n\nData: "+formatDate(parseKey(appt.dateKey))+" ("+dia+")\nHorario: "+appt.time+"\n\nPor favor confirme sua presenca. Caso precise remarcar, entre em contato com antecedencia.";return"https://wa.me/"+phone+"?text="+encodeURIComponent(msg);};
  const Row=({a,dia})=>{if(!a.clientPhone)return(<div className="appt" style={{opacity:0.6}}><div className="appt-time">{a.time}</div><div className="appt-info"><div className="appt-name">{a.clientName}</div><div className="appt-detail" style={{color:"var(--red)"}}>Sem telefone cadastrado</div></div></div>);return(<div className="appt"><div className="appt-time">{a.time}</div><div className="appt-info"><div className="appt-name">{a.clientName}</div><div className="appt-detail"><span>{a.clientPhone}</span></div></div><div className="appt-actions"><a href={buildUrl(a,dia)} target="_blank" rel="noopener noreferrer" className="btn btn-green btn-sm" style={{textDecoration:"none"}}>Enviar lembrete</a></div></div>);};
  return(<div>
    <div style={{background:"var(--green-light)",border:"1.5px solid #a8d8ae",borderRadius:14,padding:"1rem 1.25rem",marginBottom:"1.5rem",fontSize:"0.88rem",color:"var(--green)"}}><strong style={{display:"block",marginBottom:"0.3rem"}}>Como funciona</strong>Clique em Enviar lembrete - o WhatsApp abre com a mensagem ja preenchida!</div>
    <div className="card" style={{marginBottom:"1.5rem"}}><div className="card-title" style={{display:"flex",justifyContent:"space-between"}}><span>Amanha - {formatDate(tomorrow)}</span><span style={{fontSize:"0.85rem",fontWeight:400,color:"var(--muted)"}}>{tAppts.length} consulta(s)</span></div>{tAppts.length===0?<div className="empty-state"><div className="empty-icon">&#127881;</div><p>Nenhuma consulta amanha</p></div>:tAppts.map(a=><Row key={a.id} a={a} dia="amanha"/>)}</div>
    <div className="card"><div className="card-title" style={{display:"flex",justifyContent:"space-between"}}><span>Depois de amanha - {formatDate(dayAfter)}</span><span style={{fontSize:"0.85rem",fontWeight:400,color:"var(--muted)"}}>{dAppts.length} consulta(s)</span></div>{dAppts.length===0?<div className="empty-state"><div className="empty-icon">&#128219;</div><p>Nenhuma consulta</p></div>:dAppts.map(a=><Row key={a.id} a={a} dia={formatDate(dayAfter)}/>)}</div>
  </div>);
}

function ConfigPanel({config,saveConfig,credentials,saveCreds,showToast}){
  const[local,setLocal]=useState(config),[creds,setCreds]=useState({username:credentials.username,np:"",cp:""}),[showPw,setShowPw]=useState(false),[credErr,setCredErr]=useState("");
  const set=(k,v)=>setLocal(l=>({...l,[k]:v}));
  const toggleDay=d=>set("workDays",local.workDays.includes(d)?local.workDays.filter(x=>x!==d):[...local.workDays,d].sort());
  const save=async()=>{await saveConfig(local);showToast("Configuracoes salvas!");};
  const saveC=async()=>{setCredErr("");if(!creds.username.trim())return setCredErr("Informe o usuario.");if(creds.np&&creds.np!==creds.cp)return setCredErr("Senhas nao coincidem.");await saveCreds({username:creds.username.trim(),password:creds.np||credentials.password});setCreds(c=>({...c,np:"",cp:""}));showToast("Acesso atualizado!");};
  return(<div style={{display:"grid",gap:"1.5rem"}}>
    <div className="card"><div className="card-title">Perfil</div><div className="grid-2"><div className="form-row"><label>Nome</label><input value={local.professionalName} onChange={e=>set("professionalName",e.target.value)}/></div><div className="form-row"><label>Especialidade</label><input value={local.specialty} onChange={e=>set("specialty",e.target.value)}/></div></div></div>
    <div className="card"><div className="card-title">Valores e Regras</div><div className="grid-2"><div className="form-row"><label>Valor padrao por sessao (R$)</label><input type="number" min={0} step={10} value={local.sessionPrice} onChange={e=>set("sessionPrice",+e.target.value)}/></div><div className="form-row"><label>Antecedencia minima (horas)</label><input type="number" min={0} max={72} value={local.minAdvanceHours||24} onChange={e=>set("minAdvanceHours",+e.target.value)}/></div></div></div>
    <div className="card"><div className="card-title">Horario de Atendimento</div><div className="grid-2" style={{marginBottom:"1.25rem"}}><div className="form-row"><label>Inicio</label><input type="time" value={local.workStart} onChange={e=>set("workStart",e.target.value)}/></div><div className="form-row"><label>Fim</label><input type="time" value={local.workEnd} onChange={e=>set("workEnd",e.target.value)}/></div><div className="form-row"><label>Duracao (min)</label><input type="number" value={local.duration} min={15} max={120} step={5} onChange={e=>set("duration",+e.target.value)}/></div><div className="form-row"><label>Intervalo (min)</label><input type="number" value={local.breakBetween} min={0} max={60} step={5} onChange={e=>set("breakBetween",+e.target.value)}/></div></div><div style={{fontSize:"0.82rem",fontWeight:700,color:"var(--muted)",textTransform:"uppercase",letterSpacing:"0.04em",marginBottom:"0.75rem"}}>Dias de atendimento</div><div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap"}}>{DAYS.map((d,i)=><div key={i} className={"day-toggle"+(local.workDays.includes(i)?" on":"")} onClick={()=>toggleDay(i)}><div className="day-dot"/><span style={{fontSize:"0.9rem",fontWeight:500}}>{d}</span></div>)}</div></div>
    <div style={{display:"flex",justifyContent:"flex-end"}}><button className="btn btn-primary" onClick={save}>Salvar configuracoes</button></div>
    <div className="card" style={{borderColor:"#f0c96a",background:"#fffdf5"}}><div className="card-title">Acesso - Profissional</div>{credErr&&<div className="login-err" style={{marginBottom:"1rem"}}>{credErr}</div>}<div className="grid-2"><div className="form-row"><label>Usuario</label><input value={creds.username} onChange={e=>setCreds(c=>({...c,username:e.target.value}))}/></div><div/><div className="form-row"><label>Nova senha</label><div className="eye-wrap"><input type={showPw?"text":"password"} value={creds.np} placeholder="Em branco para manter" onChange={e=>setCreds(c=>({...c,np:e.target.value}))}/><button className="eye-btn" onClick={()=>setShowPw(s=>!s)} tabIndex={-1}>{showPw?"&#128584;":"&#128065;&#65039;"}</button></div></div><div className="form-row"><label>Confirmar</label><input type={showPw?"text":"password"} value={creds.cp} onChange={e=>setCreds(c=>({...c,cp:e.target.value}))}/></div></div><div style={{display:"flex",justifyContent:"flex-end"}}><button className="btn btn-primary" onClick={saveC}>Atualizar acesso</button></div></div>
  </div>);
}

function ProfessionalView({config,saveConfig,credentials,saveCreds,appointments,addAppt,addApptsBatch,updateAppt,cancelAllFuture,slots,saveSlots,patients,savePatient}){
  const[tab,setTab]=useState("agenda"),[selDate,setSelDate]=useState(new Date()),[toast,setToast]=useState(null),[cancelModal,setCancelModal]=useState(null),[repeatModal,setRepeatModal]=useState(null);
  const today=new Date();const st=(msg,type="success")=>setToast({msg,type});
  const vacDates=config.vacationDates||[];
  const daySlots=useCallback(()=>{const k=dateKey(selDate);if(slots[k])return slots[k];if(!config.workDays.includes(selDate.getDay())||vacDates.includes(dateKey(selDate)))return[];return genSlots(config.workStart,config.workEnd);},[selDate,slots,config,vacDates]);
  const toggleSlot=async(time)=>{const k=dateKey(selDate);const existing=slots[k]||genSlots(config.workStart,config.workEnd);const updated=existing.includes(time)?existing.filter(t=>t!==time):[...existing,time].sort();await saveSlots({...slots,[k]:updated});};
  const doUpdate=async(id,status)=>{await updateAppt(id,{status});st(status==="confirmed"?"Consulta confirmada!":"Consulta cancelada.");};
  const doCancelAll=async(clientName,fromKey)=>{const n=await cancelAllFuture(clientName,fromKey,appointments);st(n+" consulta(s) cancelada(s).");setCancelModal(null);};
  const RepeatModal=()=>{
    const[repeatType,setRepeatType]=useState("weekly"),[untilDate,setUntilDate]=useState(dateKey(endOfYear())),[creating,setCreating]=useState(false);
    if(!repeatModal)return null;
    const dates=[];let cur=addDays(parseKey(repeatModal.dateKey),repeatType==="weekly"?7:14);const until=parseKey(untilDate);
    while(cur<=until){const k=dateKey(cur);if(!appointments.find(a=>a.dateKey===k&&a.time===repeatModal.time&&a.status!=="cancelled")&&!vacDates.includes(k)&&config.workDays.includes(cur.getDay()))dates.push(k);cur=addDays(cur,repeatType==="weekly"?7:14);}
    const doCreate=async()=>{setCreating(true);await addApptsBatch(dates.map(dk=>({dateKey:dk,time:repeatModal.time,clientName:repeatModal.clientName,clientPhone:repeatModal.clientPhone,clientEmail:repeatModal.clientEmail||"",note:repeatModal.note,status:"confirmed",payStatus:"unpaid",price:repeatModal.price||config.sessionPrice,groupId:repeatModal.id})));setTimeout(()=>{setRepeatModal(null);st(dates.length+" consultas criadas!");},400);};
    return(<div className="overlay" onClick={()=>!creating&&setRepeatModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-title">Repetir consulta</div><p style={{fontSize:"0.9rem",color:"var(--muted)",marginBottom:"1.25rem"}}><strong>{repeatModal.clientName}</strong> - {repeatModal.time} - a partir de {formatDate(parseKey(repeatModal.dateKey))}</p><div className="form-row"><label>Frequencia</label><select value={repeatType} onChange={e=>setRepeatType(e.target.value)}><option value="weekly">Semanal</option><option value="biweekly">Quinzenal</option></select></div><div className="form-row"><label>Repetir ate</label><input type="date" value={untilDate} onChange={e=>setUntilDate(e.target.value)}/></div><div className="repeat-box"><div style={{fontSize:"0.88rem",fontWeight:600,marginBottom:"0.5rem"}}>{dates.length} sessao(oes) serao criadas</div><div style={{fontSize:"0.8rem",color:"var(--muted)",maxHeight:110,overflowY:"auto"}}>{dates.slice(0,6).map(d=><div key={d}>- {formatDate(parseKey(d))} as {repeatModal.time}</div>)}{dates.length>6&&<div>... e mais {dates.length-6}</div>}{dates.length===0&&<div style={{color:"var(--red)"}}>Nenhum horario disponivel.</div>}</div></div><div className="modal-actions"><button className="btn btn-ghost" onClick={()=>!creating&&setRepeatModal(null)} disabled={creating}>Cancelar</button><button className="btn btn-primary" onClick={doCreate} disabled={creating||dates.length===0}>{creating?"Criando...":"Criar "+dates.length+" sessoes"}</button></div></div></div>);
  };
  const pending=appointments.filter(a=>a.status==="pending");
  const todayA=appointments.filter(a=>sameDay(parseKey(a.dateKey),today)&&a.status!=="cancelled");
  const thisMo=appointments.filter(a=>{const d=parseKey(a.dateKey);return d.getMonth()===today.getMonth()&&d.getFullYear()===today.getFullYear()&&a.status==="confirmed";});
  const moRev=thisMo.filter(a=>a.payStatus==="paid").reduce((s,a)=>s+(a.price??config.sessionPrice),0);
  const moPend=thisMo.filter(a=>a.payStatus!=="paid").reduce((s,a)=>s+(a.price??config.sessionPrice),0);
  const markedDates={};appointments.forEach(a=>{if(a.status==="cancelled")return;const k=a.dateKey,av=slots[k]||[],bk=appointments.filter(x=>x.dateKey===k&&x.status!=="cancelled").length;if(!vacDates.includes(k))markedDates[k]=bk>=av.length&&av.length>0?"full":"available";});
  const dayAppts=appointments.filter(a=>a.dateKey===dateKey(selDate)).sort((a,b)=>a.time.localeCompare(b.time));
  const curSlots=daySlots();
  return(<div>
    {toast&&<Toast msg={toast.msg} type={toast.type} onDone={()=>setToast(null)}/>}
    <RepeatModal/>
    {cancelModal&&(<div className="overlay" onClick={()=>setCancelModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-title">Cancelar consultas</div><p style={{fontSize:"0.9rem",color:"var(--muted)",marginBottom:"1.5rem"}}>O que deseja cancelar para <strong>{cancelModal.clientName}</strong>?</p><div style={{display:"flex",flexDirection:"column",gap:"0.75rem"}}><button className="btn btn-danger" onClick={()=>doCancelAll(cancelModal.clientName,cancelModal.dateKey)}>Cancelar esta e todas as futuras</button><button className="btn btn-ghost" style={{color:"var(--red)",borderColor:"var(--red)"}} onClick={async()=>{await updateAppt(cancelModal.id,{status:"cancelled"});st("Consulta cancelada.");setCancelModal(null);}}>Cancelar apenas esta</button><button className="btn btn-ghost" onClick={()=>setCancelModal(null)}>Voltar</button></div></div></div>)}
    {pending.length>0&&<div className="alert"><span>&#128276;</span><div><strong>{pending.length} solicitacao(oes) aguardando confirmacao</strong></div></div>}
    <div className="stats-row">
      <div className="stat-card"><div className="stat-num">{todayA.length}</div><div className="stat-label">Hoje</div></div>
      <div className="stat-card"><div className="stat-num yellow">{pending.length}</div><div className="stat-label">Pendentes</div></div>
      <div className="stat-card"><div className="stat-num green" style={{fontSize:"1.1rem"}}>{fmt(moRev)}</div><div className="stat-label">Recebido mes</div></div>
      <div className="stat-card"><div className="stat-num red" style={{fontSize:"1.1rem"}}>{fmt(moPend)}</div><div className="stat-label">A receber</div></div>
    </div>
    <div className="pro-tabs">
      {[["agenda","Agenda"],["lembretes","Lembretes"],["financeiro","Financeiro"],["dashboard","Dashboard"],["prontuario","Prontuarios"],["ferias","Ferias"],["backup","Backup"],["config","Configurar"]].map(([v,l])=>(
        <button key={v} className={"pro-tab"+(tab===v?" active":"")} onClick={()=>setTab(v)}>{l}</button>
      ))}
    </div>
    {tab==="agenda"&&(<div className="grid-2">
      <div className="card"><div className="card-title">Calendario</div>
        <MiniCalendar selected={selDate} onSelect={setSelDate} markedDates={markedDates} minDate={new Date(today.getFullYear(),today.getMonth(),1)} blockedDates={vacDates}/>
        {vacDates.includes(dateKey(selDate))&&<div style={{marginTop:"1rem",background:"var(--yellow-light)",borderRadius:10,padding:"0.75rem",fontSize:"0.85rem",color:"#7a5c10"}}>Dia bloqueado - sem atendimento.</div>}
        <div style={{marginTop:"1.5rem"}}><div style={{fontSize:"0.82rem",fontWeight:700,color:"var(--muted)",textTransform:"uppercase",letterSpacing:"0.04em",marginBottom:"0.75rem"}}>Horarios - {formatDate(selDate)}</div>
          {!config.workDays.includes(selDate.getDay())||vacDates.includes(dateKey(selDate))?<p style={{color:"var(--muted)",fontSize:"0.88rem"}}>Dia sem atendimento.</p>:(<div className="slots-grid">{curSlots.map(t=>{const bk=dayAppts.find(a=>a.time===t&&a.status!=="cancelled");return<button key={t} className={"slot "+(bk?"pro-booked":"free")} onClick={()=>!bk&&toggleSlot(t)} title={bk?bk.clientName+" "+( bk.clientPhone||""):"Disponivel"}>{t}{bk?" ●":""}</button>;})}</div>)}
      </div></div>
      <div>
        <div className="card" style={{marginBottom:"1.5rem"}}><div className="card-title">Consultas - {formatDate(selDate)}</div>
          {dayAppts.length===0?<div className="empty-state"><div className="empty-icon">&#128219;</div><p>Nenhuma consulta</p></div>:dayAppts.map(a=>(<div key={a.id} className="appt"><div className="appt-time">{a.time}</div><div className="appt-info"><div className="appt-name">{a.clientName}</div><div className="appt-detail">{a.clientPhone&&<span>{a.clientPhone}</span>}{a.note&&<span>{a.note}</span>}</div><div style={{marginTop:"0.4rem",display:"flex",gap:"0.35rem",flexWrap:"wrap"}}><span className={"badge badge-"+a.status}>{a.status==="pending"?"Pendente":a.status==="confirmed"?"Confirmado":"Cancelado"}</span>{a.status==="confirmed"&&<span className={"badge badge-"+(a.payStatus==="paid"?"paid":a.payStatus==="partial"?"partial":"unpaid")}>{a.payStatus==="paid"?"Pago":a.payStatus==="partial"?"Parcial":"Pgto. pendente"}</span>}</div></div><div className="appt-actions">{a.status==="pending"&&<><button className="btn btn-primary btn-sm" onClick={()=>doUpdate(a.id,"confirmed")}>OK</button><button className="btn btn-danger btn-sm" onClick={()=>setCancelModal(a)}>X</button></>}{a.status==="confirmed"&&<><button className="btn btn-ghost btn-sm" onClick={()=>setRepeatModal(a)} title="Repetir">&#128260;</button><button className="btn btn-danger btn-sm" onClick={()=>setCancelModal(a)}>Cancelar</button></>}</div></div>))}
        </div>
        <div className="card"><div className="card-title">Solicitacoes pendentes</div>
          {pending.length===0?<div className="empty-state"><div className="empty-icon">&#9989;</div><p>Nenhuma pendencia</p></div>:pending.map(a=>(<div key={a.id} className="appt"><div className="appt-time">{a.time}</div><div className="appt-info"><div className="appt-name">{a.clientName}</div><div className="appt-detail"><span>{formatDate(parseKey(a.dateKey))}</span>{a.clientPhone&&<span>{a.clientPhone}</span>}{a.note&&<span>{a.note}</span>}</div></div><div className="appt-actions"><button className="btn btn-primary btn-sm" onClick={()=>doUpdate(a.id,"confirmed")}>Confirmar</button><button className="btn btn-danger btn-sm" onClick={()=>setCancelModal(a)}>X</button></div></div>))}
        </div>
      </div>
    </div>)}
    {tab==="lembretes"&&<LembretesView config={config} appointments={appointments}/>}
    {tab==="financeiro"&&<FinanceView config={config} appointments={appointments} updateAppt={updateAppt}/>}
    {tab==="dashboard"&&<DashboardView config={config} appointments={appointments}/>}
    {tab==="prontuario"&&<ProntuarioView appointments={appointments} patients={patients} savePatient={savePatient}/>}
    {tab==="ferias"&&<VacoesView config={config} saveConfig={saveConfig} showToast={st}/>}
    {tab==="backup"&&<BackupView appointments={appointments} patients={patients} config={config}/>}
    {tab==="config"&&<ConfigPanel config={config} saveConfig={saveConfig} credentials={credentials} saveCreds={saveCreds} showToast={st}/>}
  </div>);
}

function ClientArea({config,appointments,addAppt,updateAppt,slots,user}){
  const clientNameSaved=localStorage.getItem("cn")||"";
  const parts=clientNameSaved.split(" ");
  const[step,setStep]=useState("calendar"),[selDate,setSelDate]=useState(null),[selTime,setSelTime]=useState(null);
  const[form,setForm]=useState({firstName:parts[0]||"",lastName:parts.slice(1).join(" ")||"",phone:localStorage.getItem("cp")||"",note:""});
  const[errs,setErrs]=useState({}),[toast,setToast]=useState(null),[modal,setModal]=useState(null);
  const today=new Date();const st=(msg,type="success")=>setToast({msg,type});
  const vacDates=config.vacationDates||[];
  const minBookDate=useMemo(()=>{const h=config.minAdvanceHours||24;const d=new Date();d.setHours(d.getHours()+h);return d;},[config.minAdvanceHours]);
  const markedDates={};
  for(let i=0;i<90;i++){const d=new Date(today.getFullYear(),today.getMonth(),today.getDate()+i);if(d<minBookDate||!config.workDays.includes(d.getDay()))continue;const k=dateKey(d);if(vacDates.includes(k))continue;const av=slots[k]||genSlots(config.workStart,config.workEnd);const bk=appointments.filter(a=>a.dateKey===k&&a.status!=="cancelled").length;if(av.length===0)continue;markedDates[k]=bk>=av.length?"full":"available";}
  const slotsForDay=d=>{if(!d)return[];const k=dateKey(d);const av=slots[k]||(config.workDays.includes(d.getDay())?genSlots(config.workStart,config.workEnd):[]);return av.map(t=>({time:t,booked:!!appointments.find(a=>a.dateKey===k&&a.time===t&&a.status!=="cancelled")}));};
  const myAppts=appointments.filter(a=>a.clientEmail===user.email&&a.status!=="cancelled");
  const allMyAppts=appointments.filter(a=>a.clientEmail===user.email);
  const validate=()=>{const e={};if(!form.firstName.trim())e.fn=true;if(!form.lastName.trim())e.ln=true;if(form.phone.replace(/\D/g,"").length<10)e.ph=true;return e;};
  const book=async()=>{
    const e=validate();if(Object.keys(e).length>0){setErrs(e);st("Preencha todos os campos.","error");return;}
    if(!selDate||!selTime)return st("Selecione data e horario.","error");
    if(selDate<minBookDate)return st("Agendamento com menos de "+(config.minAdvanceHours||24)+"h nao permitido.","error");
    const k=dateKey(selDate);
    if(appointments.find(a=>a.dateKey===k&&a.time===selTime&&a.status!=="cancelled"))return st("Horario ja ocupado.","error");
    const fullName=form.firstName.trim()+" "+form.lastName.trim();
    await addAppt({dateKey:k,time:selTime,clientName:fullName,clientPhone:formatPhone(form.phone),clientEmail:user.email,note:form.note,status:"pending",payStatus:"unpaid",price:config.sessionPrice});
    localStorage.setItem("cn",fullName);localStorage.setItem("cp",formatPhone(form.phone));
    st("Solicitacao enviada! Aguarde a confirmacao.");setStep("myappts");setSelDate(null);setSelTime(null);setForm(f=>({...f,note:""}));setErrs({});
  };
  const cancel=async id=>{await updateAppt(id,{status:"cancelled"});st("Consulta cancelada.");setModal(null);};
  const reschedule=appt=>{updateAppt(appt.id,{status:"cancelled"});setStep("calendar");st("Selecione o novo horario.");};
  return(<div className="client-area">
    {toast&&<Toast msg={toast.msg} type={toast.type} onDone={()=>setToast(null)}/>}
    {modal&&(<div className="overlay" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-title">Cancelar consulta</div><p style={{color:"var(--muted)",fontSize:"0.9rem"}}>Cancelar a consulta de <strong>{formatDate(parseKey(modal.dateKey))}</strong> as <strong>{modal.time}</strong>?</p><div className="modal-actions"><button className="btn btn-ghost" onClick={()=>setModal(null)}>Voltar</button><button className="btn btn-danger" onClick={()=>cancel(modal.id)}>Sim, cancelar</button></div></div></div>)}
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"2rem",flexWrap:"wrap",gap:"1rem"}}>
      <div><div className="section-title">{config.professionalName}</div><div className="section-sub">{config.specialty} - {config.duration} min - {fmt(config.sessionPrice)}</div></div>
      <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap"}}>
        <button className="btn btn-ghost btn-sm" onClick={()=>setStep("calendar")}>Agendar</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>setStep("myappts")}>Proximas{myAppts.filter(a=>a.status==="pending").length>0&&<span style={{background:"var(--accent)",color:"white",borderRadius:"20px",padding:"0 6px",fontSize:"0.72rem",marginLeft:"2px"}}>{myAppts.filter(a=>a.status==="pending").length}</span>}</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>setStep("hist")}>Historico</button>
      </div>
    </div>
    {step==="myappts"&&(<div>
      <div className="section-title" style={{fontSize:"1.3rem"}}>Ola, {form.firstName||"!"}</div>
      <div className="section-sub">Suas proximas consultas</div>
      {myAppts.filter(a=>a.dateKey>=dateKey(today)).length===0?<div className="card"><div className="empty-state"><div className="empty-icon">&#128219;</div><p>Nenhuma consulta agendada</p></div></div>:
        myAppts.filter(a=>a.dateKey>=dateKey(today)).sort((a,b)=>a.dateKey.localeCompare(b.dateKey)||a.time.localeCompare(b.time)).map(a=>(<div key={a.id} className="appt"><div className="appt-time">{a.time}</div><div className="appt-info"><div className="appt-name">{formatDate(parseKey(a.dateKey))}</div><div className="appt-detail">{a.note||"Sem observacoes"}</div><div style={{marginTop:"0.4rem",display:"flex",gap:"0.35rem",flexWrap:"wrap"}}><span className={"badge badge-"+a.status}>{a.status==="pending"?"Aguardando confirmacao":"Confirmado"}</span>{a.status==="confirmed"&&<span className={"badge badge-"+(a.payStatus==="paid"?"paid":"unpaid")}>{a.payStatus==="paid"?"Pago":"Pgto. pendente"}</span>}</div></div><div className="appt-actions"><button className="btn btn-ghost btn-sm" onClick={()=>reschedule(a)}>Trocar</button><button className="btn btn-danger btn-sm" onClick={()=>setModal(a)}>Cancelar</button></div></div>))}
      <div style={{marginTop:"1rem",textAlign:"center"}}><button className="btn btn-primary" onClick={()=>setStep("calendar")}>+ Novo agendamento</button></div>
    </div>)}
    {step==="hist"&&(<div>
      <div className="section-title" style={{fontSize:"1.3rem"}}>Historico completo</div>
      <div className="section-sub">Todas as sessoes e pagamentos</div>
      {allMyAppts.length===0?<div className="card"><div className="empty-state"><div className="empty-icon">&#128219;</div><p>Nenhum historico</p></div></div>:
        [...allMyAppts].sort((a,b)=>b.dateKey.localeCompare(a.dateKey)).map(a=>(<div key={a.id} className="client-hist">
          <div style={{minWidth:55,fontFamily:"'Playfair Display',serif",fontSize:"0.95rem"}}>{a.time}</div>
          <div style={{flex:1}}><div style={{fontWeight:600,fontSize:"0.9rem"}}>{formatDate(parseKey(a.dateKey))}</div>{a.note&&<div style={{fontSize:"0.78rem",color:"var(--muted)"}}>{a.note}</div>}</div>
          <div style={{display:"flex",gap:"0.35rem",flexWrap:"wrap",justifyContent:"flex-end"}}>
            <span className={"badge badge-"+a.status}>{a.status==="confirmed"?"Confirmado":a.status==="pending"?"Pendente":"Cancelado"}</span>
            {a.status==="confirmed"&&<span className={"badge badge-"+(a.payStatus==="paid"?"paid":a.payStatus==="partial"?"partial":"unpaid")}>{a.payStatus==="paid"?"Pago":a.payStatus==="partial"?"Parcial":"Pendente"}</span>}
          </div>
        </div>))}
    </div>)}
    {(step==="calendar"||step==="slots"||step==="form")&&(<div className="grid-2">
      <div className="card"><div className="card-title">Escolha uma data</div>
        <MiniCalendar selected={selDate} onSelect={d=>{setSelDate(d);setSelTime(null);setStep("slots");}} markedDates={markedDates} minDate={minBookDate} blockedDates={vacDates}/>
        <div style={{marginTop:"0.75rem",fontSize:"0.8rem",color:"var(--muted)",display:"flex",gap:"1rem",flexWrap:"wrap"}}><span style={{color:"var(--sage)"}}>● Disponivel</span><span style={{color:"var(--accent)"}}>● Lotado</span></div>
        {(config.minAdvanceHours||24)>0&&<p style={{fontSize:"0.78rem",color:"var(--muted)",marginTop:"0.5rem"}}>Minimo {config.minAdvanceHours||24}h de antecedencia.</p>}
      </div>
      <div>
        {selDate&&(<div className="card" style={{marginBottom:"1.5rem"}}><div className="card-title">Horarios - {formatDate(selDate)}</div>
          {vacDates.includes(dateKey(selDate))?<p style={{color:"var(--muted)",fontSize:"0.88rem"}}>Sem atendimento neste dia.</p>:!config.workDays.includes(selDate.getDay())?<p style={{color:"var(--muted)",fontSize:"0.88rem"}}>Sem atendimento neste dia.</p>:(()=>{
            const sl=slotsForDay(selDate);
            if(sl.length===0)return<p style={{color:"var(--muted)",fontSize:"0.88rem"}}>Sem horarios.</p>;
            if(!sl.find(s=>!s.booked))return<p style={{color:"var(--muted)",fontSize:"0.88rem"}}>Todos ocupados.</p>;
            return(<div className="slots-grid">{sl.map(s=>(<button key={s.time} className={"slot "+(s.booked?"occupied":selTime===s.time?"selected":"free")} disabled={s.booked} onClick={()=>{if(!s.booked){setSelTime(s.time);setStep("form");}}}>{s.booked?s.time+" - Ocupado":s.time}</button>))}</div>);
          })()}
        </div>)}
        {step==="form"&&selDate&&selTime&&(<div className="card"><div className="card-title">Solicitar agendamento</div>
          <div style={{background:"var(--sage-light)",borderRadius:10,padding:"0.85rem 1rem",marginBottom:"1.25rem",fontSize:"0.9rem"}}>Data: <strong>{formatDate(selDate)}</strong> - <strong>{selTime}</strong> - {fmt(config.sessionPrice)}</div>
          <div className="grid-2">
            <div className="form-row"><label>Nome<span className="req">*</span></label><input className={errs.fn?"err":""} value={form.firstName} onChange={e=>{setForm(f=>({...f,firstName:e.target.value}));setErrs(er=>({...er,fn:false}));}} placeholder="Maria"/></div>
            <div className="form-row"><label>Sobrenome<span className="req">*</span></label><input className={errs.ln?"err":""} value={form.lastName} onChange={e=>{setForm(f=>({...f,lastName:e.target.value}));setErrs(er=>({...er,ln:false}));}} placeholder="Silva"/></div>
          </div>
          <div className="form-row"><label>Telefone<span className="req">*</span></label><input className={errs.ph?"err":""} value={form.phone} onChange={e=>{setForm(f=>({...f,phone:formatPhone(e.target.value)}));setErrs(er=>({...er,ph:false}));}} placeholder="(11) 99999-9999"/>{errs.ph&&<div className="hint err">Numero invalido.</div>}</div>
          <div className="form-row"><label>Observacao</label><input value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} placeholder="Ex: primeira consulta, troca de horario..."/></div>
          <button className="btn btn-primary" style={{width:"100%",justifyContent:"center"}} onClick={book}>Solicitar agendamento</button>
        </div>)}
        {!selDate&&<div className="card"><div className="empty-state"><div className="empty-icon">&#128197;</div><p>Selecione uma data para ver os horarios</p></div></div>}
      </div>
    </div>)}
  </div>);
}

export default function App(){
  const[view,setView]=useState("client");
  const[config,saveConfig,cfgReady]=useFirebaseDoc("settings/config",DEFAULT_CONFIG);
  const[credentials,saveCreds,credsReady]=useFirebaseDoc("settings/credentials",DEFAULT_CREDS);
  const[slots,saveSlots,slotsReady]=useFirebaseDoc("settings/slots",{});
  const[appointments,addAppt,addApptsBatch,updateAppt,cancelAllFuture,apptsReady]=useAppointments();
  const[patients,savePatient,patientsReady]=usePatients();
  const authHook=useClientAuth();
  const[proLoggedIn,setProLoggedIn]=useState(()=>sessionStorage.getItem("pro")==="1");
  const ready=cfgReady&&credsReady&&slotsReady&&apptsReady&&patientsReady&&authHook.ready;
  const proLogin=()=>{sessionStorage.setItem("pro","1");setProLoggedIn(true);};
  const proLogout=()=>{sessionStorage.removeItem("pro");setProLoggedIn(false);setView("client");};
  if(!ready)return(<><style>{css}</style><div className="loading"><div className="spinner"/><p>Carregando...</p></div></>);
  return(<>
    <style>{css}</style>
    <div className="app">
      <header className="header">
        <div className="logo">agenda<span>.</span>app</div>
        <div className="tab-bar">
          <button className={"tab-btn"+(view==="client"?" active":"")} onClick={()=>setView("client")}>Agendamento</button>
          <button className={"tab-btn"+(view==="pro"?" active":"")} onClick={()=>setView("pro")}>{proLoggedIn?<span className="pro-badge">Profissional</span>:"Profissional"}</button>
          {proLoggedIn&&view==="pro"&&<button className="tab-btn" onClick={proLogout} style={{color:"rgba(250,248,244,0.4)"}}>Sair</button>}
          {authHook.user&&view==="client"&&<button className="tab-btn" onClick={()=>authHook.logout()} style={{color:"rgba(250,248,244,0.4)"}}>Sair</button>}
        </div>
      </header>
      {view==="client"
        ?(!authHook.user?<ClientAuthScreen authHook={authHook} proName={config.professionalName}/>:<main className="main"><ClientArea config={config} appointments={appointments} addAppt={addAppt} updateAppt={updateAppt} slots={slots} user={authHook.user}/></main>)
        :(!proLoggedIn?<ProLoginScreen credentials={credentials} onLogin={proLogin}/>:<main className="main"><ProfessionalView config={config} saveConfig={saveConfig} credentials={credentials} saveCreds={saveCreds} appointments={appointments} addAppt={addAppt} addApptsBatch={addApptsBatch} updateAppt={updateAppt} cancelAllFuture={cancelAllFuture} slots={slots} saveSlots={saveSlots} patients={patients} savePatient={savePatient}/></main>)}
    </div>
  </>);
}
