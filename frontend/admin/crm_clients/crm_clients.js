//DECLARATIONS
const crmtable = document.getElementById('crm-table');
let allClients = [];
const searchInput = document.querySelector('.search-box input');
const statusFilter = document.querySelector('.status-filter');

const statusNames = {
    'new': 'Новая заявка',
    'negotiation': 'Переговоры',
    'work': 'В работе',
    'success': 'Успешная сделка',
    'denial': 'Отказ'
};

//FORMATTING
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: '2-digit', month: '2-digit', year: '2-digit',
        hour: '2-digit', minute: '2-digit'
    });
}

//STARTING FUNCTIONS
function drawZeroClients() {
    crmtable.innerHTML = ''
    const zeroClients = document.createElement('div');
    zeroClients.className = 'zero-clients';
    zeroClients.innerHTML = `<strong>Нет заявок</strong>`;
    crmtable.appendChild(zeroClients);
    return;
}

function formatPrice(price) {
    if (!price) return '0';
    return Number(price).toLocaleString('ru-RU');
}

function escapeHTML(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function applyFilters() {
    if (!allClients || allClients.length === 0) return;

    const searchTerm = searchInput.value.toLowerCase().trim();
    const statusValue = statusFilter.value;

    const filteredClients = allClients.filter(client => {
        const matchesStatus = (statusValue === 'all') || (client.status === statusValue);

        const clientDate = client.created_at ? formatDate(client.created_at) : '';
        const clientName = client.name ? client.name.toLowerCase() : '';
        const clientPhone = client.phone_number ? String(client.phone_number).toLowerCase(): '';
        const clientTitle = client.title ? client.title.toLowerCase() : '';
        const clientPrice = client.price ? String(client.price).toLowerCase() : '';


        const matchesSearch = clientDate.includes(searchTerm) ||
            clientName.includes(searchTerm) ||
            clientPhone.includes(searchTerm) ||
            clientTitle.includes(searchTerm) ||
            clientPrice.includes(searchTerm);

        return matchesStatus && matchesSearch;
    });

    if (filteredClients.length > 0) {
        drawClients(filteredClients);
    } else {
        drawZeroClients("Подходящие заявки не найдены");
    }
}

if (searchInput) {
    searchInput.addEventListener('input', applyFilters);
}
if (statusFilter) {
    statusFilter.addEventListener('change', applyFilters);
}

async function deleteClient(clientId, rowElement) {
    try {
        // Your fetch request:
        const response = await fetch('/api/admin/clients/delete', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ clientId: clientId })
        });

        if (!response.ok) {
            throw new Error('Server error');
        }

        const result = await response.json();
        console.log('✅ Server response:', result);
        rowElement.remove();

        allClients = allClients.filter(client => client.id !== clientId);
        if (allClients.length === 0) drawZeroClients();
    } catch (error) {
        console.error("❌ Error:", error);
        alert("Не удалось удалить заявку.");
    }
}

