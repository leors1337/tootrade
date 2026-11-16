//DECLARATIONS
const crmtable = document.getElementById('crm-table');
let allSellers = [];
const searchInput = document.querySelector('.search-box input');
const statusFilter = document.querySelector('.status-filter');

const statusNames = {
    'active': 'В продаже',
    'sold': 'Успешная сделка',
    'unsold': 'Отказ',
};

//FORMATTING
function escapeHTML(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: '2-digit', month: '2-digit', year: '2-digit',
        hour: '2-digit', minute: '2-digit'
    });
}

//STARTING FUNCTIONS
function drawZeroSellers() {
    crmtable.innerHTML = ''
    const zeroSellers = document.createElement('div');
    zeroSellers.className = 'zero-sellers';
    zeroSellers.innerHTML = `<strong>Нет продавцов</strong>`;
    crmtable.appendChild(zeroSellers);
    return;
}

function formatPrice(price) {
    if (!price) return '0';
    return Number(price).toLocaleString('ru-RU');
}

function applyFilters() {
    if (!allSellers || allSellers.length === 0) return;

    const searchTerm = searchInput.value.toLowerCase().trim();
    const statusValue = statusFilter.value;

    const filteredSellers = allSellers.filter(seller => {
        const matchesStatus = (statusValue === 'all') || (seller.status === statusValue);

        const sellerDate = seller.created_at ? formatDate(seller.created_at).toLowerCase() : '';
        const sellerName = seller.name ? seller.name.toLowerCase() : '';
        const sellerSurname = seller.surname ? seller.surname.toLowerCase() : '';
        const sellerPhone = seller.phone_number ? String(seller.phone_number).toLowerCase() : '';
        const sellerTitle = seller.title ? seller.title.toLowerCase() : '';
        const sellerPrice = seller.price ? String(seller.price) : '';


        const matchesSearch = sellerDate.includes(searchTerm) ||
            sellerName.includes(searchTerm) ||
            sellerSurname.includes(searchTerm) ||
            sellerPhone.includes(searchTerm) ||
            sellerTitle.includes(searchTerm) ||
            sellerPrice.includes(searchTerm);

        return matchesStatus && matchesSearch;
    });

    if (filteredSellers.length > 0) {
        drawSellers(filteredSellers);
    } else {
        drawZeroSellers("Подходящие продавцы не найдены");
    }
}

if (searchInput) {
    searchInput.addEventListener('input', applyFilters);
}
if (statusFilter) {
    statusFilter.addEventListener('change', applyFilters);
}

async function deleteSeller(sellerId, rowElement) {
    try {
        // Your fetch request:
        const response = await fetch('/api/admin/sellers/delete', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ sellerId: sellerId })
        });

        if (!response.ok) {
            throw new Error('Server error');
        }

        const result = await response.json();
        console.log('✅ Server response:', result);
        rowElement.remove();

        allSellers = allSellers.filter(seller => seller.id !== sellerId);
        if (allSellers.length === 0) drawZeroSellers();
    } catch (error) {
        console.error("❌ Error:", error);
        alert('Вы не можете удалить продавца, пока к нему привязана компания');
    }
}

async function drawSellers(sellers) {
    if (!crmtable) return;
    crmtable.innerHTML = ``

    sellers.forEach(seller => {
        const row = document.createElement('tr');
        const price = formatPrice(seller.price);
        row.dataset.id = seller.id;
        let hrefHtml;

        if (seller.status === "active") {
            hrefHtml = "../companies/companies.html?openCompany=" + seller.company_id;
        } else {
            hrefHtml = "../archive/archive.html?openCompany=" + seller.company_id;
        }

        if (!seller.status) {
            seller.status = 'unsold';
        }

        row.innerHTML = `
            <td>${formatDate(seller.created_at)}</td>
            <td>${escapeHTML(seller.name)} ${escapeHTML(seller.surname)}</td>
            <td class="contact-cell">${escapeHTML(seller.phone_number)} <i class="fas fa-phone-alt text-gray"></i></td>
            <td><a href=${hrefHtml} class="company-link">${escapeHTML(seller.title)} (цена: ${price} KZT)</a></td>
            <td>
                <div class="status-header status-${escapeHTML(seller.status)}">
                    <div class="status-dot"></div>
                    <span class="status-text">${statusNames[seller.status] || 'В продаже'}</span>
                </div>
            </td>
            <td class="notes-cell">
                <button class="open-notes-btn">
                    Заметки <i class="far fa-file-alt"></i>
                </button>
                <div class="notes-popover" data-id="${seller.id}">
                        <div class="notes-header">
                            <h3>Заметки продавца</h3>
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
            <td><button class="btn-delete-row" title="Удалить продавца"><i class="fas fa-trash-alt"></i></button></td>
        `;
        crmtable.appendChild(row);
        setupRowNoteLogic(row, seller);

        const deleteRowBtn = row.querySelector('.btn-delete-row');
        deleteRowBtn.addEventListener('click', () => {
            if(confirm(`Вы уверены, что хотите удалить продавца?`)) {
                deleteSeller(seller.id, row);
            }
        });
    });
}

function setupRowNoteLogic(row, seller) {
    const openNoteBtn = row.querySelector('.open-notes-btn');
    const notesPopover = row.querySelector('.notes-popover');
    const closeNoteBtn = notesPopover.querySelector('.close-notes-btn');
    const saveNoteBtn = notesPopover.querySelector('.save-note-btn');
    const noteInput = notesPopover.querySelector('.textarea');
    const timelineContainer = notesPopover.querySelector('.timeline-container');

    if (!seller.notes) {
        seller.notes = [];
    }

    function renderTimeline() {
        const finalHTML = seller.notes.map(note => {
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

        seller.notes.push({ time: timeString, note: noteText });

        renderTimeline();
        noteInput.value = '';

        const noteBody = {
            note: noteText,
            time: timeString
        }

        const sellerId = seller.id;
        try {
            const response = await fetch('/api/admin/sellers/note-add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({noteBody, sellerId: sellerId})
            });

            if (!response.ok) {
                throw new Error('Error saving note');
            }

            const result = await response.json();
            console.log('✅ Server response:', result);

            const sellerIndex = allSellers.findIndex(s => s.id === sellerId);
            if (sellerIndex !== -1) {
                allSellers[sellerIndex].notes = seller.notes;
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

async function loadSellers() {
    try {
        const response = await fetch(`/api/admin/crm/sellers`, {
            credentials: 'include'
        });

        if (!response.ok) {
            throw new Error('Error loading data');
        }
        const sellers = await response.json();
        if (response.status === 204) {
            return [];
        }
        console.log("📥 Received sellers:", sellers);
        return sellers;
    } catch (error) {
        console.error("❌ Failed to load sellers:", error);
    }
}

async function loadContent() {
    const sellers = await loadSellers();
    if (sellers && sellers.length > 0) {
        allSellers = sellers;
        drawSellers(sellers);
    } else {
        allSellers = [];
        drawZeroSellers();
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    loadProfile();
    loadContent();
});