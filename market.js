'use strict';
const $ = selector => document.querySelector(selector);
const preview = location.search.includes('preview=1');
const money = n => '$'+Number(n).toFixed(2);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const dialog = $('dialog');
let products=[], categories=[], selected=0, items=[], total=0;
let token = preview ? '' : sessionStorage.getItem('girarToken');
function photo(product) {
    return 'images/products/'+encodeURIComponent(product.imageUrl || 'missing');
}
document.addEventListener('error',event=>{
    const img=event.target;
    if(img.tagName==='IMG' && !img.src.endsWith('seal.png')) img.src='images/seal.png';
},true);
async function api(path,method='GET',body) {
    if(preview) throw Error('Preview only');
    const headers={};
    if(token) headers.Authorization='Bearer '+token;
    if(body) headers['Content-Type']='application/json';
    const response=await fetch(config.baseUrl+path,{method,headers,body:JSON.stringify(body)});
    if(response.status===401 && path!='/login') {
        signOut();
        throw Error('Please sign in again.');
    }
    if(!response.ok) throw Error(path==='/login'?'Check your username and password.':'Request failed ('+response.status+').');
    const text=await response.text();
    return text ? JSON.parse(text) : {};
}
function handle(action) {
    return async event=>{
        event.preventDefault();
        const target=event.currentTarget;
        target.disabled=true;
        $('#error').textContent='';
        try {await action(event);}
        catch(e){$(dialog.open?'#error':'#notice').textContent=e.message;}
        finally {target.disabled=false;}
    };
}
function show(content) {
    dialog.querySelector('article').innerHTML=content;
    $('#error').textContent='';
    if(!dialog.open) dialog.showModal(); dialog.scrollTop=0;
}
$('.close').onclick=()=>dialog.close();
$('#signOut').onclick=()=>{ if(!busy) signOut(); };
function signOut(){
    token='';
    loadSaved();
    favorites=false;
    sessionStorage.removeItem('girarToken');
    update({}); render(); if(location.hash==="#cart") location.hash="shop";
    dialog.close();
}
function login(){
    show('<h2>Sign in</h2><form><label>Username<input name="username" required autocomplete="username"></label><label>Password<input type="password" name="password" required autocomplete="current-password"></label><button>Sign in</button></form>');
    dialog.querySelector('form').onsubmit=handle(async e=>{
        const data=await api('/login','POST',Object.fromEntries(new FormData(e.target)));
        token=data.token;
        sessionStorage.setItem('girarToken',token);
        loadSaved();
        dialog.close();
        update(await api('/cart'));render();
    });
}
$('#account').onclick=handle(async()=>{
    if(preview) return show('<h2>Preview mode</h2><p>Open index.html with your API running to sign in.</p>');
    if(!token) return login();
    const data=await api('/profile');
    const fields=['firstName','lastName','phone','email','address','city','state','zip'];
    show('<h2>Profile</h2><button class="plain" id="logout">Sign out</button><form>'+fields.map(k=>'<label>'+k.replace(/([A-Z])/g,' $1')+'<input name="'+k+'" value="'+escapeHtml(data[k])+'"></label>').join('')+'<button>Save profile</button></form>');
    $('#logout').onclick=signOut;
    dialog.querySelector('form').onsubmit=handle(async e=>{
        await api('/profile','PUT',{...data,...Object.fromEntries(new FormData(e.target))});
        show('<h2>Profile saved</h2>');
    });
});
const page=$('#cartPage');
const icon = path => '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
const bag=icon('M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3');
const arrow=icon('M4 12h16m-6-6 6 6-6 6');
const back=icon('M20 12H4m6-6-6 6 6 6');
const bin=icon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7');
const countItems=()=>items.reduce((sum,line)=>sum+Number(line.quantity),0);
const units=n=>n+' '+(n===1?'item':'items');
const cost=line=>money(line.lineTotal??((line.unitPrice??line.product.price)*line.quantity));
const heart=icon('M20 5a5 5 0 0 0-7 0l-1 1-1-1a5 5 0 0 0-7 7l8 8 8-8a5 5 0 0 0 0-7Z');
const user=icon('M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0');
const truck=icon('M2 17V5h12v12H8M14 9h4l4 5v3h-2M8 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0');
const cartIcon=icon('M2 4h3l3 11h11l3-8H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0');
const pack=p=>sample.find(s=>s.imageUrl===p.imageUrl)?.size||p.subCategory||'';
const key=p=>p.imageUrl+'|'+p.name;
// Keep favorites separate for each signed-in account on this browser.
function savedStorageKey(){
    if(preview)return 'girarPreviewFavorites';
    if(!token)return null;
    try{
        const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
        const bytes=Uint8Array.from(atob(part),c=>c.charCodeAt(0));
        const subject=JSON.parse(new TextDecoder().decode(bytes)).sub;
        return typeof subject==='string'&&subject ? 'girarFavorites:'+encodeURIComponent(subject) : null;
    }catch{return null;}
}
const saved=new Set();
function loadSaved(){
    saved.clear();
    const storageKey=savedStorageKey();
    if(!storageKey)return;
    try{
        const values=JSON.parse(localStorage.getItem(storageKey)||'[]');
        if(Array.isArray(values))values.filter(v=>typeof v==='string').forEach(v=>saved.add(v));
    }catch{/* Ignore invalid stored favorites. */}
}
loadSaved();
let favorites=false, busy=false, timer;
let minPrice=0, maxPrice=Infinity;
const catalogImages=new Set(sample.map(p=>p.imageUrl));
const id=p=>Number(p.productId);
const inCart=p=>items.find(x=>id(x.product)===id(p));
function flash(msg){
    clearTimeout(timer);
    $('#toast').textContent=msg;
    timer=setTimeout(()=>$('#toast').textContent='',2600);
}
function update(cart){
    if(cart)items=Object.values(cart.items||{});
    total=cart?.total??items.reduce((s,x)=>s+Number(x.lineTotal??(x.quantity*(x.unitPrice??x.product.price))),0);
    $('#basket').innerHTML=cartIcon+' Cart ('+countItems()+')';
    $('#account').innerHTML=user+'<span>'+(token?'Profile':'Account')+'</span>';
    $('#account').ariaLabel=token?'Profile':'Account';
    $('#signOut').hidden=!token;
    $('#saved').innerHTML=heart+'<span>Saved'+(saved.size?' ('+saved.size+')':'')+'</span>';
    $('#saved').ariaLabel='Saved products';
    $('#saved').classList.toggle('liked',saved.size>0);
    if(preview)sessionStorage.setItem('girarBasket',JSON.stringify(items.map(x=>[id(x.product),x.quantity])));
}
function save(p,yes){
    const storageKey=savedStorageKey();
    if(!storageKey)return;
    if(yes)saved.add(key(p));else saved.delete(key(p));
    localStorage.setItem(storageKey,JSON.stringify([...saved]));
    update({items,total});
}
function updateSubcategories(){
    const sub=$('#sub'), previous=sub.value;
    const names=[...new Set(products.filter(p=>!selected||Number(p.categoryId)===selected).map(p=>p.subCategory).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
    sub.replaceChildren(new Option('All',''),...names.map(name=>new Option(name,name)));
    sub.value=names.includes(previous)?previous:'';
}
function priceRange(low,high){
    const min=low===''?0:Number(low), max=high===''?Infinity:Number(high);
    if(!Number.isFinite(min)||min<0||(high!==''&&!Number.isFinite(max))||max<0||min>max) return null;
    return {min,max};
}
function applyPrices(){
    const low=$('#low'), high=$('#high');
    const range=low.validity.badInput||high.validity.badInput?null:priceRange(low.value,high.value);
    $('#filterError').textContent=range?'':'Enter valid nonnegative prices. Minimum cannot exceed maximum.';
    if(!range)return false;
    minPrice=range.min;maxPrice=range.max;
    render();return true;
}
function reset(){
    selected=0; favorites=false; minPrice=0; maxPrice=Infinity;
    for(const name of ['search','low','high','sub','sort'])$('#'+name).value='';
    $('#category').value='0';updateSubcategories();
    $('#filterError').textContent='';$('#filterPanel').open=false;
    render();
}
$('#home').onclick=reset;
$('#reset').onclick=reset;
$('#apply').onclick=()=>{if(applyPrices())$('#filterPanel').open=false;};
$('.shoplink').onclick=reset;
$('#saved').onclick=()=>{if(!preview&&!token)return login();reset();favorites=true;render();location.hash='shop';};
$('#search').oninput=()=>{
    favorites=false;render();
    if(['#cart','#restaurant'].includes(location.hash))location.hash='shop';
};
for(const name of ['low','high'])$('#'+name).oninput=applyPrices;
for(const name of ['sub','sort'])$('#'+name).onchange=render;
$('#category').onchange=()=>{
    selected=Number($('#category').value);updateSubcategories();render();
};
function step(p,n){
    return `<div class="step"><button data-do="less" data-id="${id(p)}" aria-label="Decrease ${escapeHtml(p.name)}" ${n===1?'disabled':''}>−</button>
    <input aria-label="Quantity of ${escapeHtml(p.name)}" type="number" inputmode="numeric" data-id="${id(p)}" min="1" value="${Number(n)}">
    <button data-do="more" data-id="${id(p)}" aria-label="Increase ${escapeHtml(p.name)}">+</button></div>`;
}
function tile(p){
    const liked=saved.has(key(p)), name=escapeHtml(p.name),line=inCart(p);
    return `<div class="tile">
    <button data-do="save" class="save ${liked?'liked':''}" aria-label="Save ${name}" aria-pressed="${liked}" data-id="${id(p)}">${heart}</button>
    <button class="details" data-do="details" data-id="${id(p)}"><img alt="" src="${photo(p)}"><strong>${name}</strong></button>
    <small>${escapeHtml(pack(p))}</small>
    <div class="buy"><b>${money(p.price)}</b>${line?step(p,line.quantity):`<button class="add" data-do="add" data-id="${id(p)}" aria-label="Add ${name}" ${p.stock===0?'disabled':''}>${p.stock===0?'Sold out':'+ Add'}</button>`}</div></div>`;
}
function render(){
    const query=$('#search').value.trim().toLowerCase();
    const shown=products.filter(p=>(!favorites||saved.has(key(p)))&&(!selected||Number(p.categoryId)===selected)&&Number(p.price)>=minPrice&&Number(p.price)<=maxPrice&&(!$('#sub').value||p.subCategory===$('#sub').value)&&[p.name,p.description,p.subCategory].join(' ').toLowerCase().includes(query));
    if($('#sort').value==='name')shown.sort((a,b)=>a.name.localeCompare(b.name));
    if($('#sort').value==='high')shown.sort((a,b)=>b.price-a.price);
    if($('#sort').value==='low')shown.sort((a,b)=>a.price-b.price);
    const heading=favorites?'Saved products':query?'Search results':categories.find(c=>Number(c.categoryId)===selected)?.name||'Market favorites';
    $('#heading').innerHTML=escapeHtml(heading)+' <small>'+shown.length+'</small>';
    const nav=$('#categories'),offset=nav.scrollLeft;
    nav.innerHTML=[{categoryId:0,name:'All groceries'},...categories].map(c=>{
        const p=products.find(p=>Number(p.categoryId)===Number(c.categoryId));
        return '<button data-cat="'+Number(c.categoryId)+'" class="'+(selected===Number(c.categoryId)&&!favorites?'active':'')+'">'+(p?'<img alt="" src="'+photo(p)+'">':bag)+escapeHtml(c.name)+'</button>';
    }).join('');
    nav.scrollLeft=offset;
    $('#grid').innerHTML=shown.map(tile).join('')||'<p class="none">'+(favorites?'No saved products here yet. Tap a heart to save a favorite.':'No matches. Try a different search.')+' <button data-do="reset">View all</button></p>';
}
$('#categories').onclick=e=>{
    const btn=e.target.closest('button');if(!btn)return;
    selected=Number(btn.dataset.cat);favorites=false;
    $('#category').value=String(selected);updateSubcategories();render();
};
const pairings={
    injera:['shiro','lentils','kibbeh','greens','ayib','onions'],
    coffee:['kolo','dabo','honey','dabokolo','sidama'],
    berbere:['lentils','onions','kibbeh','garlic','ginger'],
    tea:['honey','ginger','dabo'],shiro:['injera','garlic','onions'],
    lentils:['berbere','injera','onions'],greens:['garlic','ginger','oil']
};
function suggestions(){
    const names=items.map(x=>pairings[x.product.imageUrl?.split('.')[0]]||[]);
    const order=[...new Set(Array.from({length:6},(_,i)=>names.map(n=>n[i])).flat().filter(Boolean))];
    const rank=p=>{const i=order.indexOf(p.imageUrl?.split('.')[0]);return i<0?100:i};
    return products.filter(p=>!inCart(p)&&p.stock!==0&&!saved.has(key(p))).sort((a,b)=>rank(a)-rank(b)).slice(0,14);
}
function shelf(title,list,ref){
    if(!list.length)return '';
    return `<section class="shelf"><div class="tools"><h2>${title}</h2>
    <button data-do="prev" data-rail="${ref}" aria-label="Previous products">${back}</button>
    <button data-do="next" data-rail="${ref}" aria-label="Next products">${arrow}</button></div>
    <div class="rail" id="${ref}">${list.map(tile).join('')}</div></section>`;
}
function lineMarkup(x){
    if(x.product.productType==='RESTAURANT'){
        return restaurantCartLine(x);
    }
    const p=x.product;
    return `<section class="line"><button class="photo" data-do="details" data-id="${id(p)}"><img src="${photo(p)}" alt="${escapeHtml(p.name)}"></button>
    <div class="info"><h3>${escapeHtml(p.name)}</h3><small>${escapeHtml(pack(p))} · ${money(p.price)} each</small>
    <div class="actions"><button data-do="later" data-id="${id(p)}">${heart} Save for later</button><button data-do="remove" data-id="${id(p)}">${bin} Remove</button></div></div>
    ${step(p,x.quantity)}<strong>${cost(x)}</strong></section>`;
}
function drawCart(){
    const count=units(countItems()), offsets=[...page.querySelectorAll('.rail')].map(r=>[r.id,r.scrollLeft]);
    page.innerHTML=`<div class="cartHead"><a href="#shop">${back} Continue shopping</a></div>
    <div class="title"><h1>Your cart</h1><span>${count}</span></div>
    <div id="cartError" role="alert"></div>
    ${items.length?`<div class="columns"><div class="lines"><div class="store">${bag} Girar Market<button data-do="clear">Clear cart</button></div>
    ${items.map(lineMarkup).join('')}</div>
    <aside><h2>Order summary</h2>
    <div>Subtotal (${count}) <b>${money(total)}</b></div>
    <div>Store pickup <b class="free">Free</b></div>
    <div class="estimate">Estimated total <strong>${money(total)}</strong></div>
    <button data-do="checkout">Go to checkout ${arrow}</button>
    <p>${truck} ${preview?'Preview only · No order will be sent':'Collect your order at Girar Market'}</p></aside></div>`:
    `<div class="empty">${bag}<h2>Your cart is empty</h2><a href="#shop">Shop groceries ${arrow}</a></div>`}
    ${shelf('Saved for later',products.filter(p=>saved.has(key(p))&&!inCart(p)),'later')}
    ${shelf(items.length?'Pairs well with your cart':'Market favorites',suggestions(),'picks')}`;
    for(const [k,offset] of offsets)if($('#'+k))$('#'+k).scrollLeft=offset;
}
function showShop(){
    page.hidden=true;
    document.body.classList.remove('inCart');
    document.title='Girar Market | Ethiopian groceries';
}
function showCart(){
    document.body.classList.add('inCart');
    document.title='Your cart | Girar Market';
    page.hidden=false;
    drawCart();
    window.scrollTo(0,0);
}
function review(){
    if(!items.length)return;
    const lines=items.map(x=>`
        <div class="checkoutReviewLine">
            <img src="${checkoutPhoto(x)}"
                alt="${escapeHtml(x.product.name)}">
            <div class="checkoutReviewInfo">
                <strong>${escapeHtml(x.product.name)}</strong>
                ${x.customization?`<small>${escapeHtml(x.customization)}</small>`:''}
                <small>Quantity: ${Number(x.quantity)}</small>
            </div>
            <b>${cost(x)}</b>
        </div>
    `).join('');
    if(preview)return show('<h2>Preview checkout</h2>'+lines+'<b>Total '+money(total)+'</b><p>Sample cart only. No order has been placed.</p>');
    show('<h2>Review order</h2>'+lines+'<p><strong>Pickup at Girar Market</strong></p><p>We will prepare your order for collection at the store.</p><p>Total '+money(total)+'</p><button id="place">Place order</button>');
    $('#place').onclick=handle(async()=>{
        const result=await api('/orders','POST',{});
        update({});
        drawCart();
        show('<h2>Order placed</h2><p>'+escapeHtml(result.orderId?'Order #'+result.orderId:'Thank you for shopping at Girar Market.')+'</p><p>Your order will be prepared for store pickup.</p>');
    });
}
async function change(action,p,qty){
    if(busy)return;
    busy=true;
    try{
        if(action==='reset'){reset();return;}
        if(action==='details'){
            show('<img class="detailImg" src="'+photo(p)+'" alt=""><h2>'+escapeHtml(p.name)+'</h2><p>'+escapeHtml(pack(p))+' · '+money(p.price)+'</p><p>'+escapeHtml(p.description)+'</p><button data-do="add" data-id="'+id(p)+'" '+(p.stock===0?'disabled':'')+'>+ Add to cart</button>');
            return;
        }
        if(action==='save'){
            if(!preview&&!token)return login();
            save(p,!saved.has(key(p)));
            flash(saved.has(key(p))?'Saved '+p.name:'Removed from saved products');
        }else{
            if(dialog.open)dialog.close();
            if(!preview&&!token)return login();
            if(action==='checkout')return await review();
            if(action==='clear'){
                if(!confirm('Remove all items from your cart?'))return;
                update(preview?{}:await api('/cart','DELETE'));
            }else{
                const path='/cart/products/'+id(p), line=inCart(p);
                if(action==='add'){
                    if(preview){if(line)line.quantity++;else items.push({product:p,quantity:1});update();}
                    else update(await api(path,'POST',{}));
                    flash('Added '+p.name);
                }else if(action==='later'||action==='remove'){
                    if(preview){items=items.filter(x=>x!==line);update();}
                    else update(await api(path,'DELETE'));
                    if(action==='later')save(p,true);
                    flash(action==='later'?'Saved for later':'Removed '+p.name);
                }else{
                    const quantity=qty??Number(line.quantity)+(action==='more'?1:-1);
                    if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Enter a whole number of at least 1.');
                    if(preview){line.quantity=quantity;update();}
                    else update(await api(path,'PUT',{quantity}));
                }
            }
        }
        render();
        if(!page.hidden)drawCart();
    }catch(e){flash(e.message);}
    finally{busy=false;}
}
document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-do]');if(!btn)return;
    const action=btn.dataset.do;
    if(btn.dataset.rail){
        const rail=$('#'+btn.dataset.rail);
        rail.scrollBy({left:(action==='prev'?-1:1)*rail.clientWidth,behavior:'smooth'});
        return;
    }
    const product=products.find(p=>id(p)===Number(btn.dataset.id))||items.find(x=>id(x.product)===Number(btn.dataset.id))?.product;
    change(action,product);
});
document.addEventListener('change',e=>{
    if(!e.target.matches('.step input'))return;
    const line=items.find(x=>id(x.product)===Number(e.target.dataset.id));
    const n=Number(e.target.value);e.target.value=line.quantity;
    if(n!==line.quantity)change('set',line.product,n);
});
$('#basket').onclick=handle(async()=>{
    if(!preview&&!token)return login();
    if(!preview)update(await api('/cart'));
    if(location.hash==='#cart')showCart();else location.hash='cart';
});
page.addEventListener('click',e=>{if(e.target.closest('a[href="#shop"]'))reset();});
function route(){
    if(location.hash==='#restaurant'){
        showShop();
        showRestaurant();
        return;
    }
    document.body.classList.remove('inRestaurant');
    $('#restaurantPage').hidden=true;
    if(location.hash==='#cart'&&(preview||token))showCart();
    else {
        showShop();
        render();
        if(location.hash==='#shop')$('#shop').scrollIntoView();
        else window.scrollTo(0,0);
    }
}
async function start(){
    if(preview){
        products=[...sample];
        categories=departments.map((name,i)=>({name,categoryId:i+1}));
        $('#mode').textContent='Offline preview';
        const initial=new URLSearchParams(location.search).get('basket')==='sample'?[[1,1],[2,1],[4,2]]:JSON.parse(sessionStorage.getItem('girarBasket')||'[]');
        items=initial.map(([n,quantity])=>({product:sample.find(p=>id(p)===n),quantity})).filter(x=>x.product);
    }else{
        try{[products,categories]=await Promise.all([api('/products'),api('/categories')]);}
        catch{$('#notice').innerHTML='Start the API on port 8080 and reload, or <a href="?preview=1">open the offline preview</a>.';return;}
    }
    products.sort((a,b)=>Number(catalogImages.has(b.imageUrl))-Number(catalogImages.has(a.imageUrl))||Number(b.featured)-Number(a.featured));
    for(const category of categories)$('#category').add(new Option(category.name,String(category.categoryId)));
    updateSubcategories();
    update();
    if(token){try{update(await api('/cart'));}catch(e){flash(e.message);}}
    window.addEventListener('hashchange',route);
    route();
}
start().catch(e=>flash(e.message));
