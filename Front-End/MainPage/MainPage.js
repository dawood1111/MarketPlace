const API = "http://localhost:5296";

// The ids match the category ids in the database.
const categories = [
    { id: 1, name: "Fruit & Veg", color: "#E3F4DC", img: "./img/menu/watermelon.webp" },
    { id: 2, name: "Poultry, Meat & Seafood", color: "#FFE1DC", img: "./img/menu/che.webp" },
    { id: 3, name: "Bakery", color: "#FFEBCB", img: "./img/menu/bread.webp" },
    { id: 4, name: "Dairy & Eggs", color: "#DDEEFB", img: "./img/menu/you.webp" },
    { id: 5, name: "Deli", color: "#FFE3D1", img: "./img/deli/سنيورة روست حبش اقتصادي 500 غم.png" },
    { id: 6, name: "Snacks & Chocolate", color: "#FFE9A8", img: "./img/menu/chips.webp" },
    { id: 7, name: "Disposables", color: "#E6F1E4", img: "./img/menu/fijne.webp" },
    { id: 8, name: "Frozen Food", color: "#DDF0F4", img: "./img/menu/frozen.webp" },
    { id: 9, name: "Coffee & Tea", color: "#EFE2D6", img: "./img/menu/amercanco.webp" },
    { id: 10, name: "Drinks", color: "#DFF3EA", img: "./img/menu/drinks.webp" },
    { id: 11, name: "Cleaning & Laundry", color: "#E4E4FA", img: "./img/menu/clean.webp" },
    { id: 12, name: "Cooking & Baking", color: "#FFF0C2", img: "./img/menu/cooking.webp" },
];

const $ = (selector) => document.querySelector(selector);

// Creates an element. Text is set with textContent, so product names are never read as HTML.
function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function money(value) {
    return `${value.toFixed(2)} JOD`;
}

function toast(text) {
    const box = $(".toast");
    box.textContent = text;
    box.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => box.classList.remove("show"), 3000);
}

/* ---------- Account buttons ---------- */

const loggedIn = Boolean(localStorage.getItem("token"));
$(".Login-button").hidden = loggedIn;
$(".Register-button").hidden = loggedIn;
$(".Logout-button").hidden = !loggedIn;

function goToLogin() {
    window.location.href = "../AuthenticationInterface/Login/Log-In.html";
}

$(".Login-button").addEventListener("click", goToLogin);
$(".Register-button").addEventListener("click", () => {
    window.location.href = "../AuthenticationInterface/Register/Register.html";
});
$(".Logout-button").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    goToLogin();
});

/* ---------- Saved in this browser ---------- */

function load(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
        return [];
    }
}

const save = (key, collection) => localStorage.setItem(key, JSON.stringify([...collection]));

// Product name -> { price, quantity }. Totals are always worked out from this.
const cart = new Map(load("cart"));
const favourites = new Set(load("favourites"));

// Product name -> picture, for the cart. Filled when the products load.
const pictures = new Map();

/* ---------- Categories and products ---------- */

categories.forEach((category) => {
    const link = el("a");
    link.href = `#category-${category.id}`;
    link.hidden = true;
    const img = el("img");
    img.src = category.img;
    img.alt = "";
    link.append(img, category.name);
    $(".aisles").append(link);

    const footLink = el("a", "", category.name);
    footLink.href = link.href;
    $(".foot-links").append(footLink);

    const section = el("section", "firstpro");
    section.id = `category-${category.id}`;
    section.hidden = true;
    const head = el("div", "category-head");
    head.style.background = category.color;
    const picture = el("img");
    picture.src = category.img;
    picture.alt = "";
    head.append(el("h2", "", category.name), el("p", "category-count"), picture);
    section.append(head, el("div", "Category-Container"));
    $(".allpro").append(section);
});

