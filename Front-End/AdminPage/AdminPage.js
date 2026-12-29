const API = "http://localhost:5296";

const $ = (selector) => document.querySelector(selector);

// "Deliverd" is how the status is saved in the database, so the key keeps that spelling.
const statuses = {
    Pending: { label: "Pending", color: "#F2B705" },
    Shipped: { label: "Shipped", color: "#2F7FD8" },
    Deliverd: { label: "Delivered", color: "#0A7A3D" },
    Canceled: { label: "Canceled", color: "#D64545" },
};

async function api(path, options = {}) {
    const response = await fetch(API + path, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${localStorage.getItem("token")}` },
    });
    if (!response.ok) throw new Error(`${path} ${response.status}`);
    return response;
}

const getJson = async (path) => (await api(path)).json();
const money = (value) => `${Number(value).toFixed(2)} JOD`;

/* ---------- Navigation ---------- */

function showSection(id) {
    document.querySelectorAll(".content").forEach((section) => (section.hidden = section.id !== id));
    document.querySelectorAll(".sections").forEach((button) => {
        if (button.dataset.section === id) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
    });
}

document.querySelectorAll(".sections").forEach((button) =>
    button.addEventListener("click", () => showSection(button.dataset.section))
);
showSection("section1");

$(".LogOut").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    window.location.href = "../AuthenticationInterface/Login/Log-In.html";
});

/* ---------- Tables ---------- */

// Adds one row. Each cell is text or an element.
function addRow(body, cells) {
    const row = document.createElement("tr");
    cells.forEach((cell) => {
        const td = document.createElement("td");
        td.append(cell);
        row.append(td);
    });
    body.append(row);
}

function statusMenu(order) {
    const menu = document.createElement("select");
    menu.setAttribute("aria-label", `Status of order ${order.id}`);
    Object.entries(statuses).forEach(([value, { label }]) => menu.add(new Option(label, value)));
    menu.value = order.orderStatus;
    const paint = () => menu.style.setProperty("--status", statuses[menu.value]?.color ?? "#777");
    paint();

    menu.addEventListener("change", async () => {
        menu.disabled = true;
        try {
            await api(`/UserAdmin/UpdateOrderStatus?OrderId=${order.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderStatus: menu.value }),
            });
            order.orderStatus = menu.value;
            filterOrders();
            loadStatusChart();
        } catch (error) {
            console.error(error);
            menu.value = order.orderStatus;
            alert(`We couldn't update order ${order.id}. Try again.`);
        }
        paint();
        menu.disabled = false;
    });
    return menu;
}

function deleteButton(order) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "Trash";
    button.textContent = "Delete";
    button.setAttribute("aria-label", `Delete order ${order.id}`);
    button.addEventListener("click", async () => {
        if (!confirm(`Delete order ${order.id}? You can't undo this.`)) return;
        try {
            await api(`/UserAdmin/DeleteOrder?OrderId=${order.id}`, { method: "DELETE" });
            loadAll();
        } catch (error) {
            console.error(error);
            alert(`We couldn't delete order ${order.id}. Try again.`);
        }
    });
    return button;
}

// Buttons above the orders: all of them, or one status.
let shownStatus = "";

function filterOrders() {
    const rows = [...$(".OrderList").rows];
    const statusOf = (row) => row.querySelector("select").value;
    const button = (value, label, count) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `${label} ${count}`;
        b.setAttribute("aria-pressed", shownStatus === value);
        b.addEventListener("click", () => {
            shownStatus = value;
            filterOrders();
        });
        return b;
    };
    rows.forEach((row) => (row.hidden = shownStatus !== "" && statusOf(row) !== shownStatus));
    $(".filters").replaceChildren(
        button("", "All", rows.length),
        ...Object.entries(statuses).map(([value, { label }]) =>
            button(value, label, rows.filter((row) => statusOf(row) === value).length)
        )
    );
}

