'use strict';

let restaurantMenu = null;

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
    restaurantPage.innerHTML='<p>Loading restaurant menu...</p>';
    window.scrollTo(0,0);

    if(preview){
        restaurantPage.innerHTML='<h2>Girar Restaurant</h2><p>Connect to the API to order freshly prepared meals.</p>';
        return;
    }

    try{
        restaurantMenu=await api('/restaurant/menu');
        if(location.hash==='#restaurant') renderRestaurant();
    }catch(e){
        restaurantPage.innerHTML='<p role="alert">'+escapeHtml(e.message)+'</p>';
    }
}

function restaurantPhoto(code){
    const names={
        SIGNATURE_TIBS:'signature_tibs',
        SIGNATURE_VEGETARIAN:'signature_vegetarian',
        SIGNATURE_MEAT_COMBO:'signature_meat_combo',
        GIRAR_SPECIAL:'girar_special',
        TIBS:'tibs',
        VEGETARIAN:'vegetarian',
        MEAT_COMBO:'meat_combo',
        GIRAR_COMBO:'girar_combo',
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

    return names[normalized]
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
function renderRestaurant(){
    const menu=restaurantMenu;

    restaurantPage.innerHTML=`
        <section class="restaurantHero">
            <small>GIRAR BAR & RESTAURANT</small>
            <h1>Freshly prepared.<br>Traditionally Ethiopian.</h1>
            <p>Order your favorite meals for store pickup.</p>
            <button data-restaurant="build">Build your own platter</button>
        </section>

        <h2>Signature platters</h2>
        <div class="restaurantGrid">
            ${menu.signaturePlatters.map((meal,i)=>`
                <article class="restaurantTile">
                    ${restaurantImage(meal.code,meal.name,'restaurantTileImage')}
                    <small>Girar signature</small>
                    <h3>${escapeHtml(meal.name)}</h3>
                    <p>${escapeHtml(meal.description)}</p>
                    <strong>${money(meal.price)}</strong>
                    <button data-restaurant="signature" data-index="${i}">
                        Customize platter
                    </button>
                </article>`).join('')}
        </div>

        <h2>Build your own platter</h2>
        <div class="restaurantGrid">
            ${menu.platterTypes.map((type,i)=>`
                <article class="restaurantTile">
                    ${restaurantImage(type.code,type.name,'restaurantTileImage')}
                    <h3>${escapeHtml(type.name)}</h3>
                    <p>Choose your size, ingredients and preparation.</p>
                    <strong>From ${money(menu.sizes[0].basePrice)}</strong>
                    <button data-restaurant="platter" data-index="${i}">
                        Build platter
                    </button>
                </article>`).join('')}
        </div>

        <h2>Drinks</h2>
        <div class="restaurantGrid">
            ${menu.drinks.map((drink,i)=>`
                <article class="restaurantTile">
                    ${restaurantImage(drink.code,drink.name,'restaurantTileImage')}
                    <h3>${escapeHtml(drink.name)}</h3>
                    <strong>From ${money(menu.sizes[0].drinkPrice)}</strong>
                    <button data-restaurant="drink" data-index="${i}">
                        Choose size
                    </button>
                </article>`).join('')}
        </div>

        <h2>Sides</h2>
        <div class="restaurantGrid">
            ${menu.sides.map((side,i)=>`
                <article class="restaurantTile">
                    ${restaurantImage(side.code,side.name,'restaurantTileImage')}
                    <h3>${escapeHtml(side.name)}</h3>
                    <strong>${money(side.price)}</strong>
                    <button data-restaurant="side" data-index="${i}">
                        Add to cart
                    </button>
                </article>`).join('')}
        </div>`;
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

function editPlatter(initial={}){
    const menu=restaurantMenu;
    const chosen=new Map(
        (initial.ingredients||[]).map(i=>[i.ingredient,i.extra])
    );

    show(`
        ${restaurantImage(initial.code||initial.type||menu.platterTypes[0].code,initial.name||'Custom platter','restaurantEditorImage')}
        <h2>${escapeHtml(initial.name||'Build your platter')}</h2>
        <form id="mealForm" class="restaurantForm">
            <label>Platter
                <select name="type">
                    ${optionsFor(menu.platterTypes,initial.type)}
                </select>
            </label>
            <label>Size
                <select name="size">
                    ${optionsFor(menu.sizes,initial.size||'MEDIUM')}
                </select>
            </label>
            <label>Preparation
                <select name="preparation">
                    ${optionsFor(menu.preparations,initial.preparation||'REGULAR')}
                </select>
            </label>

            <h3>Choose ingredients</h3>
            <div class="ingredientList">
                ${menu.ingredients.map(i=>`
                    <div class="ingredientRow"
                         data-fasting="${i.fastingFriendly}">
                        <label>
                            <input type="checkbox"
                                data-ingredient="${escapeHtml(i.code)}"
                                ${chosen.has(i.code)?'checked':''}>
                            ${escapeHtml(i.name)}
                            <small>${escapeHtml(i.category)}</small>
                        </label>
                        ${i.extraAllowed?`
                            <label class="extra">
                                <input type="checkbox"
                                    data-extra="${escapeHtml(i.code)}"
                                    ${chosen.get(i.code)?'checked':''}>
                                Extra
                            </label>`:''}
                    </div>`).join('')}
            </div>

            <label>Quantity
                <input name="quantity" type="number"
                    min="1" max="99" value="1" required>
            </label>

            <div class="restaurantQuote" id="mealQuote"
                role="status">Calculating price...</div>

            <button id="addMeal" disabled>Add to cart</button>
        </form>`);

    const form=$('#mealForm');
    let revision=0;

    function meal(){
        return {
            type:form.elements.type.value,
            size:form.elements.size.value,
            preparation:form.elements.preparation.value,
            ingredients:[...form.querySelectorAll('[data-ingredient]:checked')]
                .map(input=>({
                    ingredient:input.dataset.ingredient,
                    extra:!!form.querySelector(
                        '[data-extra="'+input.dataset.ingredient+'"]'
                    )?.checked
                }))
        };
    }

    function syncIngredients(){
        const vegetarian=form.elements.type.value==='VEGETARIAN';

        for(const row of form.querySelectorAll('.ingredientRow')){
            const blocked=vegetarian&&row.dataset.fasting!=='true';
            const ingredient=row.querySelector('[data-ingredient]');
            const extra=row.querySelector('[data-extra]');

            ingredient.disabled=blocked;
            if(blocked) ingredient.checked=false;

            if(extra){
                extra.disabled=blocked||!ingredient.checked;
                if(extra.disabled) extra.checked=false;
            }

            row.hidden=blocked;
        }
    }

    async function quote(){
        const current=++revision;
        const button=form.querySelector('#addMeal');
        const output=form.querySelector('#mealQuote');

        button.disabled=true;
        syncIngredients();

        try{
            const quantity=Number(form.elements.quantity.value);

            if(!Number.isInteger(quantity)||quantity<1||quantity>99){
                throw Error('Enter a quantity between 1 and 99.');
            }

            const result=await api('/restaurant/quote','POST',meal());

            if(current!==revision||!form.isConnected)return;

            output.textContent=money(result.price*quantity)+' total';
            button.disabled=false;
        }catch(e){
            if(current===revision&&form.isConnected){
                output.textContent=e.message;
            }
        }
    }

    form.oninput=event=>{
        if(event.target===form.elements.type){
            const image=dialog.querySelector('.restaurantEditorImage');
            const type=menu.platterTypes.find(
                item=>item.code===form.elements.type.value
            );

            if(image&&type){
                image.src=restaurantPhoto(type.code);
                image.alt=type.name;
            }
        }
        quote();
    };

    form.onsubmit=handle(async()=>{
        if(form.querySelector('#addMeal').disabled)return;
        await addRestaurant('meals',{
            meal:meal(),
            quantity:Number(form.elements.quantity.value)
        });
    });

    quote();
}

function editDrink(drink){
    show(`
        ${restaurantImage(drink.code,drink.name,'restaurantEditorImage')}
        <h2>${escapeHtml(drink.name)}</h2>
        <form id="drinkForm" class="restaurantForm">
            <label>Size
                <select name="size">
                    ${optionsFor(restaurantMenu.sizes,'MEDIUM')}
                </select>
            </label>
            <label>Quantity
                <input name="quantity" type="number"
                    min="1" max="99" value="1" required>
            </label>
            <div id="drinkQuote" class="restaurantQuote"></div>
            <button>Add to cart</button>
        </form>`);

    const form=$('#drinkForm');

    function quote(){
        const size=restaurantMenu.sizes.find(
            s=>s.code===form.elements.size.value
        );

        $('#drinkQuote').textContent=
            money(size.drinkPrice*Number(form.elements.quantity.value));
    }

    form.oninput=quote;

    form.onsubmit=handle(async()=>{
        await addRestaurant('drinks',{
            flavor:drink.code,
            size:form.elements.size.value,
            quantity:Number(form.elements.quantity.value)
        });
    });

    quote();
}

function restaurantCartLine(line){
    const itemId=Number(line.cartItemId);
    const quantity=Number(line.quantity);

    return `
        <section class="line restaurantCartLine">
            ${restaurantImage(line.product.menuCode,line.product.name,'restaurantCartImage')}
            <div class="info">
                <h3>${escapeHtml(line.product.name)}</h3>
                <p class="restaurantCustomization">${escapeHtml(line.customization)}</p>
                <small>${money(line.unitPrice)} each</small>
                <div class="actions">
                    <button data-restaurant-cart="remove"
                        data-item="${itemId}">Remove</button>
                </div>
            </div>
            <div class="step">
                <button data-restaurant-cart="less"
                    data-item="${itemId}"
                    ${quantity<=1?'disabled':''}>−</button>
                <span>${quantity}</span>
                <button data-restaurant-cart="more"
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
        if(button.isConnected)button.disabled=false;
    }
});