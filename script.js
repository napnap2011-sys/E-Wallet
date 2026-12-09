const ACCOUNT_KEY = "bluewallet_demo_accounts";
const SESSION_KEY = "bluewallet_demo_session";

let accounts = loadAccounts();
let currentUser = null;
let pendingTransaction = null;
let selectedRecipient = null;

let showDemoCardNumber = false;
let showDemoCardCVV = false;

const demoCard = {
    number: "4895 0414 0130 7016",
    expiry: "12/30",
    cvv: "0321"
};


/* ==========================================
   STORAGE AND HELPERS
========================================== */

function loadAccounts() {
    try {
        const saved = JSON.parse(localStorage.getItem(ACCOUNT_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function saveAccounts() {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(accounts));
}

function saveSession() {
    if (currentUser) {
        sessionStorage.setItem(SESSION_KEY, currentUser.walletId);
    }
}

function findAccount(value) {
    const search = String(value || "").trim().toLowerCase();

    return accounts.find(account =>
        account.walletId.toLowerCase() === search ||
        account.email.toLowerCase() === search ||
        account.username.toLowerCase() === search
    );
}

function makeId(prefix = "BW") {
    return prefix + "-" + Math.random().toString(36).slice(2, 9).toUpperCase();
}

function formatMoney(centavos) {
    return new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    }).format(centavos / 100);
}

function toCentavos(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) return 0;

    return Math.round(number * 100);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function showMessage(elementId, message, success = false) {
    const element = document.getElementById(elementId);
    if (!element) return;

    element.textContent = message;
    element.style.color = success ? "#28d69a" : "#ff6464";
}

function toast(message) {
    const element = document.getElementById("toast");

    element.textContent = message;
    element.classList.add("show");

    setTimeout(() => {
        element.classList.remove("show");
    }, 2500);
}

function updateCurrentUser() {
    if (!currentUser) return;

    const updated = accounts.find(
        account => account.walletId === currentUser.walletId
    );

    if (updated) currentUser = updated;
}

function saveAndRender() {
    saveAccounts();
    updateCurrentUser();
    renderApp();
}

function getInitials(name) {
    return String(name || "User")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0])
        .join("")
        .toUpperCase();
}


/* ==========================================
   LOGIN AND REGISTRATION
========================================== */

document.getElementById("showRegister").addEventListener("click", () => {
    document.getElementById("loginPanel").hidden = true;
    document.getElementById("registerPanel").hidden = false;
    showMessage("authMessage", "");
});

document.getElementById("showLogin").addEventListener("click", () => {
    document.getElementById("registerPanel").hidden = true;
    document.getElementById("loginPanel").hidden = false;
    showMessage("authMessage", "");
});


document.getElementById("registerForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("regName").value.trim();
    const email = document.getElementById("regEmail").value.trim().toLowerCase();
    const username = document.getElementById("regUsername").value.trim();
    const contact = document.getElementById("regContact").value.trim();
    const password = document.getElementById("regPassword").value;
    const pin = document.getElementById("regPin").value;

    if (!name || !email || !username || password.length < 6) {
        showMessage("authMessage", "Please complete all required fields.");
        return;
    }

    if (!/^\d{4,6}$/.test(pin)) {
        showMessage("authMessage", "PIN must contain 4 to 6 digits.");
        return;
    }

    const duplicate = accounts.some(account =>
        account.email.toLowerCase() === email ||
        account.username.toLowerCase() === username.toLowerCase()
    );

    if (duplicate) {
        showMessage("authMessage", "Email or username already exists.");
        return;
    }

    const newAccount = {
        walletId: makeId(),
        name,
        email,
        username,
        contact,
        password,
        pin,
        balance: 0,
        transactions: [],
        createdAt: new Date().toISOString()
    };

    accounts.push(newAccount);
    saveAccounts();

    event.target.reset();

    document.getElementById("registerPanel").hidden = true;
    document.getElementById("loginPanel").hidden = false;

    showMessage("authMessage", "Account created! You can now log in.", true);
});


document.getElementById("loginForm").addEventListener("submit", event => {
    event.preventDefault();

    const username = document.getElementById("loginUser").value.trim();
    const password = document.getElementById("loginPassword").value;

    const account = findAccount(username);

    if (!account || account.password !== password) {
        showMessage("authMessage", "Incorrect username or password.");
        return;
    }

    currentUser = account;

    saveSession();
    event.target.reset();

    document.getElementById("authScreen").hidden = true;
    document.getElementById("walletApp").hidden = false;

    goToPage("dashboard");
    renderApp();

    toast("Welcome to BlueWallet!");
});


