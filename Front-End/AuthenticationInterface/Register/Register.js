const API = "http://localhost:5296";
const form = document.querySelector(".Register-Form");
const formError = form.querySelector(".form-error");
const submit = form.querySelector(".Submit");

const userName = form.querySelector(".UserName");
const email = form.querySelector(".Email");
const password = form.querySelector(".Password");

// Shows the message under the input. An empty message clears it.
function setError(input, message) {
    input.parentElement.querySelector(".error").textContent = message;
    return message === "";
}

function passwordProblem(value) {
    if (value.length < 10) return "Use at least 10 characters.";
    if (!/[A-Z]/.test(value)) return "Add a capital letter.";
    if (!/[^a-zA-Z0-9\s]/.test(value)) return "Add a symbol, such as ! or #.";
    return "";
}

function validate() {
    const checks = [
        setError(userName, userName.value.trim() ? "" : "Enter a user name."),
        setError(email, email.value.trim() && email.validity.valid ? "" : "Enter a valid email address."),
        setError(password, passwordProblem(password.value)),
    ];
    return checks.every(Boolean);
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.textContent = "";
    if (!validate()) return;
    submit.disabled = true;

    try {
        const response = await fetch(`${API}/User/Resgister`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ UserName: userName.value, Email: email.value, Password: password.value }),
        });
        if (response.ok) {
            localStorage.setItem("token", await response.text());
            window.location.href = "../../MainPage/MainPage.html";
            return;
        }
        formError.textContent = "We couldn't create the account. The user name may already be taken.";
    } catch (error) {
        console.error(error);
        formError.textContent = "We couldn't reach the store. Try again in a moment.";
    }
    submit.disabled = false;
});
