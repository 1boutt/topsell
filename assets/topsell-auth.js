(function(){
"use strict";
const SUPABASE_URL="https://qqzksuioessohwiykoyr.supabase.co";
const SUPABASE_KEY="sb_publishable_8H7dailps21662OW64ifxA_UzwvPr04";
const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
const msg=$("message");
function say(text,ok){if(!msg)return;msg.textContent=text;msg.className=ok?"success":"";}
async function syncProfile(user,meta){
 if(!user)return;
 const row={id:user.id,full_name:meta?.full_name||user.user_metadata?.full_name||user.email||"Pelanggan",phone:meta?.phone||user.user_metadata?.phone||null,updated_at:new Date().toISOString()};
 const {error}=await client.from("customer_profiles").upsert(row,{onConflict:"id"});
 if(error)throw error;
}
const login=$("login-form"),register=$("register-form");
if(login&&register){
 $("tab-login").addEventListener("click",()=>{login.hidden=false;register.hidden=true;$("tab-login").classList.add("active");$("tab-register").classList.remove("active");say("");});
 $("tab-register").addEventListener("click",()=>{login.hidden=true;register.hidden=false;$("tab-register").classList.add("active");$("tab-login").classList.remove("active");say("");});
 login.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(login);say("Memeriksa akun…");const {data,error}=await client.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});if(error){say(error.message);return;}try{await syncProfile(data.user);location.href="/profil/";}catch(err){say("Login berhasil, tetapi profil belum tersimpan: "+err.message);}});
 register.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(register);say("Mendaftarkan akun…");const full_name=String(f.get("full_name")).trim(),phone=String(f.get("phone")).trim(),email=String(f.get("email")).trim(),password=String(f.get("password"));const {data,error}=await client.auth.signUp({email,password,options:{data:{full_name,phone},emailRedirectTo:window.location.origin+"/auth/"}});if(error){say(error.message);return;}if(data.session&&data.user){try{await syncProfile(data.user,{full_name,phone});location.href="/profil/";}catch(err){say("Akun dibuat, tetapi profil gagal disimpan: "+err.message);}}else{say("Pendaftaran berhasil. Silakan buka email untuk konfirmasi akun, lalu masuk kembali.",true);}});
}
if($("profile-state")){
 (async()=>{const {data,error}=await client.auth.getUser();if(error||!data.user){$("profile-state").textContent="Anda belum masuk. Silakan masuk atau daftar.";const a=document.createElement("a");a.href="/auth/";a.textContent="Masuk / Daftar";$("profile-state").append(" ",a);return;}
 const user=data.user;try{await syncProfile(user);const {data:profile}=await client.from("customer_profiles").select("full_name,phone").eq("id",user.id).single();$("profile-name").value=profile?.full_name||user.user_metadata?.full_name||"";$("profile-phone").value=profile?.phone||user.user_metadata?.phone||"";$("profile-state").textContent=user.email||"Akun pelanggan";$("profile-data").hidden=false;}catch(err){$("profile-state").textContent="Gagal memuat profil: "+err.message;}
 })();
 $("save-profile").addEventListener("click",async()=>{const {data:{user}}=await client.auth.getUser();if(!user)return;const row={id:user.id,full_name:$("profile-name").value.trim(),phone:$("profile-phone").value.trim(),updated_at:new Date().toISOString()};const {error}=await client.from("customer_profiles").upsert(row,{onConflict:"id"});say(error?error.message:"Profil berhasil disimpan.",!error);});
 $("logout").addEventListener("click",async()=>{await client.auth.signOut();location.href="/auth/";});
}
})();