/* ==========================================
   LOGOUT AND PAGE NAVIGATION
========================================== */

document.getElementById("logoutBtn").addEventListener("click", () => {
    currentUser = null;
    pendingTransaction = null;

    sessionStorage.removeItem(SESSION_KEY);

    document.getElementById("walletApp").hidden = true;
    document.getElementById("authScreen").hidden = false;

    document.getElementById("loginPanel").hidden = false;
    document.getElementById("registerPanel").hidden = true;

    toast("You have logged out.");
});

function goToPage(page) {
    document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active");
    });

    const target = document.getElementById(page);

    if (!target) return;

    target.classList.add("active");

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    const titles = {
        dashboard: "Dashboard",
        send: "Send Money",
        cashin: "Cash In",
        cashout: "Cash Out",
        receive: "Receive Money",
        digitalcard: "Digital Card",
        history: "Transactions",
        profile: "My Profile",
        security: "Security"
    };

    document.getElementById("pageTitle").textContent =
        titles[page] || "BlueWallet";

    if (page === "history") renderHistory();
    if (page === "profile") renderProfile();
    if (page === "receive") renderReceive();
    if (page === "digitalcard") renderDigitalCard();
}

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
        goToPage(button.dataset.page);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        goToPage(button.dataset.go);
    });
});


/* ==========================================
   DASHBOARD
========================================== */

function renderApp() {
    if (!currentUser) return;

    document.getElementById("headerName").textContent = currentUser.name;
    document.getElementById("welcomeName").textContent = currentUser.name;
    document.getElementById("avatar").textContent = getInitials(currentUser.name);

    document.getElementById("balance").textContent =
        formatMoney(currentUser.balance);

    document.getElementById("walletId").textContent =
        currentUser.walletId;

    document.getElementById("accountStatus").textContent =
        "Demo Account";

    renderRecent();
    renderDigitalCard();
}

function transactionHTML(transaction) {
    const incoming = transaction.type === "receive" ||
                     transaction.type === "cashin";

    const sign = incoming ? "+" : "-";
    const amountClass = incoming ? "positive" : "negative";

    return `
        <div class="transaction-item">
            <div>
                <strong>${escapeHTML(transaction.title)}</strong>
                <small>${escapeHTML(transaction.date)}</small>
                <small>${escapeHTML(transaction.reference)}</small>
            </div>

            <div class="transaction-amount ${amountClass}">
                ${sign}${formatMoney(transaction.amount)}
                <small>${escapeHTML(transaction.status)}</small>
            </div>
        </div>
    `;
}

function renderRecent() {
    const container = document.getElementById("recentTransactions");

    const transactions = [...currentUser.transactions]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 5);

    container.innerHTML = transactions.length
        ? transactions.map(transactionHTML).join("")
        : '<p class="empty-state">No transactions yet.</p>';
}


/* ==========================================
   RECIPIENT LOOKUP
========================================== */

document.getElementById("lookupBtn").addEventListener("click", () => {
    const value = document.getElementById("recipient").value.trim();

    selectedRecipient = findAccount(value);

    const result = document.getElementById("recipientResult");

    if (!selectedRecipient || selectedRecipient.walletId === currentUser.walletId) {
        selectedRecipient = null;
        result.textContent = "Recipient not found. Check the details.";
        result.style.color = "#ff6464";
        return;
    }

    result.textContent =
        "Recipient found: " + selectedRecipient.name +
        " (" + selectedRecipient.walletId + ")";

    result.style.color = "#28d69a";
});


/* ==========================================
   TRANSACTION FORMS
========================================== */

function openReview(details) {
    pendingTransaction = details;

    document.getElementById("reviewDetails").innerHTML = `
        <p>Transaction: <strong>${escapeHTML(details.title)}</strong></p>
        <p>Recipient/Method: <strong>${escapeHTML(details.destination || "—")}</strong></p>
        <p>Amount: <strong>${formatMoney(details.amount)}</strong></p>
        <p>Fee: <strong>${formatMoney(details.fee || 0)}</strong></p>
        <p>Total: <strong>${formatMoney(details.amount + (details.fee || 0))}</strong></p>
        <p>Message: <strong>${escapeHTML(details.message || "None")}</strong></p>
    `;

    document.getElementById("transactionPin").value = "";
    document.getElementById("reviewModal").hidden = false;
}

