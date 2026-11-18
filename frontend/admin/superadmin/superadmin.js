//DECLARATIONS
const brokersTable = document.getElementById('brokersTable');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');

const brokerModal = document.getElementById('brokerModal');
const brokerForm = document.getElementById('brokerForm');
const brokerModalTitle = document.getElementById('brokerModalTitle');
const passwordInput = document.getElementById('brokerPassword');
const passwordHint = document.getElementById('passwordHint');
const brokerFields = {
    name: document.getElementById('brokerName'),
    surname: document.getElementById('brokerSurname'),
    phone_number: document.getElementById('brokerPhone'),
    email: document.getElementById('brokerEmail'),
};

const deleteModal = document.getElementById('deleteModal');
const deleteForm = document.getElementById('deleteForm');
const deleteText = document.getElementById('deleteText');
const transferSelect = document.getElementById('transferSelect');

let allBrokers = [];
// null while adding a new broker, the broker's id while editing
let editingBrokerId = null;
let deletingBroker = null;

const serverErrors = {
    'Email already exists': 'A broker with this email already exists',
    'Invalid password': 'Password must be 8 to 72 characters long',
    'Invalid email': 'Invalid email',
    'Invalid phone number': 'Invalid phone number',
    'Invalid name': 'Invalid name (up to 15 characters)',
    'Invalid surname': 'Invalid surname (up to 15 characters)',
};

//FORMATTING
function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDate(dateString) {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString('ru-RU', {
        day: '2-digit', month: '2-digit', year: '2-digit',
        hour: '2-digit', minute: '2-digit'
    });
}

function formatPrice(price) {
    return Number(price || 0).toLocaleString('ru-RU');
}

//API
async function api(url, options = {}) {
    const response = await fetch(url, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        ...options
    });

    // Token expired or the session isn't a super admin's any more
    if (response.status === 401 || response.status === 403) {
        window.location.href = '../login/login.html';
        throw new Error('Unauthorized');
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.message || 'Server error');
    }
    return data;
}

//PROFILE
async function loadProfile() {
    try {
        const admin = await api('/api/admins');
        const profileCard = document.createElement('div');
        profileCard.innerHTML = `<strong>${escapeHTML(admin.name)} ${escapeHTML(admin.surname)}</strong> - Super admin`;
        document.querySelector('.user-profile').appendChild(profileCard);
    } catch (error) {
        console.error('Authorization error occurred:', error);
    }
}

//OVERVIEW
async function loadOverview() {
    try {
        const overview = await api('/api/superadmin/overview');
        document.getElementById('kpiBrokers').textContent = overview.brokers_total;
        document.getElementById('kpiBrokersActive').textContent = `Active: ${overview.brokers_active}`;
        document.getElementById('kpiCompanies').textContent = overview.active_companies;
        document.getElementById('kpiClientsNew').textContent = overview.clients_new;
        document.getElementById('kpiVolume').textContent = `${formatPrice(overview.sales_volume)} KZT`;
    } catch (error) {
        console.error("❌ Failed to load overview:", error);
    }
}

//BROKERS TABLE
function drawZeroBrokers(text) {
    brokersTable.innerHTML = `<tr class="empty-row"><td colspan="10">${escapeHTML(text)}</td></tr>`;
}

