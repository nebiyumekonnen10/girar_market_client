'use strict';

let restaurantMenu = null, requestedRecipe = '';

const signatureNames={SIGNATURE_TIBS:'Signature Tibs',SIGNATURE_VEGETARIAN:'Signature Vegetarian',SIGNATURE_MEAT_COMBO:'Signature Meat Combo',GIRAR_SPECIAL:'Girar Special'};
const restaurantPage = document.querySelector('#restaurantPage');

const optionsFor = (list, selected) => list.map(item =>
    `<option value="${escapeHtml(item.code)}"
        ${item.code===selected?'selected':''}>
        ${escapeHtml(item.name)}
    </option>`).join('');

async function showRestaurant(){
    document.body.classList.add('inRestaurant');
    document.title='Restaurant | Girar Market';
    restaurantPage.hidden=false;
    restaurantPage.innerHTML='<p role="status">Loading restaurant menu…</p>';
    window.scrollTo(0,0);

    const recipe=requestedRecipe;
    requestedRecipe='';
    try{
        restaurantMenu=await api('/restaurant/menu');
        if(location.hash==='#restaurant'){
            renderRestaurant();
            const selectedMeal=restaurantMenu.signaturePlatters.find(item=>item.code===recipe);
            if(selectedMeal)editPlatter(selectedMeal);
            if(recipe==='BUILD')editPlatter();
        }
    }catch(e){
        restaurantPage.innerHTML='<p role="alert">'+escapeHtml(e.message)+' <button id="retryMenu">Try again</button></p>';
        $('#retryMenu').onclick=()=>showRestaurant();
    }
}

// The same full plate follows the customer through ordering and checkout.
const platePhotos={
    TIBS:'images/girar/plate-tibs.webp',
    VEGETARIAN:'images/girar/plate-vegetarian.webp',
    MEAT_COMBO:'images/girar/plate-meat.webp',
    GIRAR_COMBO:'images/girar/plate-girar.webp'
};
function restaurantPhoto(code){
    const names={
        COCA_COLA:'coca_cola',
        SPRITE:'sprite',
        FANTA:'fanta',
        EXTRA_INJERA:'extra_injera',
        SAMBUSA:'sambusa',
        HOUSE_SALAD:'house_salad',
        SHIRO:'shiro'
    };

    const normalized=String(code||'')
        .toUpperCase()
        .replace(/^(PLATTER_|DRINK_|SIDE_)/,'');

    const platter=normalized==='GIRAR_SPECIAL'?'GIRAR_COMBO':normalized.replace(/^SIGNATURE_/,'');
    if(Object.hasOwn(platePhotos,platter))return platePhotos[platter];
    return Object.hasOwn(names,normalized)
        ?'restaurant_images/'+names[normalized]+'.webp'
        :'images/seal.png';
}

function restaurantImage(code,name,cssClass){
    return `<img class="${cssClass}"
        src="${restaurantPhoto(code)}"
        alt="${escapeHtml(name)}"
        loading="lazy">`;
}

