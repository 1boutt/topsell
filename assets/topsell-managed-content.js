(function(){
"use strict";
const esc=s=>String(s||"");
const node=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
const link=(href,label)=>{const a=node("a");a.href=href||"#";a.textContent=label||"Lihat selengkapnya";return a;};
function section(title,items,kind){
 if(!Array.isArray(items)||!items.length)return null;
 const wrap=node("section","topsell-managed-section topsell-managed-"+kind);
 const h=node("h2");h.textContent=title;wrap.append(h);
 const grid=node("div","topsell-managed-grid");
 items.filter(x=>x&&x.active!==false).forEach(x=>{
  const card=node("article","topsell-managed-card");
  if(x.image){const img=node("img");img.loading="lazy";img.src=x.image;img.alt=x.title||x.name||title;card.append(img);}
  const heading=node("h3");heading.textContent=x.title||x.name||"";card.append(heading);
  if(x.description||x.text){const p=node("p");p.textContent=x.description||x.text;card.append(p);}
  if(x.price){const p=node("p");p.textContent="Rp "+Number(x.price).toLocaleString("id-ID");card.append(p);}
  if(x.url||x.link)card.append(link(x.url||x.link,x.button_text||"Lihat selengkapnya"));
  if(x.address){const p=node("p");p.textContent=x.address;card.append(p);}
  if(x.phone){const p=node("p");p.textContent=x.phone;card.append(p);}
  grid.append(card);
 });
 wrap.append(grid);return wrap;
}
async function run(){
 try{
  const r=await fetch("/data/site-content.json",{cache:"no-store"});if(!r.ok)return;
  const d=await r.json();const root=document.querySelector("main")||document.querySelector("#content")||document.body;
  const defs=[
   ["Kategori dari Admin",d.categories,"categories"],
   ["Promo & Diskon",d.promotions,"promotions"],
   ["Event TopSell",d.events,"events"],
   ["Artikel Terbaru",d.articles,"articles"],
   ["Ulasan Pelanggan",d.testimonials,"testimonials"],
   ["Penghargaan TopSell",d.awards,"awards"],
   ["Lokasi Toko",d.stores,"stores"]
  ];
  defs.forEach(([title,items,kind])=>{const el=section(title,items,kind);if(el)root.append(el);});
  if(Array.isArray(d.navigation)&&d.navigation.length){
   const nav=node("nav","topsell-managed-navigation");
   d.navigation.filter(x=>x&&x.active!==false).forEach(x=>nav.append(link(x.url,x.label)));
   const header=document.querySelector("header");(header||root).append(nav);
  }
  if(d.footer_text||Array.isArray(d.footer_links)){
   const footer=document.querySelector("footer")||node("footer","topsell-managed-footer");
   if(d.footer_text){const p=node("p");p.textContent=d.footer_text;footer.append(p);}
   (d.footer_links||[]).filter(x=>x&&x.active!==false).forEach(x=>footer.append(link(x.url,x.label)));
   if(!footer.isConnected)root.append(footer);
  }
 }catch(e){console.warn("TopSell: konten Admin tidak dapat dimuat",e);}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run,{once:true});else run();
})();