function drawBrokers(brokers) {
    brokersTable.innerHTML = '';

    brokers.forEach(broker => {
        const row = document.createElement('tr');
        row.dataset.id = broker.id;
        if (!broker.is_active) row.classList.add('is-blocked');

        const statusClass = broker.is_active ? 'active' : 'blocked';
        const statusText = broker.is_active ? 'Active' : 'Blocked';
        const lockIcon = broker.is_active ? 'fa-lock' : 'fa-lock-open';
        const lockTitle = broker.is_active ? 'Block' : 'Unblock';

        row.innerHTML = `
            <td>
                <div class="broker-name">${escapeHTML(broker.name)} ${escapeHTML(broker.surname)}</div>
                <div class="broker-email">${escapeHTML(broker.email)}</div>
            </td>
            <td class="cell-number">${escapeHTML(broker.phone_number)}</td>
            <td>${escapeHTML(broker.active_companies)}</td>
            <td>${escapeHTML(broker.sold_companies)}</td>
            <td class="cell-number">${formatPrice(broker.sales_volume)}</td>
            <td>${escapeHTML(broker.clients_new)} / ${escapeHTML(broker.clients_total)}</td>
            <td>${escapeHTML(broker.sellers_total)}</td>
            <td class="cell-number">${formatDate(broker.last_login_at)}</td>
            <td>
                <span class="status-badge ${statusClass}"><span class="status-dot"></span>${statusText}</span>
            </td>
            <td>
                <div class="row-actions">
                    <button class="btn-icon" data-action="open" title="Open broker account" ${broker.is_active ? '' : 'disabled'}><i class="fas fa-right-to-bracket"></i></button>
                    <button class="btn-icon" data-action="edit" title="Edit details"><i class="fas fa-pen"></i></button>
                    <button class="btn-icon" data-action="toggle" title="${lockTitle}"><i class="fas ${lockIcon}"></i></button>
                    <button class="btn-icon danger" data-action="delete" title="Delete broker"><i class="fas fa-trash-alt"></i></button>
                </div>
            </td>
        `;

        row.querySelector('[data-action="open"]').addEventListener('click', () => openBrokerAccount(broker));
        row.querySelector('[data-action="edit"]').addEventListener('click', () => openBrokerModal(broker));
        row.querySelector('[data-action="toggle"]').addEventListener('click', () => toggleBroker(broker));
        row.querySelector('[data-action="delete"]').addEventListener('click', () => openDeleteModal(broker));

        brokersTable.appendChild(row);
    });
}

function applyFilters() {
    const searchTerm = searchInput.value.toLowerCase().trim();
    const statusValue = statusFilter.value;

    const filtered = allBrokers.filter(broker => {
        const matchesStatus = statusValue === 'all'
            || (statusValue === 'active' && broker.is_active)
            || (statusValue === 'blocked' && !broker.is_active);

        const haystack = [broker.name, broker.surname, broker.email, broker.phone_number]
            .map(value => String(value || '').toLowerCase())
            .join(' ');

        return matchesStatus && haystack.includes(searchTerm);
    });

    if (filtered.length > 0) {
        drawBrokers(filtered);
    } else {
        drawZeroBrokers(allBrokers.length === 0 ? 'No brokers' : 'No matching brokers found');
    }
}

searchInput.addEventListener('input', applyFilters);
statusFilter.addEventListener('change', applyFilters);

async function loadBrokers() {
    try {
        allBrokers = await api('/api/superadmin/brokers');
        applyFilters();
    } catch (error) {
        console.error("❌ Failed to load brokers:", error);
        drawZeroBrokers('Failed to load brokers');
    }
}

async function reloadAll() {
    await Promise.all([loadBrokers(), loadOverview()]);
}

//MODALS
function closeModal(modal) {
    modal.classList.remove('active');
}

document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => closeModal(modal)));
    modal.addEventListener('click', (event) => {
        if (event.target === modal) closeModal(modal);
    });
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(closeModal);
    }
});

//ADD / EDIT
function openBrokerModal(broker = null) {
    editingBrokerId = broker ? broker.id : null;
    brokerModalTitle.textContent = broker ? 'Edit broker details' : 'New broker';

    Object.entries(brokerFields).forEach(([key, input]) => {
        input.value = broker ? broker[key] : '';
    });
    passwordInput.value = '';
    passwordInput.required = !broker;
    passwordHint.textContent = broker
        ? 'Leave empty to keep the current password. New password must be at least 8 characters'
        : 'At least 8 characters';

    brokerModal.classList.add('active');
    brokerFields.name.focus();
}