function checkoutPhoto(line){
    return line.product.productType==='RESTAURANT'
        ?restaurantPhoto(line.product.menuCode)
        :photo(line.product);
}
function describeSelection(text){
    const parts=String(text||'').split('|').map(t=>t.trim()).filter(Boolean);
    if(!parts.length)return '';
    return '<span class="preparation">'+escapeHtml(parts.slice(0,2).join(' · '))+'</span>'+
        (parts.length>2?'<span class="components">'+escapeHtml(parts.slice(2).join(', '))+'</span>':'');
}
let sectionObserver;
function renderRestaurant(){
    const menu=restaurantMenu;
    const group=(title,kind,list,action,price)=>`<section id="${kind}Menu" class="menuGroup">
        <h2 tabindex="-1">${title}</h2>
        <div class="restaurantGrid">
        ${list.map((item,i)=>`
            <article class="restaurantTile">
                <div class="dishPhoto">${restaurantImage(item.code,item.name,'restaurantTileImage')}</div>
                <div class="dishBody">
                    <h3>${escapeHtml(item.name)}</h3>
                    ${item.description?'<p>'+describeSelection(item.description)+'</p>':''}
                    <strong>${price(item)}</strong>
                    <button data-restaurant="${kind}" data-index="${i}"
                      aria-label="${action}, ${escapeHtml(item.name)}, ${price(item)}">${action} ${arrow}</button>
                </div>
            </article>`).join('')}
        </div></section>`;
    restaurantPage.innerHTML=`
        <section class="restaurantHero">
            <div class="eyebrow">Girar Bar &amp; Restaurant</div>
            <h1>From our kitchen</h1>
            <p>Choose a signature dish or build a platter for pickup.</p>
            <button class="primary" data-restaurant="build">Build your own platter ${arrow}</button>
        </section>
        <nav class="menuLinks" aria-label="Restaurant sections">
          <button data-jump="signature" aria-current="true">Signatures</button><button data-jump="platter">Build your own</button>
          <button data-jump="drink">Drinks</button><button data-jump="side">Sides</button>
        </nav>
        ${group('Signature platters','signature',menu.signaturePlatters,'Customize &amp; order',x=>money(x.price))}
        ${group('Build your own platter','platter',menu.platterTypes,'Build platter',()=>'From '+money(menu.sizes[0].basePrice))}
        ${group('Drinks','drink',menu.drinks,'Choose size',()=>'From '+money(menu.sizes[0].drinkPrice))}
        ${group('Sides','side',menu.sides,'Add to cart',x=>money(x.price))}`;
    const links=[...restaurantPage.querySelectorAll('[data-jump]')];
    function mark(button){
        for(const el of links)el.setAttribute('aria-current',String(el===button));
    }
    sectionObserver?.disconnect();
    if('IntersectionObserver' in window){
        sectionObserver=new IntersectionObserver(entries=>{
            const active=entries.find(entry=>entry.isIntersecting);
            if(active)mark(links.find(b=>active.target.id===b.dataset.jump+'Menu'));
        },{rootMargin:'-20% 0px -55% 0px'});
    }
    for(const button of links){
        const group=$('#'+button.dataset.jump+'Menu');
        sectionObserver?.observe(group);
        button.onclick=()=>{
            mark(button);
            group.querySelector('h2').focus({preventScroll:true});
            group.scrollIntoView({block:'start'});
        };
    }
}

async function addRestaurant(path,body){
    if(!token){
        login();
        return;
    }

    if(busy) throw Error('Please wait for the current cart update.');

    busy=true;

    try{
        update(await api('/cart/restaurant/'+path,'POST',body));
        render();

        if(!page.hidden) drawCart();

        dialog.close();
        flash('Added to your cart');
    }finally{
        busy=false;
    }
}

