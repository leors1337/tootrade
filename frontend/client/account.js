// Client account: registration, login and the "My requests" window.
// Uses formatPhoneNumber / handlePhoneInput and showSucessMessage from client.js
/* global handlePhoneInput, showSucessMessage */

const STATUS_LABELS = {
    new: 'Received',
    negotiation: 'In negotiation',
    success: 'Completed',
    denial: 'Declined'
};

let currentUser = null;

const authArea = document.getElementById('authArea');
const authModal = document.getElementById('authModal');
const authTitle = document.getElementById('authTitle');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const requestsModal = document.getElementById('requestsModal');
const requestsList = document.getElementById('requestsList');

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

async function api(path, method = 'GET', body) {
    const options = { method, headers: {} };
    if (body !== undefined) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }
    const response = await fetch(`/api/client${path}`, options);
    let data = null;
    try { data = await response.json(); } catch { /* empty body */ }
    return { ok: response.ok, status: response.status, data };
}

// --- Header ---
function renderAuthArea() {
    authArea.replaceChildren();
    if (currentUser) {
        const requestsBtn = el('button', 'btn btn-yellow btn-small', 'My requests');
        requestsBtn.type = 'button';
        requestsBtn.addEventListener('click', openRequests);
        const logoutBtn = el('button', 'btn btn-gray', 'Log out');
        logoutBtn.type = 'button';
        logoutBtn.addEventListener('click', logout);
        authArea.append(requestsBtn, logoutBtn);
    } else {
        const loginBtn = el('button', 'btn btn-gray', 'Log in');
        loginBtn.type = 'button';
        loginBtn.addEventListener('click', () => openAuth('login'));
        const signupBtn = el('button', 'btn btn-yellow btn-small', 'Sign up');
        signupBtn.type = 'button';
        signupBtn.addEventListener('click', () => openAuth('register'));
        authArea.append(loginBtn, signupBtn);
    }
}

async function loadSession() {
    try {
        const { ok, data } = await api('/auth/me');
        currentUser = ok ? data.user : null;
    } catch {
        currentUser = null;
    }
    renderAuthArea();
}

async function logout() {
    await api('/auth/logout', 'POST');
    currentUser = null;
    renderAuthArea();
    requestsModal.classList.remove('active');
}

// The request form takes the name and phone from the account
window.prefillRequestForm = function () {
    if (!currentUser) return;
    document.getElementById('clientName').value = currentUser.name;
    document.getElementById('clientPhone').value = currentUser.phone_number;
};

// --- Login / registration window ---
function showAuthTab(tab) {
    const isLogin = tab === 'login';
    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;
    authTitle.textContent = isLogin ? 'Log in' : 'Sign up';
    document.getElementById('loginError').textContent = '';
    document.getElementById('registerError').textContent = '';
}

function openAuth(tab) {
    showAuthTab(tab);
    authModal.classList.add('active');
}

function closeAuth() {
    authModal.classList.remove('active');
    loginForm.reset();
    registerForm.reset();
}

document.getElementById('closeAuthModal').addEventListener('click', closeAuth);
document.getElementById('showRegister').addEventListener('click', (e) => { e.preventDefault(); showAuthTab('register'); });
document.getElementById('showLogin').addEventListener('click', (e) => { e.preventDefault(); showAuthTab('login'); });

const regPhone = document.getElementById('regPhone');
regPhone.addEventListener('input', handlePhoneInput);

function authSuccess(user, text) {
    currentUser = user;
    renderAuthArea();
    closeAuth();
    showSucessMessage(text);
}

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = document.getElementById('loginError');
    errorBox.textContent = '';
    try {
        const { ok, status, data } = await api('/auth/login', 'POST', {
            email: document.getElementById('loginEmail').value,
            password: document.getElementById('loginPassword').value
        });
        if (ok) return authSuccess(data.user, 'You are logged in');
        errorBox.textContent = status === 401 ? 'Invalid email or password'
            : (data && data.message) || 'Could not log in';
    } catch {
        errorBox.textContent = 'Failed to connect to the server';
    }
});

registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = document.getElementById('registerError');
    errorBox.textContent = '';

    const name = document.getElementById('regName').value.trim();
    const phone = regPhone.value;
    const password = document.getElementById('regPassword').value;
    if (!name) { errorBox.textContent = 'Enter your name'; return; }
    if (phone.indexOf('_') !== -1 || phone.trim() === '') { errorBox.textContent = 'Enter the full phone number'; return; }
    if (password.length < 8) { errorBox.textContent = 'Password must be at least 8 characters'; return; }

    try {
        const { ok, data } = await api('/auth/register', 'POST', {
            name,
            phone_number: phone,
            email: document.getElementById('regEmail').value,
            password
        });
        if (ok) return authSuccess(data.user, 'Account created');
        errorBox.textContent = (data && data.message) || 'Could not sign up';
    } catch {
        errorBox.textContent = 'Failed to connect to the server';
    }
});