document.getElementById("sendForm").addEventListener("submit", event => {
    event.preventDefault();

    const value = document.getElementById("recipient").value.trim();
    const amount = toCentavos(document.getElementById("sendAmount").value);
    const message = document.getElementById("sendMessage").value.trim();

    selectedRecipient = findAccount(value);

    if (!selectedRecipient || selectedRecipient.walletId === currentUser.walletId) {
        toast("Please find a valid recipient first.");
        return;
    }

    if (amount <= 0) {
        toast("Enter a valid amount.");
        return;
    }

    if (amount > 1000000) {
        toast("Maximum demo transfer is ₱10,000.");
        return;
    }

    const today = new Date().toDateString();

    const sentToday = currentUser.transactions
        .filter(tx => tx.type === "send" &&
            new Date(tx.timestamp).toDateString() === today)
        .reduce((sum, tx) => sum + tx.amount, 0);

    if (sentToday + amount > 5000000) {
        toast("Daily demo transfer limit is ₱50,000.");
        return;
    }

    if (amount > currentUser.balance) {
        toast("Insufficient balance.");
        return;
    }

    openReview({
        type: "send",
        title: "Send Money",
        destination: selectedRecipient.name,
        amount,
        fee: 0,
        message,
        recipientWallet: selectedRecipient.walletId
    });
});


document.getElementById("cashInForm").addEventListener("submit", event => {
    event.preventDefault();

    const amount = toCentavos(document.getElementById("cashInAmount").value);
    const method = document.getElementById("cashInMethod").value;

    if (amount <= 0 || amount > 5000000 || !method) {
        toast("Enter a valid amount and method.");
        return;
    }

    openReview({
        type: "cashin",
        title: "Cash In",
        destination: method,
        amount,
        fee: 0
    });
});


document.getElementById("cashOutForm").addEventListener("submit", event => {
    event.preventDefault();

    const amount = toCentavos(document.getElementById("cashOutAmount").value);
    const method = document.getElementById("cashOutMethod").value;
    const fee = 1500;

    if (amount <= 0 || !method) {
        toast("Enter a valid amount and method.");
        return;
    }

    if (amount + fee > currentUser.balance) {
        toast("Insufficient balance, including the ₱15 demo fee.");
        return;
    }

    openReview({
        type: "cashout",
        title: "Cash Out",
        destination: method,
        amount,
        fee
    });
});


/* ==========================================
   COMPLETE TRANSACTIONS
========================================== */

function createTransaction(type, title, amount, extra = {}) {
    const timestamp = new Date().toISOString();

    return {
        id: makeId("TX"),
        reference: makeId("REF"),
        type,
        title,
        amount,
        status: "Completed",
        timestamp,
        date: new Date(timestamp).toLocaleString(),
        ...extra
    };
}

function completeTransaction() {
    const details = pendingTransaction;

    if (!details || !currentUser) return false;

    if (details.type === "send") {
        const recipient = accounts.find(
            account => account.walletId === details.recipientWallet
        );

        if (!recipient || recipient.walletId === currentUser.walletId) {
            toast("Recipient is no longer available.");
            return false;
        }

        if (currentUser.balance < details.amount) {
            toast("Insufficient balance.");
            return false;
        }

        currentUser.balance -= details.amount;
        recipient.balance += details.amount;

        currentUser.transactions.push(
            createTransaction(
                "send",
                "Sent to " + recipient.name,
                details.amount,
                {
                    counterparty: recipient.walletId,
                    message: details.message
                }
            )
        );

        recipient.transactions.push(
            createTransaction(
                "receive",
                "Received from " + currentUser.name,
                details.amount,
                {
                    counterparty: currentUser.walletId,
                    message: details.message
                }
            )
        );
    }

    if (details.type === "cashin") {
        currentUser.balance += details.amount;

        currentUser.transactions.push(
            createTransaction(
                "cashin",
                "Cash In - " + details.destination,
                details.amount
            )
        );
    }

    if (details.type === "cashout") {
        const total = details.amount + details.fee;

        if (currentUser.balance < total) {
            toast("Insufficient balance.");
            return false;
        }

        currentUser.balance -= total;

        currentUser.transactions.push(
            createTransaction(
                "cashout",
                "Cash Out - " + details.destination,
                details.amount,
                { fee: details.fee }
            )
        );
    }

    saveAndRender();

    const latest = currentUser.transactions[
        currentUser.transactions.length - 1
    ];

    showReceipt(latest, details);

    pendingTransaction = null;

    document.getElementById("sendForm").reset();
    document.getElementById("cashInForm").reset();
    document.getElementById("cashOutForm").reset();

    selectedRecipient = null;

    document.getElementById("recipientResult").textContent = "";

    return true;
}

