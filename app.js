import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabaseClient.js";

const start = new Date(2026, 11, 16, 21, 0, 0);
const ALLOWED_UPLOAD_EMAILS = ["tayrondrankiewicz0905@gmail.com", "isabell@gmail.com"];
const $ = (id) => document.getElementById(id);
const configured = !SUPABASE_URL.includes("DEIN-PROJEKT") && !SUPABASE_PUBLISHABLE_KEY.includes("DEIN_");
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;
let currentUser = null;
let photoUrls = [];
let loginPanelOpen = false;

function canUpload() {
  return !!currentUser && ALLOWED_UPLOAD_EMAILS.includes((currentUser.email || "").toLowerCase());
}

document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b === button));
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === button.dataset.page));
}));

function addMonths(date, amount) {
  const d = new Date(date); const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + amount);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last)); return d;
}
function updateCounter() {
  const now = new Date();
  if (now < start) {
    const diff = start - now;
    const values = {years:0,months:0,weeks:Math.floor(diff/604800000),days:Math.floor(diff/86400000)%7,hours:Math.floor(diff/3600000)%24,minutes:Math.floor(diff/60000)%60,seconds:Math.floor(diff/1000)%60};
    Object.entries(values).forEach(([key,value]) => $(key).textContent = value);
    $("counter-caption").textContent = "Der Countdown bis zu unserem gemeinsamen Start";
    const sinceLine = document.querySelector(".since-line"); if (sinceLine) sinceLine.textContent = "Bis zu unserem ersten gemeinsamen Kapitel ♥";
    return;
  }
  let years = now.getFullYear() - start.getFullYear();
  if (addMonths(start, years * 12) > now) years--;
  let cursor = addMonths(start, years * 12);
  let months = (now.getFullYear()-cursor.getFullYear())*12 + now.getMonth()-cursor.getMonth();
  if (addMonths(cursor, months) > now) months--;
  cursor = addMonths(cursor, months);
  const rest = now - cursor; const days = Math.floor(rest / 86400000);
  const values = {years,months,weeks:Math.floor(days/7),days:days%7,hours:Math.floor(rest/3600000)%24,minutes:Math.floor(rest/60000)%60,seconds:Math.floor(rest/1000)%60};
  Object.entries(values).forEach(([key,value]) => $(key).textContent = value);
  $("counter-caption").textContent = "Unsere gemeinsame Zeit – und sie wächst jede Sekunde";
}
updateCounter(); setInterval(updateCounter,1000);

