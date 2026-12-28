const API = "http://localhost:5296";
const form = document.querySelector(".LogIn-Form");
const errorBox = form.querySelector(".error");
const submit = form.querySelector(".Submit");

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.textContent = "";
    submit.disabled = true;

    try {
        const response = await fetch(`${API}/User/Login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                Email: form.querySelector(".Email").value,
                Password: form.querySelector(".Password").value,
            }),
        });

        if (response.ok) {
            const token = await response.text();
            const role = JSON.parse(atob(token.split(".")[1])).role;
            localStorage.setItem("token", token);
            localStorage.setItem("role", role);
            window.location.href = role === "Admin" ? "../../AdminPage/AdmimPage.html" : "../../MainPage/MainPage.html";
            return;
        }
        errorBox.textContent = "That email and password don't match.";
    } catch (error) {
        console.error(error);
        errorBox.textContent = "We couldn't reach the store. Try again in a moment.";
    }
    submit.disabled = false;
});