function choiceGroup(name,title,list,current){
    return `<fieldset class="choiceGroup"><legend>${title}</legend><div class="choiceOptions">
        ${list.map(item=>`<label>
            <input type="radio" name="${name}" value="${escapeHtml(item.code)}" ${item.code===current?'checked':''} required>
            <span>${escapeHtml(item.name)}</span></label>`).join('')}</div></fieldset>`;
}
function orderControls(output,button){
    return `<div class="orderBar">
        <div class="qtyAdjust">
            <button type="button" aria-label="Decrease quantity" data-shift="-1" disabled>−</button>
            <input aria-label="Quantity" name="quantity" min="1" max="99" type="number" inputmode="numeric" value="1" required>
            <button type="button" aria-label="Increase quantity" data-shift="1">+</button>
        </div>
        <div id="${output}" class="restaurantQuote" role="status">Updating…</div>
        <button type="submit" id="${button}" disabled>Add to cart ${bag}</button>
    </div>`;
}
function quantityControls(form){
    const input=form.elements.quantity;
    const buttons=form.querySelectorAll('[data-shift]');
    for(const button of buttons)button.onclick=()=>{
        input.value=Math.max(1,Math.min(99,(Number(input.value)||0)+Number(button.dataset.shift)));
        input.dispatchEvent(new Event('input',{bubbles:true}));
    };
    return ()=>{
        const n=Number(input.value);
        buttons[0].disabled=n<=1;
        buttons[1].disabled=n>=99;
        return Number.isInteger(n)&&n>0&&n<=99?n:null;
    };
}
function editPlatter(initial={}){
    const menu=restaurantMenu;
    const chosen=new Map((initial.ingredients||[]).map(i=>[i.ingredient,i.extra]));
    const start=menu.platterTypes.find(t=>t.code===initial.type)||menu.platterTypes[0];
    const names={MEAT:'Meats',PREMIUM:'Premium toppings',REGULAR:'Vegetables & lentils',CONDIMENT:'Condiments',INCLUDED_SIDE:'Bread'};
    const groups=[...new Set(menu.ingredients.map(i=>i.category))];
    const options=groups.map(category=>`<section class="toppingGroup">
        <h3>${escapeHtml(names[category]||category)}</h3>
        ${menu.ingredients.filter(i=>i.category===category).map(i=>{
            const code=escapeHtml(i.code),label=escapeHtml(i.name);
            return `<div class="ingredientRow" data-fasting="${i.fastingFriendly}">
                <label><input type="checkbox" data-ingredient="${code}" ${chosen.has(i.code)?'checked':''}>
                <span>${label}</span><small class="ingredientPrice"></small></label>
                ${i.extraAllowed?`<label class="extra"><input type="checkbox" aria-label="Extra ${label}" data-extra="${code}"
                 ${chosen.get(i.code)?'checked':''}><span>Extra</span><small></small></label>`:''}
            </div>`;
        }).join('')}
        </section>`).join('');
    show(`<form id="mealForm">
        <div class="mealSummary">
            <div class="plateStage">
                ${restaurantImage(initial.code||start.code,initial.name||start.name,'restaurantEditorImage')}
            </div>
            <div class="mealCaption">
                <h2>${escapeHtml(initial.name||start.name)}</h2>
                <p id="mealSpecs"></p>
                <div class="selectionTitle">Your ingredients <span id="ingredientCount"></span></div>
                <div id="selectedList"></div>
            </div>
        </div>
        <div class="mealOptions" tabindex="0" aria-label="Customize your platter" role="region">
            <label class="platterType">Platter type<select name="type">${optionsFor(menu.platterTypes,start.code)}</select></label>
            ${choiceGroup('size','Size',menu.sizes,initial.size||'MEDIUM')}
            ${choiceGroup('preparation','Preparation',menu.preparations,initial.preparation||'REGULAR')}
            <p id="fastingNote" hidden>Vegetarian platter · Only fasting-friendly ingredients are available. Meat and dairy selections have been removed.</p>
            ${options}
        </div>
        ${orderControls('mealQuote','addMeal')}
    </form>`);
    const form=$('#mealForm'),fields=form.elements;
    const getQty=quantityControls(form);
    let revision=0;
    function meal(){
        // Keep API order stable even when the UI groups ingredients.
        const selected=new Map();
        for(const row of form.querySelectorAll('.ingredientRow')){
            const input=row.querySelector('[data-ingredient]');
            if(input.checked)selected.set(input.dataset.ingredient,!!row.querySelector('[data-extra]')?.checked);
        }
        return {type:fields.type.value,size:fields.size.value,preparation:fields.preparation.value,
            ingredients:menu.ingredients.filter(i=>selected.has(i.code)).map(i=>({ingredient:i.code,extra:selected.get(i.code)}))};
    }
    function sync(){
        const vegetarian=fields.type.value==='VEGETARIAN';
        const size=menu.sizes.find(s=>s.code===fields.size.value);
        $('#fastingNote').hidden=!vegetarian;
        for(const row of form.querySelectorAll('.ingredientRow')){
            const blocked=vegetarian&&row.dataset.fasting!=='true';
            const check=row.querySelector('[data-ingredient]'),extra=row.querySelector('[data-extra]');
            const category=menu.ingredients.find(i=>i.code===check.dataset.ingredient).category;
            const costs=category==='MEAT'?[size.meatPrice,size.extraMeatPrice]:
                category==='PREMIUM'?[size.premiumPrice,size.extraPremiumPrice]:[];
            row.hidden=blocked;
            check.disabled=blocked;
            if(blocked)check.checked=false;
            row.querySelector('.ingredientPrice').textContent=costs[0]!=null?'+'+money(costs[0]):'Included';
            if(extra){
                extra.disabled=blocked||!check.checked;
                if(extra.disabled)extra.checked=false;
                row.querySelector('.extra small').textContent=costs[1]!=null?'+'+money(costs[1]):'';
            }
        }
        for(const section of form.querySelectorAll('.toppingGroup'))section.hidden=!section.querySelector('.ingredientRow:not([hidden])');
        const current=meal();
        $('#mealSpecs').textContent=size.name+' · '+menu.preparations.find(i=>i.code===current.preparation).name+' · '+money(size.basePrice)+' base';
        $('#ingredientCount').textContent=String(current.ingredients.length);
        $('#selectedList').innerHTML=current.ingredients.map(i=>`<span>${i.extra?'Extra ':''}${escapeHtml(menu.ingredients.find(x=>x.code===i.ingredient).name)}</span>`).join('')||'<small>Pick ingredients below.<em> Choose Extra for a larger portion.</em></small>';
        return current;
    }
    async function quote(){
        const turn=++revision,button=$('#addMeal'),output=$('#mealQuote');
        button.disabled=true;
        output.textContent='Updating…';
        const current=sync(),quantity=getQty();
        try{
            if(!quantity)throw Error('Enter 1 to 99.');
            const result=await api('/restaurant/quote','POST',current);
            if(turn!==revision||!form.isConnected)return;
            output.innerHTML='<small>Platter total</small>'+money(result.price*quantity);
            button.disabled=form.getAttribute('aria-busy')==='true';
        }catch(e){
            if(turn===revision&&form.isConnected)output.textContent=e.message;
        }
    }
    form.oninput=e=>{
        if(e.target!==form)$('#error').textContent='';
        if(e.target===fields.type){
            const type=menu.platterTypes.find(t=>t.code===fields.type.value);
            const img=form.querySelector('img');
            img.src=restaurantPhoto(type.code);
            img.alt=type.name;
            $('#dialogTitle').textContent=type.name;
        }
        quote();
    };
    form.onsubmit=handle(async()=>addRestaurant('meals',{meal:meal(),quantity:Number(fields.quantity.value)}));
    quote();
}
function editDrink(drink){
    show(`${restaurantImage(drink.code,drink.name,'restaurantEditorImage')}
        <h2>${escapeHtml(drink.name)}</h2>
        <form id="drinkForm">${choiceGroup('size','Size',restaurantMenu.sizes,'MEDIUM')}
        ${orderControls('drinkQuote','addDrink')}</form>`);
    const form=$('#drinkForm'),getQty=quantityControls(form);
    form.oninput=()=>{
        const size=restaurantMenu.sizes.find(s=>s.code===form.elements.size.value),n=getQty();
        $('#drinkQuote').textContent=n?money(size.drinkPrice*n):'Enter 1 to 99.';
        $('#addDrink').disabled=!n||form.getAttribute('aria-busy')==='true';
    };
    form.onsubmit=handle(async()=>addRestaurant('drinks',{flavor:drink.code,size:form.elements.size.value,quantity:Number(form.elements.quantity.value)}));
    form.oninput();
}