function toast(message) {
  const el=$("toast"); el.textContent=message; el.classList.add("show");
  setTimeout(()=>el.classList.remove("show"),3200);
}
function setAuthStatus(message){$("auth-status").textContent=message;}
function updateUploadAccess(){
  const allowed=canUpload() && !!supabase;
  $("upload-panel").hidden=!(allowed || loginPanelOpen);
  $("auth-row").hidden=allowed;
  $("logout-button").hidden=!allowed;
  $("auth-status").hidden=false;
  $("upload-label").hidden=!allowed;
  $("upload-hint").hidden=!allowed;
  $("photo-input").disabled=!allowed;
  $("upload-label").classList.toggle("disabled",!allowed);
  $("upload-label").querySelector("span").textContent="Fotos und Videos auswählen";
}
async function requestPasswordLogin(){
  if(!supabase){setAuthStatus("Der private Zugang ist noch nicht eingerichtet.");return;}
  const email=$("email").value.trim().toLowerCase();
  const password=$("password").value;
  if(!ALLOWED_UPLOAD_EMAILS.includes(email)){setAuthStatus("Diese E-Mail-Adresse ist nicht freigeschaltet.");return;}
  if(!password){setAuthStatus("Bitte gib dein Passwort ein.");return;}
  setAuthStatus("Anmeldung wird geprüft …");
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error||!data?.session){
    setAuthStatus("Anmeldung fehlgeschlagen: E-Mail-Adresse oder Passwort ist falsch.");
    return;
  }
  currentUser=data.user;
  updateUploadAccess();
  setAuthStatus("Erfolgreich angemeldet. Ihr könnt jetzt Fotos hochladen ♥");
  await loadPhotos();
}
$("secret-access").addEventListener("click",()=>{
  if(canUpload()) return;
  loginPanelOpen=!loginPanelOpen;
  updateUploadAccess();
  if(loginPanelOpen) $("email").focus();
});
$("password-confirm").addEventListener("click",requestPasswordLogin);
$("logout-button").addEventListener("click",async()=>{
  if(!supabase) return;
  $("logout-button").disabled=true;
  $("logout-button").textContent="Wird abgemeldet …";
  const {error}=await supabase.auth.signOut();
  if(error){setAuthStatus("Abmeldung fehlgeschlagen: "+error.message);$("logout-button").disabled=false;$("logout-button").textContent="Abmelden";return;}
  currentUser=null;loginPanelOpen=false;updateUploadAccess();
  $("password").value="";
  $("logout-button").disabled=false;$("logout-button").textContent="Abmelden";
  setAuthStatus("Du wurdest abgemeldet.");
  await loadPhotos();
});
$("password").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();requestPasswordLogin();}});
async function loadPhotos(){
  if(!supabase)return;
  const {data,error}=await supabase.from("memories").select("id,storage_path,title,created_at").order("created_at",{ascending:false});
  if(error){$("gallery").innerHTML='<div class="empty-state"><h3>Erinnerungen konnten nicht geladen werden</h3><p>Bitte später erneut versuchen.</p></div>';$("photo-count").textContent="Nicht verfügbar";return;}
  const gallery=$("gallery"); gallery.innerHTML="";
  if(!data?.length){gallery.innerHTML='<div class="empty-state"><span class="empty-heart">♡</span><h3>Hier beginnt unsere Bildergeschichte</h3><p>Unsere gemeinsamen Erinnerungen erscheinen hier.</p></div>';$("photo-count").textContent="0 Erinnerungen";return;}
  $("photo-count").textContent=data.length+(data.length===1?" Erinnerung":" Erinnerungen");
  for(const item of data){
    const {data:file}=supabase.storage.from("couple-memories").getPublicUrl(item.storage_path);
    const photoUrl=file.publicUrl;
    const card=document.createElement("div");card.className="photo-card";
    const isVideo=/\.mp4$/i.test(item.storage_path);
    let media;
    if(isVideo){media=document.createElement("video");media.className="video-preview";media.src=photoUrl;media.muted=true;media.playsInline=true;media.preload="metadata";media.setAttribute("aria-label",item.title||"Gemeinsames Video");}
    else{media=document.createElement("img");media.src=photoUrl;media.alt=item.title||"Gemeinsame Erinnerung";media.loading="lazy";}
    const caption=document.createElement("span");caption.className="photo-title";
    const fileBase=item.storage_path.split("/").pop().slice(37).replace(/\.[^.]+$/, "");
    const normalizedTitle=(item.title||"").replace(/[^a-zA-Z0-9._-]/g,"-");
    const savedTitle=(item.title && normalizedTitle !== fileBase) ? item.title : "";
    caption.textContent=savedTitle || new Date(item.created_at).toLocaleDateString("de-DE");
    card.append(media,caption);card.addEventListener("click",()=>openLightbox(photoUrl,isVideo));
    if(canUpload()){
      const editBox=document.createElement("div");editBox.className="photo-caption-editor";
      const captionInput=document.createElement("input");captionInput.type="text";captionInput.maxLength=160;captionInput.placeholder="Kurze Beschreibung hinzufügen …";captionInput.value=savedTitle;captionInput.setAttribute("aria-label","Beschreibung für diese Erinnerung");
      const saveCaption=document.createElement("button");saveCaption.type="button";saveCaption.className="photo-caption-save";saveCaption.textContent="Text speichern";
      editBox.append(captionInput,saveCaption);card.append(editBox);
      editBox.addEventListener("click",event=>event.stopPropagation());
      captionInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();saveCaption.click();}});
      saveCaption.addEventListener("click",async event=>{
        event.stopPropagation();
        const value=captionInput.value.trim();
        if(!value){toast("Bitte gib eine kurze Beschreibung ein.");captionInput.focus();return;}
        saveCaption.disabled=true;saveCaption.textContent="Speichert …";
        const {error}=await supabase.from("memories").update({title:value}).eq("id",item.id);
        if(error){setAuthStatus("Beschreibung konnte nicht gespeichert werden: "+error.message);saveCaption.disabled=false;saveCaption.textContent="Text speichern";return;}
        toast("Beschreibung gespeichert ♥");await loadPhotos();
      });
      const deleteButton=document.createElement("button");deleteButton.type="button";deleteButton.className="photo-delete";deleteButton.textContent="🗑 Löschen";deleteButton.setAttribute("aria-label","Erinnerung löschen");
      deleteButton.addEventListener("click",async event=>{
        event.stopPropagation();
        if(!confirm("Möchtest du diese Erinnerung wirklich dauerhaft löschen?"))return;
        deleteButton.disabled=true;deleteButton.textContent="Wird gelöscht …";
        const {error:dbError}=await supabase.from("memories").delete().eq("id",item.id);
        if(dbError){setAuthStatus("Foto konnte nicht gelöscht werden: "+dbError.message);deleteButton.disabled=false;deleteButton.textContent="🗑 Foto löschen";return;}
        const {error:storageError}=await supabase.storage.from("couple-memories").remove([item.storage_path]);
        if(storageError){setAuthStatus("Foto-Eintrag gelöscht, aber die Datei konnte nicht entfernt werden: "+storageError.message);}
        else{toast("Erinnerung wurde gelöscht ♥");}
        await loadPhotos();
      });
      card.append(deleteButton);
    }
    gallery.append(card);
  }
}
function openLightbox(url,isVideo=false){
  const image=$("lightbox-image"),video=$("lightbox-video");
  if(isVideo){image.hidden=true;video.hidden=false;video.src=url;video.currentTime=0;video.play().catch(()=>{});}
  else{video.pause();video.removeAttribute("src");video.load();video.hidden=true;image.hidden=false;image.src=url;}
  $("lightbox").classList.add("open");$("lightbox").setAttribute("aria-hidden","false");
}
function closeLightbox(){const video=$("lightbox-video");video.pause();video.removeAttribute("src");video.load();$("lightbox").classList.remove("open");$("lightbox").setAttribute("aria-hidden","true");$("lightbox-image").src="";}
$("lightbox-close").addEventListener("click",closeLightbox);
$("lightbox").addEventListener("click",e=>{if(e.target===$("lightbox"))closeLightbox();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeLightbox();});