function productCard(product) {
    const { name } = product;
    const price = Number(product.price);
    const card = el("article", "proud");
    card.dataset.name = name;
    card.dataset.price = price;

    const button = (className, text, label, onClick) => {
        const b = el("button", className, text);
        b.type = "button";
        b.setAttribute("aria-label", `${label} ${name}`);
        b.addEventListener("click", onClick);
        return b;
    };

    const heart = button("favourite", "", "Favourite", () => {
        if (!favourites.delete(name)) favourites.add(name);
        save("favourites", favourites);
        // The same product can also be on the cheap shelf or in the detail window.
        cardsOf(name).forEach((other) =>
            other.querySelector(".favourite").setAttribute("aria-pressed", favourites.has(name))
        );
        if (onlyFavourites()) filterProducts();
    });
    heart.setAttribute("aria-pressed", favourites.has(name));
    heart.append(el("i", "fa-solid fa-heart"));

    const img = el("img", "ProImage");
    img.src = `Image/${encodeURIComponent(product.fileName)}`;
    img.alt = "";
    img.loading = "lazy";
    pictures.set(name, img.src);

    const photo = el("div", "photo");
    const open = button("open-product", "", "Details of", () => showProduct(product));
    open.append(img);
    const title = el("h3", "", name);
    title.dir = "auto";

    // Shows +, or − 2 + when the product is already in the cart.
    const stepper = el("div", "stepper");
    const less = button("less", "−", "Remove one", () => {
        changeQuantity(name, price, -1);
        if (!cart.has(name)) add.focus();
    });
    const more = button("more", "+", "Add one", () => changeQuantity(name, price, 1));
    stepper.append(less, el("span", "in-cart"), more);
    const add = button("add-to-cart", "+", "Add to cart:", () => {
        changeQuantity(name, price, 1);
        more.focus();
        flyToCart(img);
    });

    photo.append(open, heart, add, stepper);
    card.append(photo, el("p", "price", money(price)), title);
    return card;
}

const cardsOf = (name) => [...document.querySelectorAll(".proud")].filter((card) => card.dataset.name === name);

// The picture moves to the cart, so you see where the product went.
function flyToCart(img) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = img.getBoundingClientRect();
    const target = wideScreen.matches ? $(".cart-head") : $(".cart-button");
    const to = target.getBoundingClientRect();
    const copy = el("img", "flying");
    copy.src = img.src;
    copy.alt = "";
    Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    (img.closest("dialog") || document.body).append(copy);
    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = to.top + to.height / 2 - from.top - from.height / 2;
    copy.animate(
        [{ transform: "none" }, { transform: `translate(${x}px, ${y}px) scale(.18)`, opacity: 0.4 }],
        { duration: 550, easing: "cubic-bezier(.5, 0, .3, 1)" }
    ).finished.finally(() => copy.remove());
}

/* ---------- Product details ---------- */

let allProducts = [];

function showProduct(product) {
    const category = categories.find((item) => item.id === product.category_Id);
    const main = productCard(product);
    main.classList.add("big");
    main.querySelector(".photo").style.background = category?.color ?? "";
    $(".detail-main").replaceChildren(main);
    $(".detail-category").textContent = category?.name ?? "";

    const related = allProducts
        .filter((item) => item.category_Id === product.category_Id && item.name !== product.name)
        .slice(0, 4);
    $(".detail-related").hidden = related.length === 0;
    $(".detail-related > div").replaceChildren(...related.map(productCard));

    $("#detail").querySelectorAll(".proud").forEach(showQuantity);
    if (!$("#detail").open) $("#detail").showModal();
    $("#detail").scrollTop = 0;
    $(".closeDetail").focus();
}

$(".closeDetail").addEventListener("click", () => $("#detail").close());
// A click on the dark area around the window closes it.
$("#detail").addEventListener("click", (event) => {
    if (event.target === $("#detail")) $("#detail").close();
});

function showQuantity(card) {
    const quantity = cart.get(card.dataset.name)?.quantity || 0;
    card.querySelector(".add-to-cart").hidden = quantity > 0;
    card.querySelector(".stepper").hidden = quantity === 0;
    card.querySelector(".in-cart").textContent = quantity;
}

// A saved cart can be old: use today's prices and drop products that are gone.
function refreshCart(products) {
    const prices = new Map(products.map((product) => [product.name, Number(product.price)]));
    cart.forEach((item, name) => {
        if (prices.has(name)) item.price = prices.get(name);
        else cart.delete(name);
    });
    showCart();
}