// --- My requests ---
document.getElementById('closeRequestsModal').addEventListener('click', () => requestsModal.classList.remove('active'));

async function openRequests() {
    requestsModal.classList.add('active');
    await loadRequests();
}

async function loadRequests() {
    requestsList.replaceChildren(el('div', 'requests-empty', 'Loading...'));
    try {
        const { ok, status, data } = await api('/my-requests');
        if (status === 401) {
            currentUser = null;
            renderAuthArea();
            requestsModal.classList.remove('active');
            openAuth('login');
            return;
        }
        if (!ok) throw new Error('load failed');
        renderRequests(data);
    } catch {
        requestsList.replaceChildren(el('div', 'requests-empty', 'Failed to load requests'));
    }
}

function renderRequests(items) {
    requestsList.replaceChildren();
    if (items.length === 0) {
        requestsList.append(el('div', 'requests-empty', 'You have no requests yet. Pick a company in the catalog and submit one.'));
        return;
    }
    items.forEach((item) => requestsList.append(renderRequest(item)));
}

function renderRequest(item) {
    const card = el('div', 'request-item');

    const top = el('div', 'request-top');
    const info = el('div');
    info.append(
        el('div', 'request-title', item.company_title),
        el('div', 'request-date', new Date(item.created_at).toLocaleDateString('en-GB'))
    );
    const badge = el('span', `status-badge status-${item.status}`, STATUS_LABELS[item.status] || item.status);
    top.append(info, badge);

    const contact = el('div', 'request-contact');
    contact.append(`Name: ${item.name}`, document.createElement('br'), `Phone: ${item.phone_number}`);

    card.append(top, contact);

    if (item.editable) {
        const actions = el('div', 'request-actions');
        const editBtn = el('button', 'btn btn-gray', 'Edit');
        editBtn.type = 'button';
        editBtn.addEventListener('click', () => card.replaceWith(renderEditor(item)));
        actions.append(editBtn);
        card.append(actions);
    } else {
        card.append(el('div', 'request-hint', 'This request is closed and can no longer be edited.'));
    }
    return card;
}

function renderEditor(item) {
    const form = el('form', 'request-item request-edit');
    form.noValidate = true;
    form.append(el('div', 'request-title', item.company_title));

    const nameGroup = el('div', 'form-group');
    const nameInput = el('input', 'form-control');
    nameInput.type = 'text';
    nameInput.maxLength = 20;
    nameInput.value = item.name;
    nameGroup.append(el('label', 'form-label', 'Name'), nameInput);

    const phoneGroup = el('div', 'form-group');
    const phoneField = el('input', 'form-control');
    phoneField.type = 'tel';
    phoneField.inputMode = 'numeric';
    phoneField.value = item.phone_number;
    phoneField.addEventListener('input', handlePhoneInput);
    phoneGroup.append(el('label', 'form-label', 'Phone'), phoneField);

    const errorBox = el('div', 'form-error');
    const actions = el('div', 'request-actions');
    const saveBtn = el('button', 'btn btn-green', 'Save');
    saveBtn.type = 'submit';
    const cancelBtn = el('button', 'btn btn-gray', 'Cancel');
    cancelBtn.type = 'button';
    cancelBtn.addEventListener('click', () => form.replaceWith(renderRequest(item)));
    actions.append(saveBtn, cancelBtn);

    form.append(nameGroup, phoneGroup, errorBox, actions);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorBox.textContent = '';
        if (!nameInput.value.trim()) { errorBox.textContent = 'Enter your name'; return; }
        if (phoneField.value.indexOf('_') !== -1 || phoneField.value.trim() === '') {
            errorBox.textContent = 'Enter the full phone number';
            return;
        }
        saveBtn.disabled = true;
        try {
            const { ok, status, data } = await api(`/my-requests/${item.id}`, 'PATCH', {
                name: nameInput.value,
                phone_number: phoneField.value
            });
            if (ok) {
                showSucessMessage('Request updated');
                return loadRequests();
            }
            if (status === 409) return loadRequests(); // the broker has closed it meanwhile
            errorBox.textContent = (data && data.message) || 'Could not save';
        } catch {
            errorBox.textContent = 'Failed to connect to the server';
        }
        saveBtn.disabled = false;
    });
    return form;
}

loadSession();