async function drawClients(clients) {
    if (!crmtable) return;
    crmtable.innerHTML = ``

    clients.forEach(client => {
        const row = document.createElement('tr');
        const price = formatPrice(client.price);
        row.dataset.id = client.id;
        let hrefHtml;

        if (client.company_status === "active") {
            hrefHtml = "../companies/companies.html?openCompany=" + client.company_id;
        } else {
            hrefHtml = "../archive/archive.html?openCompany=" + client.company_id;
        }

        //Clearing potentially dangerous data
        const safeName = escapeHTML(client.name);
        const safePhone = escapeHTML(client.phone_number);
        const safeTitle = escapeHTML(client.title);

        row.innerHTML = `
            <td>${formatDate(client.created_at)}</td>
            <td>${safeName}</td>
            <td class="contact-cell">${safePhone} <i class="fas fa-phone-alt text-gray"></i></td>
            <td><a href=${hrefHtml} class="company-link">${safeTitle} (цена: ${price} KZT)</a></td>
            <td>
                <div class="custom-status-select" data-id="${client.id}" data-value="${escapeHTML(client.status)}">
                    <div class="status-header status-${escapeHTML(client.status)}">
                        <div class="status-dot"></div>
                        <span class="status-text">${statusNames[client.status] || 'Новая заявка'}</span>
                        <svg class="status-arrow" width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <div class="status-menu">
                        <div class="status-option" data-value="new"><div class="status-dot dot-new"></div>Новая заявка</div>
                        <div class="status-option" data-value="negotiation"><div class="status-dot dot-negotiation"></div>Переговоры</div>
                        <div class="status-option" data-value="work"><div class="status-dot dot-work"></div>В работе</div>
                        <div class="status-option" data-value="success"><div class="status-dot dot-success"></div>Успешная сделка</div>
                        <div class="status-option" data-value="denial"><div class="status-dot dot-denial"></div>Отказ</div>
                    </div>
                </div>
            </td>
            <td class="notes-cell">
                <button class="open-notes-btn">
                    Заметки <i class="far fa-file-alt"></i>
                </button>
                <div class="notes-popover" data-id="${client.id}">
                        <div class="notes-header">
                            <h3>Заметки о клиенте</h3>
                            <button class="close-notes-btn">✖️</button> 
                        </div>
                        
                        <div class="timeline-container">
                        </div>
                        
                        <div class="notes-input-area">
                            <textarea class="textarea" placeholder="Введите текст заметки..."></textarea>
                            <button class="save-note-btn">Сохранить</button>
                        </div>
                    </div>
            </td>
            <td><button class="btn-delete-row" title="Удалить заявку"><i class="fas fa-trash-alt"></i></button></td>
        `;
        crmtable.appendChild(row);
        setupRowStatusLogic(row, client);
        setupRowNoteLogic(row, client);

        const deleteRowBtn = row.querySelector('.btn-delete-row');
        deleteRowBtn.addEventListener('click', () => {
            if(confirm(`Вы уверены, что хотите удалить заявку?`)) {
                deleteClient(client.id, row);
            }
        });
    });
}

function setupRowStatusLogic(row, client) {
    const dropdown = row.querySelector('.custom-status-select');
    if (!dropdown) return;

    const header = dropdown.querySelector('.status-header');
    const headerText = dropdown.querySelector('.status-text');
    const options = dropdown.querySelectorAll('.status-option');

    function updateVisuals(value, text) {
        header.className = `status-header status-${value}`;
        headerText.textContent = text;
        dropdown.dataset.value = value;
    }

    let tempStatusValue = client.status;
    let tempStatusText = statusNames[client.status] || 'Новая заявка';
    updateVisuals(tempStatusValue, tempStatusText);

    header.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.custom-status-select.active').forEach(d => {
            if (d !== dropdown) d.classList.remove('active');
        });
        dropdown.classList.toggle('active');
    });

    options.forEach(option => {
        option.addEventListener('click', async (e) => {
            e.stopPropagation();
            dropdown.classList.remove('active');

            const newValue = option.dataset.value;
            const newText = option.textContent.trim();

            if (newValue === tempStatusValue) return;

            updateVisuals(newValue, newText);

            try {
                // Your fetch request:
                const response = await fetch('/api/admin/clients/status', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ statusSelect: newValue, clientId: client.id })
                });

                if (!response.ok) {
                    updateVisuals(tempStatusValue, tempStatusText);
                    throw new Error('Server error');
                }

                tempStatusValue = newValue;
                tempStatusText = newText;

                const clientIndex = allClients.findIndex(c => c.id === client.id);
                if (clientIndex !== -1) {
                    allClients[clientIndex].status = newValue;
                }
            } catch (error) {
                console.error("❌ Error:", error);
                updateVisuals(tempStatusValue, tempStatusText);
                alert("Не удалось сохранить статус.");
            }
        });
    });
    document.addEventListener('click', () => {
        document.querySelectorAll('.custom-status-select.active').forEach(d => d.classList.remove('active'));
    });
}

