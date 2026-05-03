//DECLARATIONS
const crmtable = document.getElementById('crm-table');
const statusNames = {
    'new': 'Новая заявка',
    'negotiation': 'Переговоры',
    'work': 'Взят в работу',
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
    zeroClients.innerHTML = `<strong>Заявки отсутствуют</strong>`;
    crmtable.appendChild(zeroClients);
    return;
}

function formatPrice(price) {
    if (!price) return '0';
    return Number(price).toLocaleString('ru-RU');
}

async function deleteClient(clientId, rowElement) {
    try {
        // Твой fetch запрос:
        const response = await fetch('/api/admin/clients/delete', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ clientId: clientId })
        });

        if (!response.ok) {
            throw new Error('Ошибка сервера');
        }

        const result = await response.json();
        console.log('✅ Ответ сервера:', result);
        rowElement.remove();
    } catch (error) {
        console.error("❌ Ошибка:", error);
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
        row.innerHTML = `
            <td>${formatDate(client.created_at)}</td>
            <td>${client.name}</td>
            <td class="contact-cell">${client.phone_number} <i class="fas fa-phone-alt text-gray"></i></td>
            <td><a href="#" class="company-link">${client.title} (цена: ${price} тенге)</a></td>
            <td>
                <div class="custom-status-select" data-id="${client.id}" data-value="${client.status}">
                    <div class="status-header status-${client.status}">
                        <div class="status-dot"></div>
                        <span class="status-text">${statusNames[client.status] || 'Новая заявка'}</span>
                        <svg class="status-arrow" width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <div class="status-menu">
                        <div class="status-option" data-value="new"><div class="status-dot dot-new"></div>Новая заявка</div>
                        <div class="status-option" data-value="negotiation"><div class="status-dot dot-negotiation"></div>Переговоры</div>
                        <div class="status-option" data-value="work"><div class="status-dot dot-work"></div>Взят в работу</div>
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
                            <h3>Заметки по клиенту</h3>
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
            if(confirm(`Вы действительно хотите удалить заявку?`)) {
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
                // Твой fetch запрос:
                const response = await fetch('/api/admin/clients/status', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ statusSelect: newValue, clientId: client.id })
                });

                if (!response.ok) {
                    updateVisuals(tempStatusValue, tempStatusText);
                    throw new Error('Ошибка сервера');
                }

                tempStatusValue = newValue;
                tempStatusText = newText;
            } catch (error) {
                console.error("❌ Ошибка:", error);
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
                                <h3>${note.time}</h3>
                                <p>${note.note}</p>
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
                throw new Error('Ошибка при сохранении заметки');
            }

            const result = await response.json();
            console.log('✅ Ответ сервера:', result);
        } catch (error) {
            console.error("❌ Ошибка сети:", error);
            alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
        }
    });
}

async function loadProfile() {
    try {
        const responseProfile = await fetch('/api/admins', {
            method: 'GET',
            credentials: 'include'
        });

        //Проверка на токен
        if (responseProfile.status === 401) {
            window.location.href = '../login/login.html';
            return;
        }

        if (!responseProfile.ok) {
            throw new Error('Ошибка при загрузке профиля');
        }

        const admin = await responseProfile.json();
        console.log("👤Авторизованный пользователь:", admin.name, admin.surname);
        const profileCard = document.createElement('div')
        profileCard.style = 'cursor: pointer';
        profileCard.innerHTML = `<strong>${admin.name} ${admin.surname}</strong> - Система брокера ТОО`;

        const headerElement = document.querySelector('.user-profile');
        if (headerElement) {
            headerElement.appendChild(profileCard);
        }
    } catch (error) {
        console.error('Возникла ошибка авторизации:', error);
    }
}

async function loadClients() {
    try {
        const response = await fetch('/api/admin/crm/clients', { credentials: 'include' });

        if (!response.ok) {
            throw new Error('Ошибка при загрузке данных');
        }
        const clients = await response.json();
        if (response.status === 204) {
            return undefined;
        }
        console.log("📥 Полученные клиенты:", clients);
        return clients;
    } catch (error) {
        console.error("❌ Не удалось загрузить клиентов:", error);
    }
}

async function loadContent() {
    const clients = await loadClients();
    if (clients) {
        const clients = await loadClients();
        drawClients(clients);
    } else {
        drawZeroClients();
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    loadProfile();
    loadContent();
});