async function loadOrders() {
    const orders = await getJson("/UserAdmin/GetAllOrders");
    $(".OrderList").replaceChildren();
    $(".ShippingList").replaceChildren();

    orders.forEach((order) => {
        const address = order.shippingAddress;
        const customer = `${address.firstName} ${address.lastName}`;
        const date = new Date(order.orderDate).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
        addRow($(".OrderList"), [order.id, customer, date, money(order.totalPrice), statusMenu(order), deleteButton(order)]);
        addRow($(".ShippingList"), [order.id, customer, address.country, address.city, address.streetAddress, address.phoneNumber]);
    });
    filterOrders();
}

async function loadOrderItems() {
    const items = await getJson("/UserAdmin/GetOrderItems");
    $(".OrderItems").replaceChildren();
    items.forEach((item) =>
        addRow($(".OrderItems"), [item.orderId, item.id, item.productName, item.quantity, money(item.price), money(item.totalPrice)])
    );
    showBestSellers(items);
}

/* ---------- Dashboard ---------- */

function showBestSellers(items) {
    const sold = new Map();
    items.forEach((item) => sold.set(item.productName, (sold.get(item.productName) || 0) + item.quantity));
    const top = [...sold].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const rows = top.map(([name, count]) => {
        const row = document.createElement("li");
        const label = document.createElement("span");
        const bar = document.createElement("i");
        label.textContent = name;
        label.dir = "auto";
        bar.style.width = `${(count / top[0][1]) * 100}%`;
        row.append(label, bar, `${count} sold`);
        return row;
    });
    if (rows.length === 0) {
        const empty = document.createElement("li");
        empty.textContent = "Nothing sold yet.";
        rows.push(empty);
    }
    $(".best").replaceChildren(...rows);
}

const charts = {};

function drawChart(id, config) {
    charts[id]?.destroy();
    Chart.defaults.font.family = "Readex Pro, sans-serif";
    Chart.defaults.font.size = 14;
    config.options = { responsive: true, maintainAspectRatio: false, ...config.options };
    charts[id] = new Chart(document.getElementById(id), config);
}

async function loadFigures() {
    const [revenue, orders, buyers] = await Promise.all([
        getJson("/DashBoard/TotalRevenue"),
        getJson("/DashBoard/TotalOrders"),
        getJson("/DashBoard/TotalBuyers"),
    ]);
    $(".num1").textContent = money(revenue.totalRevenue);
    $(".num3").textContent = orders.totalOrders;
    $(".num2").textContent = buyers.totalBuyers;
}

async function loadStatusChart() {
    const data = await getJson("/UserAdmin/GetStatus");
    drawChart("OrderStatus", {
        type: "doughnut",
        data: {
            labels: data.map((item) => statuses[item.status]?.label ?? item.status),
            datasets: [{
                data: data.map((item) => item.count),
                // Each status keeps its own colour, whatever order the API sends them in.
                backgroundColor: data.map((item) => statuses[item.status]?.color ?? "#777"),
            }],
        },
        options: { cutout: "62%", plugins: { legend: { position: "bottom", labels: { padding: 16, boxWidth: 14 } } } },
    });
}

async function loadUsersChart() {
    const data = await getJson("/UserAdmin/UserPerMonth");
    drawChart("UserPerDay", {
        type: "line",
        data: {
            labels: data.map((item) => item.day),
            datasets: [{ label: "New users", data: data.map((item) => item.count), borderColor: "#0A7A3D", backgroundColor: "#0A7A3D1F", fill: true, tension: 0.3 }],
        },
        options: {
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } },
        },
    });
}

async function loadAll() {
    const results = await Promise.allSettled([loadFigures(), loadStatusChart(), loadUsersChart(), loadOrders(), loadOrderItems(), loadProducts()]);
    const failed = results.filter((result) => result.status === "rejected");
    failed.forEach((result) => console.error(result.reason));
    $(".notice").hidden = failed.length === 0;
    $(".notice").textContent = "Some data didn't load. Check that the API is running and that you're logged in as an admin.";
}

/* ---------- Products ---------- */