function setupRowNoteLogic(row, client) {
    const openNoteBtn = row.querySelector('.open-notes-btn');
    const notesPopover = row.querySelector('.notes-popover');
    const closeNoteBtn = notesPopover.querySelector('.close-notes-btn');
    const saveNoteBtn = notesPopover.querySelector('.save-note-btn');
    const noteInput = notesPopover.querySelector('.textarea');
    const timelineContainer = notesPopover.querySelector('.timeline-container');

    if (!client.notes) {
        client.notes = [];
    }

    function renderTimeline() {
        const finalHTML = client.notes.map(note => {
            return `
                        <div class="timeline-item">
                            <div class="timeline-dot"></div>
                            <div class="timeline-content">
                                <h3>${escapeHTML(note.time)}</h3>
                                <p>${escapeHTML(note.note)}</p>
                            </div>
                        </div>
                    `;
        }).join('');
        timelineContainer.innerHTML = finalHTML;
    }
    openNoteBtn.addEventListener('click', () => {
        document.querySelectorAll('.notes-popover.active').forEach(p => {
            if (p !== notesPopover) p.classList.remove('active');
        });
        notesPopover.classList.toggle('active');

        renderTimeline();
    });

    closeNoteBtn.addEventListener('click', () => {
        notesPopover.classList.remove('active');
    });

    saveNoteBtn.addEventListener('click', async () => {
        const noteText = noteInput.value;

        if (noteText.trim() === '') return;

        const now = new Date();
        const timeString = now.toLocaleDateString('ru-RU', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });

        client.notes.push({ time: timeString, note: noteText });

        renderTimeline();
        noteInput.value = '';

        const noteBody = {
            note: noteText,
            time: timeString
        }

        const clientId = client.id;
        try {
            const response = await fetch('/api/admin/clients/note-add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({noteBody, clientId})
            });

            if (!response.ok) {
                throw new Error('Error saving note');
            }

            const result = await response.json();
            console.log('✅ Server response:', result);

            const clientIndex = allClients.findIndex(c => c.id === clientId);
            if (clientIndex !== -1) {
                allClients[clientIndex].notes = client.notes;
            }
        } catch (error) {
            console.error("❌ Network error:", error);
            alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
        }
    });
}

async function loadProfile() {
    try {
        const responseProfile = await fetch('/api/admins', {
            method: 'GET',
            credentials: 'include'
        });

        // Token check
        if (responseProfile.status === 401) {
            window.location.href = '../login/login.html';
            return;
        }

        if (!responseProfile.ok) {
            throw new Error('Error loading profile');
        }

        const admin = await responseProfile.json();
        console.log("👤Authorized user:", admin.name, admin.surname);
        const profileCard = document.createElement('div')
        profileCard.style = 'cursor: pointer';
        profileCard.innerHTML = `<strong>${escapeHTML(admin.name)} ${escapeHTML(admin.surname)}</strong> - Система брокеров ТОО`;

        const headerElement = document.querySelector('.user-profile');
        if (headerElement) {
            headerElement.appendChild(profileCard);
        }
    } catch (error) {
        console.error('Authorization error occurred:', error);
    }
}

async function loadClients() {
    try {
        const response = await fetch('/api/admin/crm/clients', { credentials: 'include' });

        if (!response.ok) {
            throw new Error('Error loading data');
        }
        const clients = await response.json();
        if (response.status === 204) {
            return [];
        }
        console.log("📥 Received clients:", clients);
        return clients;
    } catch (error) {
        console.error("❌ Failed to load clients:", error);
    }
}

async function loadContent() {
    const clients = await loadClients();
    if (clients && clients.length > 0) {
        allClients = clients;
        drawClients(clients);
    } else {
        allClients = [];
        drawZeroClients();
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadProfile();
    await loadContent();
});