document.getElementById("confirmTransactionForm")
    .addEventListener("submit", event => {
        event.preventDefault();

        if (!pendingTransaction) return;

        const pin = document.getElementById("transactionPin").value;

        if (pin !== currentUser.pin) {
            toast("Incorrect transaction PIN.");
            return;
        }

        const completed = completeTransaction();

        if (completed) {
            document.getElementById("reviewModal").hidden = true;
            event.target.reset();
            toast("Transaction completed successfully!");
        }
    });


/* ==========================================
   RECEIPT
========================================== */

function showReceipt(transaction, details = {}) {
    document.getElementById("receiptDetails").innerHTML = `
        <p>Reference: <strong>${escapeHTML(transaction.reference)}</strong></p>
        <p>Transaction: <strong>${escapeHTML(transaction.title)}</strong></p>
        <p>Amount: <strong>${formatMoney(transaction.amount)}</strong></p>
        <p>Fee: <strong>${formatMoney(details.fee || transaction.fee || 0)}</strong></p>
        <p>Status: <strong>${escapeHTML(transaction.status)}</strong></p>
        <p>Date: <strong>${escapeHTML(transaction.date)}</strong></p>
        <p>Wallet ID: <strong>${escapeHTML(currentUser.walletId)}</strong></p>
    `;

    document.getElementById("receiptModal").hidden = false;
}

document.getElementById("closeReview").addEventListener("click", () => {
    document.getElementById("reviewModal").hidden = true;
    pendingTransaction = null;
});

document.getElementById("closeReceipt").addEventListener("click", () => {
    document.getElementById("receiptModal").hidden = true;
});

document.getElementById("receiptDone").addEventListener("click", () => {
    document.getElementById("receiptModal").hidden = true;
});


/* ==========================================
   RECEIVE MONEY
========================================== */

function renderReceive() {
    if (!currentUser) return;

    document.getElementById("receiveWalletId").textContent =
        currentUser.walletId;

    document.getElementById("receiveUsername").textContent =
        "@" + currentUser.username;
}

document.getElementById("copyWalletBtn").addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(currentUser.walletId);
        toast("Wallet ID copied!");
    } catch {
        toast("Copy is unavailable in this browser.");
    }
});


/* ==========================================
   DIGITAL CARD
========================================== */

function renderDigitalCard() {
    if (!currentUser) return;

    document.getElementById("digitalCardName").textContent =
        currentUser.name.toUpperCase();

    document.getElementById("digitalCardExpiry").textContent =
        demoCard.expiry;

    document.getElementById("digitalCardNumber").textContent =
        showDemoCardNumber
            ? demoCard.number
            : "•••• •••• •••• 0000";

    document.getElementById("digitalCardCVV").textContent =
        showDemoCardCVV ? demoCard.cvv : "•••";

    document.getElementById("cardWalletId").textContent =
        currentUser.walletId;

    document.getElementById("toggleCardNumber").textContent =
        showDemoCardNumber ? "Hide Card Number" : "Show Card Number";

    document.getElementById("toggleCardCVV").textContent =
        showDemoCardCVV ? "Hide CVV" : "Show CVV";
}

document.getElementById("toggleCardNumber").addEventListener("click", () => {
    showDemoCardNumber = !showDemoCardNumber;
    renderDigitalCard();
});

document.getElementById("toggleCardCVV").addEventListener("click", () => {
    showDemoCardCVV = !showDemoCardCVV;
    renderDigitalCard();
});

document.getElementById("copyCardNumber").addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(demoCard.number);
        toast("Fictional demo number copied.");
    } catch {
        toast("Copy is unavailable in this browser.");
    }
});


/* ==========================================
   TRANSACTION HISTORY
========================================== */