function restaurantCartLine(line){
    const itemId=Number(line.cartItemId);
    const quantity=Number(line.quantity);

    return `
        <section class="line restaurantCartLine">
            ${restaurantImage(line.product.menuCode,line.product.name,'restaurantCartImage')}
            <div class="info">
                <h3>${escapeHtml(line.product.name)}</h3>
                <p class="restaurantCustomization">${describeSelection(line.customization)}</p>
                <small>${money(line.unitPrice)} each</small>
                <div class="actions">
                    <button data-restaurant-cart="remove" aria-label="Remove ${escapeHtml(line.product.name)}"
                        data-item="${itemId}">${bin} Remove</button>
                </div>
            </div>
            <div class="step">
                <button data-restaurant-cart="less" aria-label="Decrease ${escapeHtml(line.product.name)}"
                    data-item="${itemId}"
                    ${quantity<=1?'disabled':''}>−</button>
                <span>${quantity}</span>
                <button data-restaurant-cart="more" aria-label="Increase ${escapeHtml(line.product.name)}"
                    data-item="${itemId}"
                    ${quantity>=99?'disabled':''}>+</button>
            </div>
            <strong>${cost(line)}</strong>
        </section>`;
}

document.addEventListener('click',async event=>{
    const button=event.target.closest(
        '[data-restaurant],[data-restaurant-cart]'
    );

    if(!button||button.disabled)return;

    button.setAttribute('aria-busy','true');
    button.disabled=true;

    try{
        if(button.dataset.restaurantCart){
            if(busy)return;

            const line=items.find(
                x=>Number(x.cartItemId)===Number(button.dataset.item)
            );

            if(!line)throw Error('Cart item not found.');

            const action=button.dataset.restaurantCart;
            const path='/cart/restaurant/'+line.cartItemId;

            busy=true;

            try{
                const cart=action==='remove'
                    ?await api(path,'DELETE')
                    :await api(path,'PUT',{
                        quantity:Number(line.quantity)+(action==='more'?1:-1)
                    });

                update(cart);
                drawCart();
                render();
            }finally{
                busy=false;
            }

            return;
        }

        const action=button.dataset.restaurant;
        const index=Number(button.dataset.index);
        const menu=restaurantMenu;

        if(action==='signature')editPlatter(menu.signaturePlatters[index]);
        if(action==='build')editPlatter();
        if(action==='platter')editPlatter({
            type:menu.platterTypes[index].code
        });
        if(action==='drink')editDrink(menu.drinks[index]);
        if(action==='side')await addRestaurant('sides',{
            side:menu.sides[index].code,
            quantity:1
        });
    }catch(e){
        flash(e.message);
    }finally{
        if(button.isConnected){button.disabled=false;button.removeAttribute('aria-busy');}
    }
});
