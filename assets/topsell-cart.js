(async function(){
const KEY="topsell_local_cart_v1",host=document.getElementById("cart-list"),total=document.getElementById("cart-total");
const money=n=>"Rp"+Number(n||0).toLocaleString("id-ID");
try{const r=await fetch("/data/products.json",{cache:"no-store"});const data=await r.json();const products=data.products||[];const cart=JSON.parse(localStorage.getItem(KEY)||"[]");host.textContent="";
if(!cart.length){host.textContent="Keranjang Anda masih kosong.";return;}
let sum=0;cart.forEach(item=>{const p=products.find(x=>String(x.original_id)===String(item.id)||String(x.sku)===String(item.id));if(!p)return;const line=Number(p.price||0)*Number(item.qty||1);sum+=line;const row=document.createElement("div");row.style.cssText="display:flex;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid #e5e7eb";const img=document.createElement("img");img.src=p.image;img.alt=p.name;img.width=72;img.height=72;img.style.objectFit="contain";const info=document.createElement("div");info.style.flex="1";const name=document.createElement("strong");name.textContent=p.name;const detail=document.createElement("p");detail.textContent=money(p.price)+" × "+item.qty;info.append(name,detail);row.append(img,info);host.append(row);});
total.textContent="Total sementara: "+money(sum);
}catch(e){host.textContent="Keranjang belum dapat dimuat. Silakan coba kembali.";}
})();