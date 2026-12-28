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
    { id: 10, name: "Drinks", img: "Image/Matrix-Up-Carbonated-Drink.jpg" },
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

/* ---------- Categories and products ---------- */

categories.forEach((category) => {
    const tile = el("a", "prod");
    tile.href = `#category-${category.id}`;
    const img = el("img");
    img.src = category.img;
    img.alt = "";
    tile.append(img, el("span", "", category.name));
    $(".tiles").append(tile);

    const section = el("section", "firstpro");
    section.id = `category-${category.id}`;
    section.hidden = true;
    section.append(el("h2", "", category.name), el("div", "Category-Container"));
    $(".allpro").append(section);
});

function productCard(product) {
    const card = el("article", "proud");
    card.dataset.name = product.name;

    const img = el("img", "ProImage");
    img.src = `Image/${encodeURIComponent(product.fileName)}`;
    img.alt = "";
    img.loading = "lazy";

    const name = el("h3", "", product.name);
    name.dir = "auto";

    const add = el("button", "add-to-cart", "Add to cart");
    add.type = "button";
    add.setAttribute("aria-label", `Add ${product.name} to cart`);
    add.addEventListener("click", () => {
        changeQuantity(product.name, Number(product.price), 1);
        toast("Added to your cart");
    });

    card.append(img, name, el("p", "price", money(Number(product.price))), add);
    return card;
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
        filterProducts();
    } catch (error) {
        console.error(error);
        $(".message").textContent = "We couldn't load the products. Refresh the page to try again.";
    }
}

// Shows only the products that match the search box, and hides empty categories.
function filterProducts() {
    const text = $("#search").value.trim().toLowerCase();
    let found = 0;

    document.querySelectorAll(".firstpro").forEach((section) => {
        let visible = 0;
        section.querySelectorAll(".proud").forEach((card) => {
            card.hidden = !card.dataset.name.toLowerCase().includes(text);
            if (!card.hidden) visible++;
        });
        section.hidden = visible === 0;
        found += visible;
    });

    $(".categories").hidden = text !== "";
    $(".market").hidden = text !== "";
    $(".message").textContent = found ? "" : text ? "No products match your search." : "There are no products yet.";
}

$("#search").addEventListener("input", filterProducts);
loadProducts();

/* ---------- Cart ---------- */

// Product name -> { price, quantity }. Totals are always worked out from this.
const cart = new Map();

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
    const list = $(".cart-items");
    list.replaceChildren();
    let count = 0;

    cart.forEach((item, name) => {
        count += item.quantity;
        const row = el("li");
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
}

function openCart(open) {
    $(".cart").classList.toggle("open", open);
    $(".cart").inert = !open;
    $("#overlay").hidden = !open;
    (open ? $(".closeCart") : $(".cart-button")).focus();
}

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
        error.textContent = "We couldn't place your order. Your cart is still saved on this page.";
    } finally {
        submit.disabled = false;
    }
});