function renderHistory() {
    if (!currentUser) return;

    const search = document.getElementById("historySearch")
        .value.trim().toLowerCase();

    const type = document.getElementById("historyType").value;
    const status = document.getElementById("historyStatus").value;

    const filtered = [...currentUser.transactions]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .filter(tx => {
            const matchesSearch =
                tx.title.toLowerCase().includes(search) ||
                tx.reference.toLowerCase().includes(search);

            const matchesType = type === "all" || tx.type === type;

            const matchesStatus =
                status === "all" ||
                tx.status.toLowerCase() === status;

            return matchesSearch && matchesType && matchesStatus;
        });

    const container = document.getElementById("allTransactions");

    if (!filtered.length) {
        container.innerHTML =
            '<p class="empty-state">No matching transactions found.</p>';
        return;
    }

    container.innerHTML = filtered.map(tx => `
        <div class="transaction-item">
            <div>
                <strong>${escapeHTML(tx.title)}</strong>
                <small>${escapeHTML(tx.date)}</small>
                <small>${escapeHTML(tx.reference)}</small>
                <button class="text-btn receipt-btn" data-id="${escapeHTML(tx.id)}">
                    View Receipt
                </button>
            </div>
            <div class="transaction-amount">
                ${formatMoney(tx.amount)}
                <small>${escapeHTML(tx.status)}</small>
            </div>
        </div>
    `).join("");

    container.querySelectorAll(".receipt-btn").forEach(button => {
        button.addEventListener("click", () => {
            const transaction = currentUser.transactions.find(
                tx => tx.id === button.dataset.id
            );

            if (transaction) showReceipt(transaction);
        });
    });
}

document.getElementById("historySearch").addEventListener("input", renderHistory);
document.getElementById("historyType").addEventListener("change", renderHistory);
document.getElementById("historyStatus").addEventListener("change", renderHistory);


/* ==========================================
   PROFILE
========================================== */

function renderProfile() {
    if (!currentUser) return;

    document.getElementById("profileName").value = currentUser.name;
    document.getElementById("profileEmail").value = currentUser.email;
    document.getElementById("profileUsername").value = currentUser.username;
    document.getElementById("profileContact").value = currentUser.contact || "";
    document.getElementById("profileAvatar").value = getInitials(currentUser.name);
    document.getElementById("profileWallet").value = currentUser.walletId;
}

document.getElementById("profileForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("profileName").value.trim();
    const email = document.getElementById("profileEmail").value.trim().toLowerCase();
    const username = document.getElementById("profileUsername").value.trim();
    const contact = document.getElementById("profileContact").value.trim();

    const duplicate = accounts.some(account =>
        account.walletId !== currentUser.walletId &&
        (
            account.email.toLowerCase() === email ||
            account.username.toLowerCase() === username.toLowerCase()
        )
    );

    if (duplicate) {
        toast("That email or username is already in use.");
        return;
    }

    if (!name || !email || !username) {
        toast("Please complete the required fields.");
        return;
    }

    currentUser.name = name;
    currentUser.email = email;
    currentUser.username = username;
    currentUser.contact = contact;

    saveAndRender();
    renderProfile();

    toast("Profile updated successfully!");
});


/* ==========================================
   CHANGE PIN
========================================== */

document.getElementById("pinForm").addEventListener("submit", event => {
    event.preventDefault();

    const oldPin = document.getElementById("oldPin").value;
    const newPin = document.getElementById("newPin").value;
    const confirmPin = document.getElementById("confirmPin").value;

    if (oldPin !== currentUser.pin) {
        toast("Current PIN is incorrect.");
        return;
    }

    if (!/^\d{4,6}$/.test(newPin)) {
        toast("New PIN must be 4 to 6 digits.");
        return;
    }

    if (newPin !== confirmPin) {
        toast("New PINs do not match.");
        return;
    }

    currentUser.pin = newPin;

    saveAndRender();
    event.target.reset();

    toast("Transaction PIN changed!");
});


/* ==========================================
   RESET PIN
========================================== */

document.getElementById("resetPinForm").addEventListener("submit", event => {
    event.preventDefault();

    const password = document.getElementById("resetPassword").value;
    const newPin = document.getElementById("resetPin").value;
    const confirmPin = document.getElementById("resetConfirmPin").value;

    if (password !== currentUser.password) {
        toast("Incorrect account password.");
        return;
    }

    if (!/^\d{4,6}$/.test(newPin)) {
        toast("PIN must be 4 to 6 digits.");
        return;
    }

    if (newPin !== confirmPin) {
        toast("PINs do not match.");
        return;
    }

    currentUser.pin = newPin;

    saveAndRender();
    event.target.reset();

    toast("PIN reset successfully!");
});


/* ==========================================
   RESTORE SESSION
========================================== */

function restoreSession() {
    const walletId = sessionStorage.getItem(SESSION_KEY);

    if (!walletId) return;

    currentUser = accounts.find(
        account => account.walletId === walletId
    ) || null;

    if (currentUser) {
        document.getElementById("authScreen").hidden = true;
        document.getElementById("walletApp").hidden = false;

        renderApp();
        goToPage("dashboard");
    } else {
        sessionStorage.removeItem(SESSION_KEY);
    }
}

restoreSession();