async function loadProducts() {
    try {
        const response = await fetch(`${API}/UserAdmin/GetProducts`);
        if (!response.ok) throw new Error(response.status);
        const products = await response.json();

        allProducts = products;
        const cheap = products
            .filter((product) => Number(product.price) < 1)
            .sort((a, b) => a.price - b.price)
            .slice(0, 12);
        $(".cheap-shelf").append(...cheap.map(productCard));

        products.forEach((product) => {
            const section = document.getElementById(`category-${product.category_Id}`);
            if (section) section.querySelector(".Category-Container").append(productCard(product));
        });
        refreshCart(products);
        filterProducts();
        watchAisles();
    } catch (error) {
        console.error(error);
        $(".message").textContent = "We couldn't load the products. Refresh the page to try again.";
    }
}

const onlyFavourites = () => $(".show-favourites").getAttribute("aria-pressed") === "true";

// Shows only the products that match the search box and the favourites button, and hides empty categories.
function filterProducts() {
    const text = $("#search").value.trim().toLowerCase();
    const filtered = text !== "" || onlyFavourites();
    let found = 0;

    document.querySelectorAll(".firstpro").forEach((section, index) => {
        let visible = 0;
        section.querySelectorAll(".proud").forEach((card) => {
            const { name } = card.dataset;
            card.hidden = !name.toLowerCase().includes(text) || (onlyFavourites() && !favourites.has(name));
            if (!card.hidden) visible++;
        });
        section.hidden = visible === 0;
        $(".aisles").children[index].hidden = visible === 0;
        section.querySelector(".category-count").textContent = `${visible} ${visible === 1 ? "product" : "products"}`;
        found += visible;
    });

    $(".market").hidden = filtered;
    $(".cheap").hidden = filtered || $(".cheap-shelf").children.length === 0;
    $(".message").textContent = found
        ? ""
        : onlyFavourites() && !text
          ? "You have no favourites yet. Press the heart on a product to save it here."
          : filtered
            ? "No products match your search."
            : "There are no products yet.";
}

function sortProducts() {
    const direction = { low: 1, high: -1 }[$("#sort").value];
    document.querySelectorAll(".Category-Container").forEach((shelf) => {
        const cards = [...shelf.children];
        cards.forEach((card, index) => (card.dataset.order ??= index));
        cards.sort((a, b) =>
            direction
                ? (a.dataset.price - b.dataset.price) * direction
                : a.dataset.order - b.dataset.order
        );
        shelf.append(...cards);
    });
}

// Marks the category you are looking at in the bar at the top.
function watchAisles() {
    const observer = new IntersectionObserver(
        (entries) =>
            entries.forEach(({ target, isIntersecting }) => {
                const link = $(`.aisles a[href="#${target.id}"]`);
                link.toggleAttribute("aria-current", isIntersecting);
                if (isIntersecting) $(".aisles").scrollTo({ left: link.offsetLeft - 60, top: 0, behavior: "smooth" });
            }),
        { rootMargin: "-25% 0px -74% 0px" }
    );
    document.querySelectorAll(".firstpro").forEach((section) => observer.observe(section));
}

$("#search").addEventListener("input", filterProducts);
$("#sort").addEventListener("change", sortProducts);
$(".show-favourites").addEventListener("click", (event) => {
    event.currentTarget.setAttribute("aria-pressed", !onlyFavourites());
    filterProducts();
});
loadProducts();

/* ---------- Cart ---------- */

function changeQuantity(name, price, change) {
    const item = cart.get(name) || { price, quantity: 0 };
    item.quantity += change;
    if (item.quantity > 0) cart.set(name, item);
    else cart.delete(name);
    showCart();
}

function cartTotal() {
    let total = 0;
    cart.forEach((item) => (total += item.price * item.quantity));
    return total;
}