document.getElementById('addBrokerBtn').addEventListener('click', () => openBrokerModal());

brokerForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const body = {};
    Object.entries(brokerFields).forEach(([key, input]) => {
        body[key] = input.value.trim();
    });
    if (passwordInput.value) body.password = passwordInput.value;

    const isNew = editingBrokerId === null;
    try {
        await api(isNew ? '/api/superadmin/brokers' : `/api/superadmin/brokers/${editingBrokerId}`, {
            method: isNew ? 'POST' : 'PUT',
            body: JSON.stringify(body)
        });
        closeModal(brokerModal);
        await reloadAll();
    } catch (error) {
        console.error("❌ Error saving broker:", error);
        alert(serverErrors[error.message] || 'Failed to save broker');
    }
});

//BLOCK / UNBLOCK
async function toggleBroker(broker) {
    const question = broker.is_active
        ? `Block broker ${broker.name} ${broker.surname}? They will not be able to log in, and their companies will disappear from the site.`
        : `Unblock broker ${broker.name} ${broker.surname}?`;
    if (!confirm(question)) return;

    try {
        await api(`/api/superadmin/brokers/${broker.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ is_active: !broker.is_active })
        });
        await reloadAll();
    } catch (error) {
        console.error("❌ Error changing broker status:", error);
        alert('Failed to change broker status');
    }
}

//DELETE
function openDeleteModal(broker) {
    deletingBroker = broker;
    deleteText.innerHTML = `
        Broker <strong>${escapeHTML(broker.name)} ${escapeHTML(broker.surname)}</strong> will be deleted.
        Companies on sale: ${escapeHTML(broker.active_companies)}, requests: ${escapeHTML(broker.clients_total)},
        sellers: ${escapeHTML(broker.sellers_total)}.
    `;

    const others = allBrokers.filter(b => b.id !== broker.id);
    transferSelect.innerHTML = others
        .map(b => `<option value="${b.id}">${escapeHTML(b.name)} ${escapeHTML(b.surname)}${b.is_active ? '' : ' (blocked)'}</option>`)
        .join('');

    // Nobody to transfer to: only full deletion is possible
    const transferRadio = deleteForm.querySelector('input[value="transfer"]');
    const deleteRadio = deleteForm.querySelector('input[value="delete"]');
    transferRadio.disabled = others.length === 0;
    (others.length > 0 ? transferRadio : deleteRadio).checked = true;
    syncTransferSelect();

    deleteModal.classList.add('active');
}

function syncTransferSelect() {
    const mode = deleteForm.querySelector('input[name="deleteMode"]:checked').value;
    transferSelect.disabled = mode !== 'transfer';
}

deleteForm.querySelectorAll('input[name="deleteMode"]').forEach(radio => {
    radio.addEventListener('change', syncTransferSelect);
});

deleteForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!deletingBroker) return;

    const mode = deleteForm.querySelector('input[name="deleteMode"]:checked').value;
    if (mode === 'delete' && !confirm('All of the broker\'s companies, requests and sellers will be permanently deleted. Continue?')) {
        return;
    }

    try {
        await api(`/api/superadmin/brokers/${deletingBroker.id}`, {
            method: 'DELETE',
            body: JSON.stringify(mode === 'transfer' ? { transfer_to: Number(transferSelect.value) } : {})
        });
        closeModal(deleteModal);
        deletingBroker = null;
        await reloadAll();
    } catch (error) {
        console.error("❌ Error deleting broker:", error);
        alert('Failed to delete broker');
    }
});

//OPEN BROKER ACCOUNT
async function openBrokerAccount(broker) {
    try {
        await api(`/api/superadmin/brokers/${broker.id}/impersonate`, { method: 'POST' });
        window.location.href = '../companies/companies.html';
    } catch (error) {
        console.error("❌ Error opening broker account:", error);
        alert('Failed to open broker account');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadProfile();
    reloadAll();
});
