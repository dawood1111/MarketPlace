const API = "http://localhost:5296";

// The ids match the category ids in the database.
const categories = [
    { id: 1, name: "Fruit & Veg", img: "./img/menu/watermelon.webp" },
    { id: 2, name: "Poultry, Meat & Seafood", img: "./img/menu/che.webp" },
    { id: 3, name: "Bakery", img: "./img/menu/bread.webp" },
    { id: 4, name: "Dairy & Eggs", img: "./img/menu/you.webp" },
    { id: 5, name: "Deli", img: "./img/deli/سنيورة روست حبش اقتصادي 500 غم.png" },
    { id: 6, name: "Snacks & Chocolate", img: "./img/menu/chips.webp" },
    { id: 7, name: "Disposables", img: "./img/menu/fijne.webp" },
    { id: 8, name: "Frozen Food", img: "./img/menu/frozen.webp" },
    { id: 9, name: "Coffee & Tea", img: "./img/menu/amercanco.webp" },
    { id: 10, name: "Drinks", img: "./img/menu/drinks.webp" },
    { id: 11, name: "Cleaning & Laundry", img: "./img/menu/clean.webp" },
    { id: 12, name: "Cooking & Baking", img: "./img/menu/cooking.webp" },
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

    const section = el("section", "firstpro");
    section.id = `category-${category.id}`;
    section.hidden = true;
    section.append(el("h2", "", category.name), el("div", "Category-Container"));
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
        heart.setAttribute("aria-pressed", favourites.has(name));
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
    });

    photo.append(img, heart, add, stepper);
    card.append(photo, el("p", "price", money(price)), title);
    return card;
}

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
        found += visible;
    });

    $(".market").hidden = filtered;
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
    $("#popup").showModal();
});
$(".closeOrder").addEventListener("click", () => $("#popup").close());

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
        toast("Your order is placed. Thank you!");
    } catch (problem) {
        console.error(problem);
        error.textContent = "We couldn't place your order. Your cart is still saved. Try again in a moment.";
    } finally {
        submit.disabled = false;
    }
});