function showCart() {
    save("cart", cart);
    document.querySelectorAll(".proud").forEach(showQuantity);

    const list = $(".cart-items");
    list.replaceChildren();
    let count = 0;

    cart.forEach((item, name) => {
        count += item.quantity;
        const row = el("li");
        const thumb = el("img");
        thumb.alt = "";
        if (pictures.has(name)) thumb.src = pictures.get(name);
        const title = el("p", "item-name", name);
        title.dir = "auto";

        const button = (className, text, label, change) => {
            const b = el("button", className, text);
            b.type = "button";
            b.setAttribute("aria-label", `${label} ${name}`);
            b.addEventListener("click", () => changeQuantity(name, item.price, change));
            return b;
        };

        const amount = el("div", "amount");
        amount.append(
            button("decrease", "−", "Remove one", -1),
            el("span", "quantity", item.quantity),
            button("increase", "+", "Add one", 1)
        );
        row.append(
            thumb,
            title,
            el("p", "item-price", money(item.price * item.quantity)),
            amount,
            button("remove", "Remove", "Remove all", -item.quantity)
        );
        list.append(row);
    });

    $(".cart-badge").textContent = count;
    $(".cart-badge").hidden = count === 0;
    $(".cart-empty").hidden = count > 0;
    $(".checkout").disabled = count === 0;
    $(".cart .total span").textContent = money(cartTotal());
    $(".cart-sum").textContent = money(cartTotal());
    $(".cart-button").setAttribute("aria-label", `Open cart, ${money(cartTotal())} ${count || ""}`.trim());
}

const wideScreen = matchMedia("(min-width: 1100px)");

function openCart(open) {
    $(".cart").classList.toggle("open", open);
    $("#overlay").hidden = !open;
    $(".cart").inert = !open && !wideScreen.matches;
    if (!wideScreen.matches) (open ? $(".closeCart") : $(".cart-button")).focus();
}

// On wide screens the cart is always visible, so it must always be usable.
function placeCart() {
    $(".cart").classList.remove("open");
    $("#overlay").hidden = true;
    $(".cart").inert = !wideScreen.matches;
}
wideScreen.addEventListener("change", placeCart);
placeCart();

$(".cart-button").addEventListener("click", () => openCart(true));
$(".closeCart").addEventListener("click", () => openCart(false));
$("#overlay").addEventListener("click", () => openCart(false));
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $(".cart").classList.contains("open") && !$("#popup").open) openCart(false);
});
showCart();

/* ---------- Checkout ---------- */

function send(path, body) {
    return fetch(API + path, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: body && JSON.stringify(body),
    });
}

$(".checkout").addEventListener("click", () => {
    if (!localStorage.getItem("token")) {
        toast("Log in to place your order");
        return;
    }
    $(".form-error").textContent = "";
    $("#popupTotal").textContent = money(cartTotal());
    $(".summary").replaceChildren(
        ...[...cart].map(([name, item]) => {
            const row = el("li");
            const picture = el("img");
            picture.alt = "";
            if (pictures.has(name)) picture.src = pictures.get(name);
            const title = el("span", "", `${name} × ${item.quantity}`);
            title.dir = "auto";
            row.append(picture, title, el("b", "", money(item.price * item.quantity)));
            return row;
        })
    );
    $("#popup").showModal();
});
$(".closeOrder").addEventListener("click", () => $("#popup").close());
$(".closeDone").addEventListener("click", () => $("#done").close());

$("#orderForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = event.target.querySelector("[type=submit]");
    const error = $(".form-error");
    error.textContent = "";
    submit.disabled = true;

    const items = [...cart].map(([productName, item]) => ({ productName, quantity: item.quantity }));
    const address = {
        firstName: $("#FirstName").value,
        lastName: $("#LastName").value,
        Country: $("#Country").value,
        City: $("#City").value,
        StreetAddress: $("#StreetAddress").value,
        PhoneNumber: $("#PhoneNumber").value,
    };

    try {
        // The API needs these three steps in this order.
        const steps = [
            ["/CartItem/AddCartItem", items],
            ["/api/shippingAddress/Add", address],
            ["/OrderItem/CreateOrderItem"],
        ];
        for (const [path, body] of steps) {
            const response = await send(path, body);
            if (!response.ok) throw new Error(`${path} ${response.status}`);
        }

        cart.clear();
        showCart();
        event.target.reset();
        $("#popup").close();
        openCart(false);
        $("#done").showModal();
    } catch (problem) {
        console.error(problem);
        error.textContent = "We couldn't place your order. Your cart is still saved. Try again in a moment.";
    } finally {
        submit.disabled = false;
    }
});
