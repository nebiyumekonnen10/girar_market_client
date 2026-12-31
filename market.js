'use strict';
const $ = selector => document.querySelector(selector);
const money = n => '$'+Number(n).toFixed(2);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const dialog = $('dialog');
let products=[], categories=[], selected=0, items=[], total=0;
let token = sessionStorage.getItem('girarToken');
function photo(product) {
    return 'images/products/'+encodeURIComponent(product.imageUrl || 'missing');
}
document.addEventListener('error',event=>{
    const img=event.target;
    if(img.tagName==='IMG' && !img.src.endsWith('seal.png')) img.src='images/seal.png';
},true);
async function api(path,method='GET',body) {
    const headers={};
    if(token) headers.Authorization='Bearer '+token;
    if(body) headers['Content-Type']='application/json';
    let response;
    try{
        response=await fetch(config.baseUrl+path,{method,headers,body:JSON.stringify(body)});
    }catch{
        throw Error(path==='/orders'?'Order status is unknown. Check with the store before trying again.':'Cannot connect to the market. Please try again.');
    }
    if(response.status===401 && path!='/login') {
        signOut();
        throw Error('Please sign in again.');
    }
    if(path==='/register'&&response.status===400) throw Error('Check your entries or try a different username.');
    if(!response.ok) throw Error(path==='/login'?'Check your username and password.':'Request failed ('+response.status+').');
    const text=await response.text();
    return text ? JSON.parse(text) : {};
}
function handle(action) {
    return async event=>{
        event.preventDefault();
        const target=event.currentTarget;
        if(target.getAttribute('aria-busy')==='true')return;
        target.setAttribute('aria-busy','true');
        const control=target.querySelector('button[type=submit],button:not([type])')||target;
        if(control.disabled){target.removeAttribute('aria-busy');return;}
        control.disabled=true;
        $('#error').textContent='';
        try {await action(event);}
        catch(e){
            if(dialog.open){
                $('#error').textContent=e.message;
                $('#error').scrollIntoView({block:'nearest'});
            }else flash(e.message);
        }
        finally {
            target.removeAttribute('aria-busy');
            if(target.id!=='mealForm'&&target.id!=='drinkForm')control.disabled=false;
            else if(target.isConnected&&dialog.open)target.dispatchEvent(new Event('input'));
        }
    };
}
function show(content) {
    dialog.querySelector('article').innerHTML=content;
    $('#error').textContent='';
    const title=dialog.querySelector('h2');
    title.id='dialogTitle';
    title.tabIndex=-1;
    if(!dialog.open)dialog.showModal();
    title.focus({preventScroll:true});
    dialog.scrollTop=0;
    for(const input of dialog.querySelectorAll('input[type=password]')){
        const wrapper=document.createElement('span');
        wrapper.className='passwordField';
        input.replaceWith(wrapper);
        const toggle=document.createElement('button');
        toggle.type='button';
        toggle.textContent='Show';
        toggle.setAttribute('aria-label','Show password');
        toggle.onclick=()=>{
            input.type=input.type==='password'?'text':'password';
            toggle.textContent=input.type==='password'?'Show':'Hide';
            toggle.setAttribute('aria-label',toggle.textContent+' password');
        };
        wrapper.append(input,toggle);
    }
}
$('.close').onclick=()=>{if(!dialog.classList.contains('sending'))dialog.close();};
dialog.addEventListener('cancel',e=>{if(dialog.classList.contains('sending'))e.preventDefault();});
dialog.addEventListener('click',e=>{
    if(e.target!==dialog||dialog.classList.contains('sending'))return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
});
function signOut(){
    token='';
    loadSaved();
    favorites=false;
    sessionStorage.removeItem('girarToken');
    update({}); render(); if(location.hash==="#cart") location.hash="shop";
    dialog.close();
}
function login(created=false){
    show(`<div class="eyebrow">Girar Market</div><h2>Sign in</h2>
        <p>${created?'Account created. Sign in to start shopping.':'Access your cart, saved items and profile.'}</p>
        <form>
          <label>Username<input name="username" required autocomplete="username"></label>
          <label>Password<input type="password" name="password" required autocomplete="current-password"></label>
          <button>Sign in</button>
        </form>
        <button class="plain" id="register">Create an account</button>`);
    $('#register').onclick=register;
    dialog.querySelector('form').onsubmit=handle(async e=>{
        const data=await api('/login','POST',Object.fromEntries(new FormData(e.target)));
        token=data.token;
        sessionStorage.setItem('girarToken',token);
        loadSaved();
        dialog.close();
        update(await api('/cart'));render();
        if(location.hash==='#cart')route();
        flash('Signed in');
    });
}
function register(){
    show(`<div class="eyebrow">Girar Market</div><h2>Create an account</h2>
        <form>
          <label>Username<input name="username" autocomplete="username" required></label>
          <label>Password<input name="password" type="password" autocomplete="new-password" required></label>
          <label>Confirm password<input name="confirmPassword" type="password" autocomplete="new-password" required></label>
          <button>Create account</button>
        </form>
        <button id="returnLogin" class="plain">Back to sign in</button>`);
    $('#returnLogin').onclick=()=>login();
    dialog.querySelector('form').onsubmit=handle(async e=>{
        const fields=Object.fromEntries(new FormData(e.target));
        if(fields.password!==fields.confirmPassword)throw Error('The passwords do not match.');
        await api('/register','POST',{...fields,role:'USER'});
        login(true);
    });
}
$('#account').onclick=handle(async()=>{
    if(!token)return login();
    let data;
    try{data=await api('/profile');}
    catch(e){
        if(!token)throw e;
        show('<h2>Profile unavailable</h2><p>'+escapeHtml(e.message)+'</p><button class="plain" id="logout">Sign out</button>');
        $('#logout').onclick=()=>{if(!busy)signOut();};
        return;
    }
    const fields={firstName:'First name',lastName:'Last name',phone:'Phone',email:'Email',address:'Address',city:'City',state:'State',zip:'ZIP code'};
    show(`<div class="eyebrow">Your account</div><h2>Profile</h2>
        <form class="profile">${Object.entries(fields).map(([k,label])=>
            `<label>${label}<input name="${k}" value="${escapeHtml(data[k])}"></label>`).join('')}
        <button>Save profile</button></form>
        <button class="plain" id="logout">Sign out</button>`);
    $('#logout').onclick=()=>{if(!busy)signOut();};
    dialog.querySelector('form').onsubmit=handle(async e=>{
        await api('/profile','PUT',{...data,...Object.fromEntries(new FormData(e.target))});
        show('<h2>Profile saved</h2><p>Your contact details have been updated.</p>');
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
const pickupIcon=icon('M3 10v11h18V10M2 10l3-7h14l3 7H2M9 21v-7h6v7');
const cutlery=icon('M3 2v6q0 3 3.5 3T10 8V2M6.5 2v20M20 22V2q-6 3-5 12h5');
const cartIcon=icon('M2 4h3l3 11h11l3-8H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0');
$('#dock').innerHTML=`<a href="#" data-home>${icon('M3 10l9-8 9 8v11h-6v-7H9v7H3z')}Home</a>
    <a data-all href="#shop">${bag}Groceries</a>
    <a href="#restaurant">${cutlery}Restaurant</a>
    <button id="mobileBag">${cartIcon}Cart<b id="mobileCount">0</b></button>
    <button id="mobileAccount">${user}<span id="profileLabel">Account</span></button>`;
$('#mobileBag').onclick=()=>$('#basket').click();
$('#mobileAccount').onclick=()=>$('#account').click();
const pack=p=>sample.find(s=>s.imageUrl===p.imageUrl)?.size||p.subCategory||'';
const key=p=>p.imageUrl+'|'+p.name;
// Keep favorites separate for each signed-in account on this browser.
function savedStorageKey(){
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
    if(msg.startsWith('Added')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        for(const counter of document.querySelectorAll('#basket b,#mobileCount'))counter.animate?.([{transform:'scale(1)'},{transform:'scale(1.35)'},{transform:'scale(1)'}],{duration:320});
    }
    timer=setTimeout(()=>$('#toast').textContent='',2600);
}
function update(cart){
    if(cart)items=Object.values(cart.items||{});
    total=cart?.total??items.reduce((s,x)=>s+Number(x.lineTotal??(x.quantity*(x.unitPrice??x.product.price))),0);
    $('#basket').innerHTML=cartIcon+'<span>Cart</span><b>'+countItems()+'</b>';
    $('#basket').ariaLabel='Cart, '+units(countItems());
    $('#account').innerHTML=user;
    $('#account').title=$('#account').ariaLabel=token?'Profile':'Account';
    $('#account').classList.toggle('signed',!!token);
    $('#saved').innerHTML=heart;
    $('#saved').ariaLabel='Saved products, '+saved.size;
    $('#saved').classList.toggle('liked',saved.size>0);
    $('#mobileCount').textContent=countItems();
    $('#profileLabel').textContent=token?'Profile':'Account';
    $('#saved').setAttribute('aria-pressed',String(favorites&&!$('#shop').hidden));

}
function save(p,yes){
    const storageKey=savedStorageKey();
    if(!storageKey)return;
    if(yes)saved.add(key(p));else saved.delete(key(p));
    try{localStorage.setItem(storageKey,JSON.stringify([...saved]));}
    catch{
        if(yes)saved.delete(key(p));else saved.add(key(p));
        throw Error('Allow browser storage to save items.');
    }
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
    $('#filterError').textContent='';$('#filterPanel').close();
    render();
}
document.querySelectorAll('[data-home],#home,[data-all]').forEach(link=>link.onclick=()=>{reset();window.scrollTo(0,0);});
const filters=$('#filterPanel');
$('#filtersOpen').onclick=()=>filters.showModal();
filters.querySelector('.close').onclick=()=>filters.close();
filters.addEventListener('click',event=>{
    if(event.target!==filters)return;
    const r=filters.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)filters.close();
});
$('.skip').onclick=e=>{e.preventDefault();$('#content').focus();};
$('#reset').onclick=reset;
$('#apply').onclick=()=>{if(applyPrices())filters.close();};
filters.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();$('#apply').click();}
});
$('#search').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
$('#saved').onclick=()=>{if(!token)return login();reset();favorites=true;render();location.hash='shop';window.scrollTo(0,0);};
$('#search').oninput=()=>{
    favorites=false;render();
    if(location.hash!=='#shop'){
        try{history.pushState(null,'','#shop');}
        catch{location.hash='shop';return;}
        route();
    }
    else window.scrollTo(0,0);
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
    <button class="details" data-do="details" data-id="${id(p)}"><span class="productImage"><img loading="lazy" alt="" src="${photo(p)}"></span><strong>${name}</strong></button>
    <small>${escapeHtml(pack(p))}</small>
    <div class="buy"><b>${money(p.price)}</b>${line?step(p,line.quantity):`<button class="add" data-do="add" data-id="${id(p)}" aria-label="Add ${name}" ${p.stock===0?'disabled':''}>${p.stock===0?'Sold out':'+ Add'}</button>`}</div></div>`;
}
const showcases=[
    ['Coffee & Tea','coffee'],['Spices','berbere'],['Bakery','injera'],
    ['Fresh Produce','avocado'],['Grains & Pulses','lentils'],['Pantry','honey'],
    ['Snacks','sambusa'],['Dairy','ayib'],['Pantry Staples','oil']
];
function setupHome(){
    const track=$('#discover');
    const rank=c=>showcases.findIndex(([label])=>c.name.toLowerCase().includes(label.toLowerCase())&&
        !(label==='Pantry'&&c.name==='Pantry Staples'));
    const ordered=[...categories].sort((a,b)=>(rank(a)<0?99:rank(a))-(rank(b)<0?99:rank(b)));
    track.innerHTML=ordered.map(c=>{
        const name=showcases[rank(c)]?.[1];
        const choices=products.filter(p=>Number(p.categoryId)===Number(c.categoryId));
        const item=choices.find(p=>p.imageUrl===name+'.webp')||choices[0];
        return `<button data-cat="${Number(c.categoryId)}">${item?'<span><img src="'+photo(item)+'" alt=""></span>':bag}${escapeHtml(c.name)}</button>`;
    }).join('');
    track.onclick=e=>{
        const btn=e.target.closest('button');
        if(!btn)return;
        reset();
        selected=Number(btn.dataset.cat);
        $('#category').value=String(selected);updateSubcategories();
        location.hash='shop';
    };
    const edges=()=>{
        track.previousElementSibling.hidden=track.scrollLeft<2;
        track.nextElementSibling.hidden=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;
    };
    track.onscroll=edges;
    new ResizeObserver(edges).observe(track);
    $('#signatures').innerHTML=Object.entries(signatureNames).map(([code,label])=>
        `<a href="#restaurant" data-recipe="${code}">${restaurantImage(code,label,'')}<span>${label} ${arrow}</span></a>`).join('');
    $('#homeBuilder').onclick=()=>{requestedRecipe='BUILD';};
    $('#signatures').onclick=e=>{
        const link=e.target.closest('a');
        if(link&&!e.ctrlKey&&!e.metaKey)requestedRecipe=link.dataset.recipe;
    };
}
// Rebuilding a shelf should not lose a keyboard shopper's position.
function restoreTileFocus(active,area){
    const productId=Number(active?.dataset.id);
    if(!productId||active.isConnected)return;
    const action=active.dataset.do;
    const next=area.querySelector('[data-id="'+productId+'"][data-do="'+action+'"]:not(:disabled)')
        ||area.querySelector('[data-id="'+productId+'"][data-do="more"]')
        ||area.querySelector('input[data-id="'+productId+'"]');
    next?.focus({preventScroll:true});
}
function render(){
    const active=document.activeElement;
    const position=$('#homePicks')?.scrollLeft||0;
    if(!$('#landing').hidden){
        $('#featured').innerHTML=shelf('Market favorites',products.slice(0,10),'homePicks');
        if($('#homePicks'))$('#homePicks').scrollLeft=position;
        restoreTileFocus(active,$('#featured'));
    }
    if($('#shop').hidden)return;

    const query=$('#search').value.trim().toLowerCase();
    const shown=products.filter(p=>(!favorites||saved.has(key(p)))&&(!selected||Number(p.categoryId)===selected)&&Number(p.price)>=minPrice&&Number(p.price)<=maxPrice&&(!$('#sub').value||p.subCategory===$('#sub').value)&&[p.name,p.description,p.subCategory].join(' ').toLowerCase().includes(query));
    if($('#sort').value==='name')shown.sort((a,b)=>a.name.localeCompare(b.name));
    if($('#sort').value==='high')shown.sort((a,b)=>b.price-a.price);
    if($('#sort').value==='low')shown.sort((a,b)=>a.price-b.price);
    const heading=favorites?'Saved products':query?'Search results':categories.find(c=>Number(c.categoryId)===selected)?.name||'All groceries';
    $('#heading').innerHTML=escapeHtml(heading)+' <small aria-live="polite">'+shown.length+'</small>';
    const nav=$('#categories'),offset=nav.scrollLeft;
    nav.innerHTML=[{categoryId:0,name:'All groceries'},...categories].map(c=>{
        const on=selected===Number(c.categoryId)&&!favorites;
        return `<button data-cat="${Number(c.categoryId)}" aria-pressed="${on}">${escapeHtml(c.name)}</button>`;
    }).join('');
    nav.scrollLeft=offset;
    const filters=[categories.find(c=>selected&&Number(c.categoryId)===selected)?.name,query?'“'+$('#search').value.trim()+'”':'',$('#sub').value,
        minPrice?'From '+money(minPrice):'',maxPrice<Infinity?'Up to '+money(maxPrice):''].filter(Boolean);
    $('#saved').setAttribute('aria-pressed',String(favorites&&!$('#shop').hidden));
    $('#applied').innerHTML=filters.length?filters.map(s=>'<span>'+escapeHtml(s)+'</span>').join('')+' <button data-do="reset">Clear all</button>':'';
    $('#apply').textContent='Show '+units(shown.length);
    $('#grid').innerHTML=shown.map(tile).join('')||'<div class="none">'+(favorites?heart+'<h2>No saved items here</h2>Use the heart on a product to save it.':bag+'<h2>No matches</h2>Try another search or clear your filters.')+' <button data-do="reset">View all groceries</button></div>';
    restoreTileFocus(active,$('#grid'));
    if(active?.dataset.cat)nav.querySelector('[data-cat="'+active.dataset.cat+'"]')?.focus({preventScroll:true});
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
function cartSections(){
    const groceries=items.filter(x=>x.product.productType!=='RESTAURANT');
    const meals=items.filter(x=>x.product.productType==='RESTAURANT');
    function list(title,lines,mark){
        if(!lines.length)return '';
        return `<section class="lines"><div class="store">${mark}<h2>${title}</h2><small>${units(lines.reduce((n,x)=>n+Number(x.quantity),0))}</small></div>
            ${lines.map(lineMarkup).join('')}</section>`;
    }
    return list('Groceries',groceries,bag)+list('From the kitchen',meals,cutlery);
}
function drawCart(){
    const previous=document.activeElement;
    const count=units(countItems()), offsets=[...page.querySelectorAll('.rail')].map(r=>[r.id,r.scrollLeft]);
    page.innerHTML=`<div class="cartHead"><a href="#shop">${back} Continue shopping</a>
        <a href="#restaurant">Restaurant ${arrow}</a></div>
    <div class="title"><h1>Your cart</h1><span>${count}</span>
    ${items.length?'<button data-do="clear">Clear cart</button>':''}</div>
    <div id="cartError" role="alert"></div>
    ${items.length?`<div class="columns"><div class="baskets">${cartSections()}</div>
    <aside><h2>Order summary</h2>
    <div>Subtotal (${count}) <b>${money(total)}</b></div>
    <div>Store pickup <b class="free">Free</b></div>
    <div class="estimate">Order total <strong>${money(total)}</strong></div>
    <button data-do="checkout">Review order ${arrow}</button>
    <p>${pickupIcon} Collect your order at Girar Market</p></aside></div>
    <div class="mobileCheckout"><span><small>${count} · Pickup</small><b>${money(total)}</b></span>
        <button class="primary" data-do="checkout">Review order ${arrow}</button></div>`:
    `<div class="empty">${bag}<h2>Your cart is empty</h2>
        <p>Choose groceries and a meal for one store pickup.</p>
        <div><a href="#shop">Shop groceries ${arrow}</a><a href="#restaurant">View menu ${cutlery}</a></div></div>`}
    ${shelf('Saved for later',products.filter(p=>saved.has(key(p))&&!inCart(p)),'later')}
    ${shelf(items.length?'Pairs well with your cart':'Market favorites',suggestions(),'picks')}`;
    restoreTileFocus(previous,page);
    if(previous?.dataset.item){
        const sameLine='[data-item="'+Number(previous.dataset.item)+'"]';
        (page.querySelector(sameLine+'[data-restaurant-cart="'+previous.dataset.restaurantCart+'"]:not(:disabled)')
            ||page.querySelector(sameLine+'[data-restaurant-cart="more"]'))?.focus({preventScroll:true});
    }
    for(const [k,offset] of offsets)if($('#'+k))$('#'+k).scrollLeft=offset;
}
function showShop(){
    page.hidden=true;
    document.body.classList.remove('inCart');
    document.title=location.hash==='#shop'?'Groceries | Girar Market':'Girar Market | Ethiopian groceries & restaurant';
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
    const count=units(countItems()),orderTotal=money(total);
    const lines=items.map(x=>`
        <div class="checkoutReviewLine">
            <img src="${checkoutPhoto(x)}" alt="">
            <div class="checkoutReviewInfo">
                <strong>${escapeHtml(x.product.name)}</strong>
                ${x.customization?`<small>${describeSelection(x.customization)}</small>`:''}
                <small>${Number(x.quantity)} × ${money(x.unitPrice??x.product.price)}</small>
            </div>
            <b>${cost(x)}</b>
        </div>`).join('');
    show(`<div id="review">
        <div class="eyebrow">Checkout</div><h2>Review order</h2>
        <div class="pickup">${pickupIcon}<div><strong>Store pickup at Girar Market</strong>
        <div id="customer">Loading your contact details…</div></div></div>
        <h3>Your order · ${count}</h3>${lines}
        <div class="reviewEnd">
          <div class="pickupFee">Store pickup <b>Free</b></div>
          <div class="estimate">Order total <strong>${orderTotal}</strong></div>
          <button id="place">Place order ${arrow}</button>
        </div></div>`);
    const contact=$('#customer');
    api('/profile').then(data=>{
        contact.textContent=[[data.firstName,data.lastName].filter(Boolean).join(' '),data.phone,data.email].filter(Boolean).join(' · ')||'No contact details on file.';
    }).catch(()=>{contact.textContent='Contact details unavailable.';});
    const place=$('#place');
    place.onclick=handle(async()=>{
        if(busy||!items.length||!place.isConnected)return;
        busy=true;
        const caption=place.innerHTML;
        place.textContent='Placing order…';
        dialog.classList.add('sending');
        let result;
        try{result=await api('/orders','POST',{});}
        finally{
            busy=false;
            dialog.classList.remove('sending');
            place.innerHTML=caption;
        }
        update({});
        drawCart();
        render();
        show(`<div class="receipt">${icon('M4 13l5 5L20 6')}<h2>Order placed</h2>
        <p>${escapeHtml(result.orderId?'Order #'+result.orderId:'Thank you for shopping at Girar Market.')}</p>
        <div class="pickup"><strong>Store pickup at Girar Market</strong><br>${count} · ${orderTotal}</div>
        <p>Your order will be prepared for store pickup.</p>
        <button id="done" class="primary">Continue shopping ${arrow}</button></div>`);
        $('#done').onclick=()=>{dialog.close();reset();location.hash='shop';};
    });
}
async function change(action,p,qty){
    if(busy)return;
    busy=true;
    try{
        if(action==='reset'){reset();return;}
        if(action==='details'){
            show('<img class="detailImg" src="'+photo(p)+'" alt=""><h2>'+escapeHtml(p.name)+'</h2><p>'+escapeHtml(pack(p))+' · '+money(p.price)+'</p><p>'+escapeHtml(p.description)+'</p><button class="add" data-do="add" data-id="'+id(p)+'" '+(p.stock===0?'disabled':'')+'>'+(p.stock===0?'Sold out':'+ Add to cart')+'</button>');
            return;
        }
        if(action==='save'){
            if(!token)return login();
            save(p,!saved.has(key(p)));
            flash(saved.has(key(p))?'Saved '+p.name:'Removed from saved products');
        }else{
            if(dialog.open)dialog.close();
            if(!token)return login();
            if(action==='checkout')return await review();
            if(action==='clear'){
                if(!confirm('Remove all items from your cart?'))return;
                update(await api('/cart','DELETE'));
            }else{
                const path='/cart/products/'+id(p), line=inCart(p);
                if(action==='add'){
                    update(await api(path,'POST',{}));
                    flash('Added '+p.name);
                }else if(action==='later'||action==='remove'){
                    update(await api(path,'DELETE'));
                    if(action==='later')save(p,true);
                    flash(action==='later'?'Saved for later':'Removed '+p.name);
                }else{
                    const quantity=qty??Number(line.quantity)+(action==='more'?1:-1);
                    if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Enter a whole number of at least 1.');
                    update(await api(path,'PUT',{quantity}));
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
        rail.scrollBy({left:(action==='prev'?-1:1)*rail.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        return;
    }
    const product=products.find(p=>id(p)===Number(btn.dataset.id))||items.find(x=>id(x.product)===Number(btn.dataset.id))?.product;
    btn.setAttribute('aria-busy','true');
    change(action,product).finally(()=>btn.removeAttribute('aria-busy'));
});
document.addEventListener('change',e=>{
    if(!e.target.matches('.step input'))return;
    const line=items.find(x=>id(x.product)===Number(e.target.dataset.id));
    const n=Number(e.target.value);e.target.value=line.quantity;
    if(n!==line.quantity)change('set',line.product,n);
});
$('#basket').onclick=handle(async()=>{
    if(busy)return;
    if(!token)return login();
    update(await api('/cart'));
    if(location.hash==='#cart')showCart();else location.hash='cart';
});
page.addEventListener('click',e=>{if(e.target.closest('a[href="#shop"]'))reset();});
function route(){
    if(dialog.open)dialog.close();
    const hash=location.hash;
    const cart=hash==='#cart'&&!!token;
    const view=cart?'cart':hash==='#restaurant'?'restaurant':hash==='#shop'?'shop':'home';
    $('#landing').hidden=view!=='home';
    $('#shop').hidden=view!=='shop';
    if(view!=='shop')$('#filterPanel').close();
    $('#saved').setAttribute('aria-pressed',String(favorites&&view==='shop'));
    $('#dock').dataset.view=view;
    $('#mobileBag').setAttribute('aria-current',cart?'page':'false');
    document.body.dataset.view=view;
    for(const a of document.querySelectorAll('.bar nav a,#dock a')){
        if(a.hash===(view==='home'?'':'#'+view))a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
    }
    if(location.hash==='#restaurant'){
        showShop();
        showRestaurant();
        return;
    }
    document.body.classList.remove('inRestaurant');
    $('#restaurantPage').hidden=true;
    if(location.hash==='#cart'&&!!token)showCart();
    else {
        showShop();
        render();
        window.scrollTo(0,0);
    }
}
async function start(){
    try{[products,categories]=await Promise.all([api('/products'),api('/categories')]);}
    catch{
        $('#notice').innerHTML='The market is unavailable. <a href="">Try again</a>.';
        $('#landing').hidden=true;
        $('header').inert=$('footer').inert=$('#dock').inert=true;
        return;
    }
    products.sort((a,b)=>Number(catalogImages.has(b.imageUrl))-Number(catalogImages.has(a.imageUrl))||Number(b.featured)-Number(a.featured));
    for(const category of categories)$('#category').add(new Option(category.name,String(category.categoryId)));
    updateSubcategories();
    update();
    if(token){try{update(await api('/cart'));}catch(e){flash(e.message);}}
    $('#notice').textContent='';
    setupHome();
    window.addEventListener('hashchange',route);
    route();
}
start().catch(e=>{ $('#notice').textContent=e.message; });