// The ids match the category ids in the database.
const categories = ["Fruit & Veg", "Poultry, Meat & Seafood", "Bakery", "Dairy & Eggs", "Deli", "Snacks & Chocolate", "Disposables", "Frozen Food", "Coffee & Tea", "Drinks", "Cleaning & Laundry", "Cooking & Baking"];
categories.forEach((name, index) => $(".findCategory").add(new Option(name, index + 1)));

let products = [];
let editing = null;

function toast(text) {
    const box = $(".toast");
    box.textContent = text;
    box.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => box.classList.remove("show"), 3000);
}

async function loadProducts() {
    products = await getJson("/UserAdmin/GetProducts");
    showProducts();
}

function productCard(product) {
    const card = document.createElement("article");
    card.className = "product";
    const img = document.createElement("img");
    img.src = `../MainPage/Image/${encodeURIComponent(product.fileName)}`;
    img.alt = "";
    img.loading = "lazy";
    const name = document.createElement("h2");
    name.textContent = product.name;
    name.dir = "auto";
    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent = money(product.price);
    const category = document.createElement("p");
    category.textContent = categories[product.category_Id - 1] ?? "";

    const button = (className, text, onClick) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = className;
        b.textContent = text;
        b.setAttribute("aria-label", `${text} ${product.name}`);
        b.addEventListener("click", onClick);
        return b;
    };
    const buttons = document.createElement("div");
    buttons.append(button("edit", "Edit", () => openEdit(product)), button("Trash", "Delete", () => deleteProduct(product)));
    card.append(img, price, name, category, buttons);
    return card;
}

function showProducts() {
    const text = $(".findProduct").value.trim().toLowerCase();
    const category = $(".findCategory").value;
    const found = products.filter(
        (product) => product.name.toLowerCase().includes(text) && (!category || product.category_Id === Number(category))
    );
    $(".product-grid").replaceChildren(...found.map(productCard));
    $(".product-message").textContent = found.length
        ? `${found.length} ${found.length === 1 ? "product" : "products"}`
        : products.length
          ? "No products match your search."
          : "There are no products yet. Add the first one.";
}

$(".findProduct").addEventListener("input", showProducts);
$(".findCategory").addEventListener("change", showProducts);
$(".openAdd").addEventListener("click", () => $("#addDialog").showModal());
document.querySelectorAll(".cancel").forEach((button) =>
    button.addEventListener("click", () => button.closest("dialog").close())
);

function openEdit(product) {
    editing = product;
    $(".newProduct").value = product.name;
    $(".newPrice").value = product.price;
    $("#editDialog").showModal();
}

async function deleteProduct(product) {
    if (!confirm(`Delete ${product.name}? You can't undo this.`)) return;
    try {
        await api(`/UserAdmin/ProductDelete?Name=${encodeURIComponent(product.name)}`, { method: "DELETE" });
        toast("Product deleted.");
        await loadProducts();
    } catch (error) {
        console.error(error);
        alert(`We couldn't delete ${product.name}. It may be part of an order.`);
    }
}

// Sends a form from a dialog. The dialog stays open when something goes wrong.
function onSubmit(selector, success, action) {
    const form = $(selector);
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = form.querySelector("[type=submit]");
        const result = form.querySelector(".result");
        result.textContent = "";
        button.disabled = true;
        try {
            await action();
            form.reset();
            form.closest("dialog").close();
            toast(success);
            await loadProducts();
        } catch (error) {
            console.error(error);
            result.textContent = "That didn't work. Check the details and try again.";
        }
        button.disabled = false;
    });
}

onSubmit(".addContainer", "Product added.", () => {
    const body = new FormData();
    body.append("name", $(".Name").value);
    body.append("price", $(".Price").value);
    body.append("Image", $(".Image").files[0]);
    return api(`/UserAdmin/AddProduct?CategoryName=${encodeURIComponent($(".category").value)}`, { method: "POST", body });
});

onSubmit(".updateContainer", "Changes saved.", () => {
    const query = new URLSearchParams({
        Name: editing.name,
        NewName: $(".newProduct").value,
        NewPrice: $(".newPrice").value,
    });
    return api(`/UserAdmin/UpdateProduct?${query}`, { method: "PUT" });
});

loadAll();