$("photo-input").addEventListener("change",async e=>{
  const files=[...e.target.files];if(!files.length||!supabase||!canUpload())return;
  let uploaded=0;const errors=[];
  for(const file of files){
    const isVideo=file.type==="video/mp4"||/\.mp4$/i.test(file.name);
    const isImage=file.type.startsWith("image/");
    if(!isImage&&!isVideo){errors.push(file.name+": nur Bilder und MP4-Videos sind erlaubt");continue;}
    const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
    const path=currentUser.id+"/"+crypto.randomUUID()+"-"+safeName;
    const {error:uploadError}=await supabase.storage.from("couple-memories").upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError){errors.push(file.name+": Upload fehlgeschlagen – "+uploadError.message);continue;}
    const {error:dbError}=await supabase.from("memories").insert({storage_path:path,title:file.name.replace(/\.[^.]+$/,"")});
    if(dbError){await supabase.storage.from("couple-memories").remove([path]);errors.push(file.name+": Eintrag konnte nicht gespeichert werden – "+dbError.message);continue;}
    uploaded++;
  }
  e.target.value="";await loadPhotos();
  if(errors.length){setAuthStatus((uploaded?uploaded+" Datei(en) gespeichert. ":"")+"Fehler: "+errors.join(" | "));toast(uploaded?uploaded+" Datei(en) gespeichert – einige Uploads sind fehlgeschlagen":"Upload fehlgeschlagen – Details stehen oben");}
  else if(uploaded){toast(uploaded+" Datei(en) wurden gespeichert ♥");}
  else{toast("Keine unterstützte Datei ausgewählt");}
});
async function init(){
  if(!configured){setAuthStatus("Supabase ist noch nicht eingerichtet. Trage URL und Publishable Key in supabaseClient.js ein.");updateUploadAccess();return;}
  const {data:{session}}=await supabase.auth.getSession();currentUser=session?.user||null;
  supabase.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;updateUploadAccess();if(currentUser){setAuthStatus("Angemeldet als "+currentUser.email);}else{setAuthStatus("Alle können die Erinnerungen ansehen. Zum Hochladen müssen Tayron oder Isabell angemeldet sein.");}});
  updateUploadAccess();
  if(currentUser){setAuthStatus("Angemeldet als "+currentUser.email);}
  else{setAuthStatus("Alle können die Erinnerungen ansehen. Zum Hochladen müssen Tayron oder Isabell angemeldet sein.");}
  await loadPhotos();
}
init();
