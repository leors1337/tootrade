// Dictionaries for mapping
const regionNames = {
    almaty: "Алматы", astana: "Астана", shymkent: "Шымкент", abai_region: "Абайская область",
    akmola_region: "Акмолинская область", aktobe_region: "Актюбинская область", almaty_region: "Алматинская область",
    atyrau_region: "Атырауская область", east_kazakhstan_region: "Восточно-Казахстанская область",
    zhambyl_region: "Жамбылская область", zhetysu_region: "Область Жетісу", west_kazakhstan_region: "Западно-Казахстанская область",
    karaganda_region: "Карагандинская область", kostanay_region: "Костанайская область", kyzylorda_region: "Кызылординская область",
    mangystau_region: "Мангистауская область", pavlodar_region: "Павлодарская область", north_kazakhstan_region: "Северо-Казахстанская область",
    turkistan_region: "Туркестанская область", ulytau_region: "Область Ұлытау"
};

const activityNames = {
    trade: "Торговля", services_and_business: "Услуги и бизнес", production: "Производство",
    professional_activity: "Профессиональная деятельность", construction: "Строительство",
    agriculture: "Сельское хозяйство", project_activity: "Проектная деятельность"
};

const container = document.getElementById('companiesContainer');

//FORMATTING
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: '2-digit', month: '2-digit', year: '2-digit',
        hour: '2-digit', minute: '2-digit'
    });
}

function escapeHTML(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function drawZeroCompanies() {
    container.innerHTML = ''
    const zeroComp = document.createElement('div');
    zeroComp.className = 'zero-comp';
    zeroComp.innerHTML = `<strong>Компании не найдены</strong>`;
    container.appendChild(zeroComp);
    return;
}

// Authorized user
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
// Function to load and render cards
async function loadCompanies() {
    try {
        const response = await fetch('/api/admin/get/companies', {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            throw new Error('Error loading data');
        }
        const companies = await response.json();
        if (response.status === 204) {
            return undefined;
        }
        console.log("📥 Received companies:", companies);
        return companies;
    } catch (error) {
        console.error("❌ Failed to load companies:", error);
    }
}

async function loadClients(companyId = null) {
    try {
        let url = '/api/admin/get/clients';
        if (companyId) {
            url += `?company_id=${companyId}`;
        }

        const response = await fetch(url, {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            throw new Error('Error loading data');
        }
        const clients = await response.json();
        console.log("📥 Received clients:", clients);
        return clients;
    } catch (error) {
        console.error("❌ Failed to load clients:", error);
    }
}

async function loadSellers() {
    try {
        const response = await fetch('/api/admin/get/sellers', {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            throw new Error('Error loading sellers');
        }
        const sellers = await response.json();
        console.log("📥 Received sellers:", sellers);
        return sellers;
    } catch (error) {
        console.error("❌ Failed to load sellers:", error);
    }
}

async function populateSellersSelect(selectId, mode = "modal", selectedSellerId = null) {
    const selectElement = document.getElementById(selectId);
    if (!selectElement) return;

    if (mode === "modal") {
        selectElement.innerHTML = `
            <option value="" disabled ${!selectedSellerId ? 'selected' : ''}>Выберите продавца...</option>
            <option value="new">➕ Создать нового продавца</option>
        `;
    } else if (mode === "filter") {
        selectElement.innerHTML = `
            <option value="all" ${!selectedSellerId || selectedSellerId === 'all' ? 'selected' : ''}>Все продавцы</option>
        `;
    }

    try {
        const sellers = await loadSellers();
        if (sellers) {
            sellers.forEach(seller => {
                const option = document.createElement('option');
                option.value = seller.id;
                option.textContent = `${seller.name} ${seller.surname} ${seller.phone_number}`;

                if (selectedSellerId && seller.id === selectedSellerId) {
                    option.selected = true;
                }

                selectElement.appendChild(option);
            });
        }
    } catch (error) {
        console.error(`❌ Failed to populate sellers:`, error);
    }
}

async function populateClientsSelect(selectId, selectedCompanyId, selectedClientId) {
    const selectElement = document.getElementById(selectId);
    if (!selectElement) return;

    selectElement.innerHTML = `<option value="" disabled selected>Выберите клиента...</option>`;

    try {
        const clients = await loadClients(selectedCompanyId);
        if (clients) {
            clients.forEach(client => {
                const option = document.createElement('option');
                option.value = client.id;
                option.textContent = `${client.name} ${client.phone_number}`;

                if (selectedClientId && client.id === selectedClientId) {
                    option.selected = true;
                }

                selectElement.appendChild(option);
            });
        } else {
            const option = document.createElement('option');
            option.value = "";
            option.disabled = true;
            option.textContent = "Для этой компании клиенты не найдены";
            selectElement.appendChild(option);
        }
    } catch (error) {
        console.error(`❌ Failed to populate clients:`, error);
    }
}

async function loadContent() {
    const companies = await loadCompanies();
    if (companies) {
        const clients = await loadClients();
        const sellers = await loadSellers();
        await populateSellersSelect('filterSellerSelect', 'filter', 'all');
        drawCompanies(companies, clients, sellers);

        const urlParams = new URLSearchParams(window.location.search);
        const openCompanyId = urlParams.get('openCompany');
        if (openCompanyId) {
            const targetCard = document.querySelector(`.company-card[data-id="${openCompanyId}"]`);
            if (targetCard) {
                targetCard.click();
                window.history.replaceState({}, document.title, window.location.pathname);
            }
        }
    } else {
        drawZeroCompanies();
    }
}

// Start loading cards immediately when the page opens
document.addEventListener('DOMContentLoaded', async () => {
    await loadProfile();
    await loadContent();

    //DYNAMIC SELLER FIELDS
    const modalSellerSelect = document.getElementById('modalSellerSelect');
    if (modalSellerSelect) {
        modalSellerSelect.addEventListener('change', async (e) => {
            const sellerId = e.target.value;

            if (sellerId === 'new' || !sellerId) {
                document.getElementById('compSellerName').value = '';
                document.getElementById('compSellerSurname').value = '';
                document.getElementById('compSellerPhone').value = '';
            } else {
                const sellers = await loadSellers();
                const selectedSeller = sellers.find(s => s.id == sellerId);

                if (selectedSeller) {
                    document.getElementById('compSellerName').value = selectedSeller.name;
                    document.getElementById('compSellerSurname').value = selectedSeller.surname;
                    document.getElementById('compSellerPhone').value = selectedSeller.phone_number;
                }
            }
        });
    }
});

function drawCompanies(companies, clients, sellers) {
    if (!container) return;
    // Clear container before loading (to prevent duplication)
    container.innerHTML = '';

    // Loop through each company from the database
    companies.forEach(company => {
        // 1. Format the price (1200000 -> 1 200 000)
        const formattedPrice = Number(company.price).toLocaleString('ru-RU') + ' KZT';

        let licensesHtml = '';
        if (company.licenses) {
            licensesHtml = `<b>Лицензии:</b> ${escapeHTML(company.licenses)}`;
        }

        // 2. Collect the list of taxes from the object
        let taxesHtml = '';
        if (company.taxes && Object.keys(company.taxes).length > 0) {
            for (const [year, amount] of Object.entries(company.taxes)) {
                // If it's a number, format it with spaces
                const val = !isNaN(amount) && amount !== "" ? Number(amount).toLocaleString('ru-RU') : amount;
                taxesHtml += `<li>${escapeHTML(year)} - ${escapeHTML(val)} KZT</li>`;
            }
        } else {
            taxesHtml = '<li>Нет данных</li>';
        }
        // 3. Collect the list of finances from the object
        let financesHtml = '';
        if (company.finances && Object.keys(company.finances).length > 0) {
            const financeLabels = {
                sgd: 'СГД',
                pun: 'ПУН',
                os: 'ОС',
                fot: 'ФОТ'
            };
            for (const [key, amount] of Object.entries(company.finances)) {
                if (key in financeLabels) {
                    const val = !isNaN(amount) && amount !== "" ? Number(amount).toLocaleString('ru-RU') : amount;
                    // Check whether to add "KZT" or if it's a percentage (PUN)
                    const suffix = (key.includes('pun') || String(amount).includes('%')) ? '%' : ' KZT';
                    financesHtml += `<li>${financeLabels[key]} - ${escapeHTML(val)} ${suffix}</li>`;
                }
            }
        } else {
            financesHtml = '<li>Нет данных</li>';
        }

        const companyClients = clients.filter(client => client.company_id === company.id);
        const companySeller = sellers.find(seller => seller.id === company.seller_id);

        const wrapper = document.createElement('div');
        wrapper.className = 'company-wrapper';

        const displayRegion = regionNames[company.region] || company.region || '—';
        const displayActivity = activityNames[company.realactivity] || company.realactivity;

        // 4. Create the card itself and insert our collected data
        const card = document.createElement('div');
        card.className = 'company-card';
        card.dataset.id = company.id;
        card.innerHTML = `
            <div class="card-title">${escapeHTML(company.title)}</div>
            <div class="card-meta">
                <b>Создано:</b> ${formatDate(company.created_at)}<br>
                <b>ОКЭД:</b> ${escapeHTML(company.oked) || '—'}<br>
                <b>Регистрация:</b> ${escapeHTML(displayRegion)}<br>
                <b>Вид деятельности:</b> ${escapeHTML(displayActivity)}<br>
                <b>Описание:</b> ${escapeHTML(company.activity)}<br>
                ${licensesHtml}
            </div>
    
            <div class="card-section-title">Налоги:</div>
            <ul class="card-list">${taxesHtml}</ul>
    
            <div class="card-section-title">Финансовая устойчивость:</div>
            <ul class="card-list">${financesHtml}</ul>
            
            <div class="card-section-title">Продавец компании:</div>
            <div class="card-meta">
                <b>Имя продавца:</b> ${escapeHTML(companySeller.name)}<br>
                <b>Фамилия продавца:</b> ${escapeHTML(companySeller.surname)}<br>
                <b>Телефон продавца:</b> ${escapeHTML(companySeller.phone_number)} <br>
            </div>
    
            <div class="card-price">Цена ${formattedPrice}</div>
        `;

        //BADGE
        const badge = document.createElement('div');
        badge.className = 'requests-badge';
        badge.innerHTML = `
            <span>Заявки: ${companyClients.length}</span>
            <span class="badge-arrow">▲</span>
        `;

        const arrow = badge.querySelector('.badge-arrow');

        badge.addEventListener('click', () => {
            //Closes others opened badges
            const activePopovers = container.querySelectorAll('.clients-popover.active');
            const openArrows = container.querySelectorAll('.badge-arrow.open');

            const isAlreadyOpen = popover.classList.contains('active');

            activePopovers.forEach(activePopover => {
                activePopover.classList.remove('active');

            });
            openArrows.forEach(openArrow => {
                openArrow.classList.remove('open');
            })

            //Opens the popover window
            if (!isAlreadyOpen) {
                arrow.classList.add('open');
                popover.classList.add('active');
            }
        });

        const popover = document.createElement('div');
        popover.className = 'clients-popover';

        const statusNames = {
            'new': 'Новая заявка',
            'negotiation': 'Переговоры',
            'work': 'В работе',
            'success': 'Успешная сделка',
            'denial': 'Отказ'
        };

        if (companyClients.length === 0) {
            popover.innerHTML = `<div class="popover-empty">Пока нет заявок</div>`;
        } else {
            let clientsHtml = companyClients.map(client => `
                <div class="popover-client-item" data-id="${client.id}">
                    <div class="client-info">
                        <b>${escapeHTML(client.name)}</b>
                        <span>${escapeHTML(client.phone_number)}</span>
                    </div>
                    <div class="custom-status-select" data-id="${client.id}" data-value="${escapeHTML(client.status)}">
                        <div class="status-header status-${escapeHTML(client.status)}">
                            <div class="status-dot"></div>
                            <span class="status-text">${statusNames[client.status] || 'Новая заявка'}</span>
                            <svg class="status-arrow" width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        </div>
                        <div class="status-menu">
                            <div class="status-option" data-value="new">
                                <div class="status-dot dot-new"></div>Новая заявка
                            </div>
                            <div class="status-option" data-value="negotiation">
                                <div class="status-dot dot-negotiation"></div>Переговоры
                            </div>
                            <div class="status-option" data-value="work">
                                <div class="status-dot dot-work"></div>В работе
                            </div>
                            <div class="status-option" data-value="success">
                                <div class="status-dot dot-success"></div>Успешная сделка
                            </div>
                            <div class="status-option" data-value="denial">
                                <div class="status-dot dot-denial"></div>Отказ
                            </div>
                        </div>
                    </div>
                    <button class="open-notes-btn" id="openNotesBtn">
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
                </div>
            `).join('');
            popover.innerHTML = clientsHtml;

            const clientBlocks = popover.querySelectorAll('.popover-client-item');

            clientBlocks.forEach(block => {
                const clientId = block.dataset.id;

                const currentClient = companyClients.find(client => client.id == clientId);

                if (!currentClient) return;

                if (!currentClient.notes) {
                    currentClient.notes = [];
                }

                //STATUS (Custom)
                const customDropdowns = block.querySelectorAll('.custom-status-select');

                customDropdowns.forEach((dropdown) => {
                    const header = dropdown.querySelector('.status-header');
                    const headerText = dropdown.querySelector('.status-text');
                    const options = dropdown.querySelectorAll('.status-option');

                    // Function for immediate color and text change
                    function updateVisuals(value, text) {
                        header.className = `status-header status-${value}`;
                        headerText.textContent = text;
                        dropdown.dataset.value = value;
                    }

                    // 1. Set initial value from the database
                    let tempStatusValue = currentClient.status;
                    let tempStatusText = statusNames[currentClient.status];
                    updateVisuals(tempStatusValue, tempStatusText); // Color upon load

                    // 2. Logic for opening/closing on badge click
                    header.addEventListener('click', (e) => {
                        e.stopPropagation(); // Stop click to prevent document.click from firing

                        // Close other selects if they are open
                        document.querySelectorAll('.custom-status-select.active').forEach(d => {
                            if (d !== dropdown) d.classList.remove('active');
                        });

                        dropdown.classList.toggle('active');
                    });

                    // 3. Choosing a new status from the dropdown list
                    options.forEach(option => {
                        option.addEventListener('click', async (e) => {
                            e.stopPropagation();
                            dropdown.classList.remove('active'); // Hide the menu

                            const newValue = option.dataset.value;
                            const newText = option.textContent.trim();

                            // If clicked on the same status — do nothing
                            if (newValue === tempStatusValue) return;

                            // Optimistic UI: instantly change design
                            updateVisuals(newValue, newText);

                            const statusBody = {
                                statusSelect: newValue,
                                clientId: clientId,
                            }

                            try {
                                const response = await fetch('/api/admin/clients/status', {
                                    method: 'PUT',
                                    headers: {
                                        'Content-Type': 'application/json',
                                    },
                                    credentials: 'include',
                                    body: JSON.stringify(statusBody)
                                });

                                if (!response.ok) {
                                    // Rollback on server error
                                    updateVisuals(tempStatusValue, tempStatusText);
                                    throw new Error('Error changing status');
                                }

                                const result = await response.json();
                                console.log('✅ Server response:', result);

                                // Save new data as "successful" for future clicks
                                tempStatusValue = newValue;
                                tempStatusText = newText;
                            } catch (error) {
                                console.error("❌ Network error:", error);
                                // Rollback on network failure
                                updateVisuals(tempStatusValue, tempStatusText);
                                alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
                            }
                        });
                    });
                    // Close all custom selects on click outside of their area
                    document.addEventListener('click', () => {
                        document.querySelectorAll('.custom-status-select.active').forEach(dropdown => {
                            dropdown.classList.remove('active');
                        });
                    });
                });

                //NOTES
                const openNoteBtn = block.querySelector('.open-notes-btn');
                const notesPopover = block.querySelector('.notes-popover');
                const closeNoteBtn = notesPopover.querySelector('.close-notes-btn');
                const saveNoteBtn = notesPopover.querySelector('.save-note-btn');
                const noteInput = notesPopover.querySelector('.textarea');
                const timelineContainer = notesPopover.querySelector('.timeline-container');

                function renderTimeline() {
                    const finalHTML = currentClient.notes.map(note => {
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
                    const activeNotesPopovers = popover.querySelectorAll('.notes-popover.active');
                    const isActiveNotesPopoverOpened = notesPopover.classList.contains('active');

                    activeNotesPopovers.forEach((item) => {
                        item.classList.remove('active');
                    });

                    if (!isActiveNotesPopoverOpened) {
                        notesPopover.classList.add('active');

                        renderTimeline();
                    }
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

                    currentClient.notes.push({ time: timeString, note: noteText });

                    renderTimeline();
                    noteInput.value = '';

                    const noteBody = {
                        note: noteText,
                        time: timeString
                    }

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
                    } catch (error) {
                        console.error("❌ Network error:", error);
                        alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
                    }
                });
            });
        }

        wrapper.appendChild(card);
        wrapper.appendChild(badge);
        wrapper.appendChild(popover);
        // Add the finished card to the grid
        container.appendChild(wrapper);
    });
}

// --- SAFE SIDEBAR LOGIC ---
const toggleBtn = document.getElementById('toggle-btn');
const sidebar = document.getElementById('sidebar');
if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
}

// --- FORMATTING LOGIC ---
function formatKZT(value) {
    let numbers = value.replace(/\D/g, '');
    return numbers.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

// Event delegation for input mask
// Works for static elements AND elements added dynamically (via JS)
document.addEventListener('input', function(e) {
    if (e.target.classList.contains('format-kzt')) {
        e.target.value = formatKZT(e.target.value);
    }
    if (e.target.classList.contains('format-percent')) {
        e.target.value = e.target.value.replace(/[^\d.,]/g, '');
    }
});

//Phone number mask
const phoneInput = document.getElementById('compSellerPhone');
function formatPhoneNumber(value) {
    if (!value) return '';
    let cleanedValue = value.replace(/\D/g, '').substring(1);

    let template = '+7(___)-___-__-__';
    let countTemp = 0;

    return  template.replace(/_/g, (match) => {
        if (cleanedValue[countTemp]) {
            let currentDigit = countTemp;
            countTemp += 1;
            return cleanedValue[currentDigit];
        } else {
            return match;
        }
    });
}
function handlePhoneInput(e) {
    const input = e.target;
    input.classList.remove('error');

    let formattedNumber = formatPhoneNumber(input.value);

    let cursorPosition;
    if (e.inputType === 'insertText') {
        cursorPosition = formattedNumber.indexOf('_');
    } else {
        cursorPosition = input.selectionStart;
    }
    input.value = formattedNumber;
    input.setSelectionRange(cursorPosition, cursorPosition);
}
phoneInput.addEventListener('input', handlePhoneInput);

// --- NOUISLIDER LOGIC (DOUBLE SLIDER) ---
const priceSlider = document.getElementById('filter-price-slider');
const priceMinInput = document.getElementById('filter-price-min');
const priceMaxInput = document.getElementById('filter-price-max');

// 1. Create double slider
noUiSlider.create(priceSlider, {
    start: [0, 200000000], // Starting positions (From and To)
    connect: true,         // Fill the area between sliders
    step: 1000000,          // Scroll step
    range: {
        'min': 0,
        'max': 200000000
    }
});

let isTyping = false; // Our flag

// 1. Control the flag on focus (cursor inside) and blur (cursor outside)
priceMinInput.addEventListener('focus', () => isTyping = true);
priceMinInput.addEventListener('blur', () => isTyping = false);
priceMaxInput.addEventListener('focus', () => isTyping = true);
priceMaxInput.addEventListener('blur', () => isTyping = false);

// 2. Slider updates text ONLY if we are not typing
priceSlider.noUiSlider.on('update', function (values, handle) {
    // values - is an array [min, max], handle - index of the slider (0 or 1)
    if (!isTyping) {
        let value = Math.round(values[handle]);

        if (handle === 0) {
            priceMinInput.value = formatKZT(value.toString());
        } else {
            priceMaxInput.value = formatKZT(value.toString());
        }
    }
});

// 3. Enter text manually -> sliders move
function setSliderHandle(i, value) {
    let r = [null, null];
    r[i] = value;
    priceSlider.noUiSlider.set(r);
}

priceMinInput.addEventListener('input', function () {
    setSliderHandle(0, this.value.replace(/\s/g, ''));
});

priceMaxInput.addEventListener('input', function () {
    setSliderHandle(1, this.value.replace(/\s/g, ''));
});

// Function to clean spaces in integers (KZT): 33 000 -> 33000
function getCleanNumber(inputId) {
    const inputElement = document.getElementById(inputId);
    if (!inputElement || !inputElement.value) return null;
    return parseInt(inputElement.value.replace(/\s/g, ''));
}

// New function for floats (PUN percentages): "5,3" -> 5.3
function getCleanFloat(inputId) {
    const inputElement = document.getElementById(inputId);
    if (!inputElement || !inputElement.value) return null;
    // Replace comma with dot in case user entered fraction with a comma
    return parseFloat(inputElement.value.replace(',', '.'));
}

// Button: APPLY FILTERS
document.getElementById('applyFiltersBtn').addEventListener('click', async () => {
    // 1. Collect checkboxes and radio buttons
    const selectedSeller = document.getElementById('filterSellerSelect').value;
    const selectedRegion = document.getElementById('regionSelect').value;
    const selectedRealActivity = Array.from(document.querySelectorAll('#realActivitySelect input:checked')).map(cb => cb.value);
    const licenseFilter = document.querySelector('.radio-group input:checked').value;

    // 2. Form the final object with all data
    const filterData = {
        seller: selectedSeller,
        region: selectedRegion,
        license: licenseFilter,
        realactivity: selectedRealActivity,

        // Main financial filters (KZT)
        priceMin: getCleanNumber('filter-price-min'),
        priceMax: getCleanNumber('filter-price-max'),
        // Financial stability
        finances: {
            sgdMin: getCleanNumber('filter-sgd-min'), // KZT
            sgdMax: getCleanNumber('filter-sgd-max'),

            punMin: getCleanFloat('filter-pun-min'),  // Percentages (floats)
            punMax: getCleanFloat('filter-pun-max'),

            osMin: getCleanNumber('filter-os-min'),   // KZT
            osMax: getCleanNumber('filter-os-max'),

            fotMin: getCleanNumber('filter-fot-min'), // KZT
            fotMax: getCleanNumber('filter-fot-max')
        }
    };

    try {
        const response = await fetch('/api/admin/companies/search', {
            method: 'POST', // Method to send new data
            headers: {
                'Content-Type': 'application/json' // Telling the server we are sending JSON
            },
            credentials: 'include',
            body: JSON.stringify(filterData) // Transforming our object into text to send
        });

        if (!response.ok) {
            throw new Error('Error filtering data');
        }
        const result = await response.json();
        console.log("✅ Server response:", result);
        if (!result.companies || result.companies.length === 0) {
            return drawZeroCompanies();
        }
        // Update the page
        const clients = await loadClients();
        const sellers = await loadSellers();
        drawCompanies(result.companies, clients, sellers);
    } catch (error) {
        console.error("❌ Network error:", error);
        alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
    }
});

// Button: RESET FILTERS
document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    // Clear all text inputs
    document.querySelectorAll('.sidebar-filters input[type="text"]').forEach(input => input.value = '');
    // Reset city
    document.querySelector('#regionSelect').value = 'all';
    // Reset checkboxes
    document.querySelectorAll('#realActivitySelect input').forEach(cb => cb.checked = false);
    // Return radio button to default
    document.querySelector('.radio-group input[value="all"]').checked = true;
    // Reset slider
    priceSlider.noUiSlider.reset();
    loadContent();
});

// --- ADD COMPANY MODAL WINDOW ---
const modal = document.getElementById('addCompanyModal');
const form = document.getElementById('addCompanyForm');

const openModalBtn = document.querySelector('.page-header-buttons .btn-green');
if (openModalBtn && modal) {
    openModalBtn.addEventListener('click', () => {
        modal.classList.add('active');
        populateSellersSelect('modalSellerSelect', 'modal', null)

        // Resetting the archive/delete company buttons
        resetArchiveMode();
        resetDeleteMode();

    });
}

// Closing the modal window
function closeModal() {
    if(modal) modal.classList.remove('active');
    if(form) {
        form.reset();
        delete form.dataset.editingId;
        delete form.dataset.editingSellerId;
    }
    const taxesContainer = document.getElementById('taxes-container');
    const financesContainer = document.getElementById('finances-container');
    if (taxesContainer) taxesContainer.innerHTML = '';
    if (financesContainer) financesContainer.innerHTML = '';
}

const closeModalIcon = document.getElementById('closeModalIcon');
if (closeModalIcon) closeModalIcon.addEventListener('click', closeModal);

const cancelModalBtn = document.getElementById('cancelModalBtn');
if (cancelModalBtn) cancelModalBtn.addEventListener('click', closeModal);

// --- ARCHIVE COMPANY MODAL WINDOW ---
const archiveModal = document.getElementById('archiveCompanyModal');
const archiveForm = document.getElementById('archiveCompanyForm');
const closeArchiveModalIcon = document.getElementById('closeArchiveModalIcon');
const cancelArchiveModalBtn = document.getElementById('cancelArchiveModalBtn');
const archiveStatusRadios = document.getElementsByName('archiveStatus');
const archiveSoldFields = document.getElementById('archiveSoldFields');
const archiveUnsoldFields = document.getElementById('archiveUnsoldFields');

// Closing archive modal window
function closeArchiveModal() {
    archiveModal.classList.remove('active');
    document.getElementById('archiveCompanyForm').reset();

    archiveSoldFields.style.display = 'block';
    archiveUnsoldFields.style.display = 'none';
}

closeArchiveModalIcon.addEventListener('click', closeArchiveModal);
cancelArchiveModalBtn.addEventListener('click', closeArchiveModal);

archiveStatusRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
        if (e.target.value === 'sold') {
            archiveSoldFields.style.display = 'block';
            archiveUnsoldFields.style.display = 'none';
        } else {
            archiveSoldFields.style.display = 'none';
            archiveUnsoldFields.style.display = 'block';
        }
    });
});

// --- DYNAMIC FIELDS (TAXES) ---
const addTaxBtn = document.getElementById('add-tax-btn');
if (addTaxBtn) {
    addTaxBtn.addEventListener('click', () => {
        const container = document.getElementById('taxes-container');
        const row = document.createElement('div');
        row.style.display = 'flex'; row.style.gap = '10px'; row.style.marginBottom = '10px';

        row.innerHTML = `
          <input type="number" inputmode="numeric" class="dyn-key form-control" placeholder="Год (напр., 2022)" style="width: 30%;">
          <input type="text" inputmode="numeric" class="dyn-value form-control format-kzt" placeholder="Сумма в ₸" style="flex-grow: 1;">
          <button type="button" class="btn btn-red remove-row-btn" style="padding: 8px 12px;"><i class="fas fa-trash"></i></button>
        `;
        row.querySelector('.remove-row-btn').addEventListener('click', () => row.remove());
        container.appendChild(row);
    });
}

// --- DYNAMIC FIELDS (FINANCES WITH SMART FORMATTING) ---
const addFinanceBtn = document.getElementById('add-finance-btn');
if (addFinanceBtn) {
    addFinanceBtn.addEventListener('click', () => {
        const container = document.getElementById('finances-container');
        const row = document.createElement('div');
        row.style.display = 'flex'; row.style.gap = '10px'; row.style.marginBottom = '10px';

        row.innerHTML = `
          <select class="dyn-key form-control" style="width: 30%;">
            <option value="" disabled selected>Показатель</option>
            <option value="sgd">СГД</option>
            <option value="pun">ПУН</option>
            <option value="os">ОС</option>
            <option value="fot">ФОТ</option>
          </select>
          <input type="text" inputmode="numeric" class="dyn-value form-control format-kzt" placeholder="Сумма в ₸" style="flex-grow: 1;" disabled>
          <button type="button" class="btn btn-red remove-row-btn" style="padding: 8px 12px;"><i class="fas fa-trash"></i></button>
        `;

        const selectEl = row.querySelector('.dyn-key');
        const inputEl = row.querySelector('.dyn-value');

        // Logic to change field based on selected indicator
        selectEl.addEventListener('change', function() {
            inputEl.disabled = false; // Unlock field after selecting indicator
            inputEl.value = ''; // Clear field on change

            if (this.value === 'pun') {
                inputEl.classList.remove('format-kzt');
                inputEl.classList.add('format-percent');
                inputEl.setAttribute('inputmode', 'decimal');
                inputEl.placeholder = 'Напр., 5.3 (%)';
            } else {
                inputEl.classList.remove('format-percent');
                inputEl.classList.add('format-kzt');
                inputEl.setAttribute('inputmode', 'numeric');
                inputEl.placeholder = 'Сумма в ₸';
            }
        });

        row.querySelector('.remove-row-btn').addEventListener('click', () => row.remove());
        container.appendChild(row);
    });
}

// Saving the changes of new company
const saveCompanyBtn = document.getElementById('saveCompanyBtn');
if (saveCompanyBtn) {
    saveCompanyBtn.addEventListener('click', async () => {
        let requestUrl;
        let requestMethod;
        let requestSellerUrl;
        const selectedSellerOption = document.getElementById('modalSellerSelect').value;
        if (form.dataset.editingId) {
            console.log('Edit mode: ' + form.dataset.editingId);
            requestUrl = `/api/admin/update/companies/${form.dataset.editingId}`;
            requestMethod = 'PUT';
            if (selectedSellerOption === 'new') {
                requestSellerUrl = null;
            } else {
                requestSellerUrl = `/api/admin/update/sellers/${selectedSellerOption}`;
            }
        } else {
            console.log('Add company mode');
            requestUrl = '/api/admin/add/companies';
            requestMethod = 'POST';
            requestSellerUrl = null;
        }

        function collectDynamicData(containerId) {
            const data = {};
            const rows = document.getElementById(containerId).querySelectorAll('div');
            rows.forEach(row => {
                const key = row.querySelector('.dyn-key').value;
                let val = row.querySelector('.dyn-value').value;
                if (key && val) {
                    if (row.querySelector('.dyn-value').classList.contains('format-kzt')) {
                        val = val.replace(/\s/g, '');
                    }
                    data[key] = val.replace(',', '.');
                }
            });
            return data;
        }

        const priceInput = document.getElementById('compPrice') || document.getElementById('price-container');
        const rawPrice = priceInput ? priceInput.value : '';
        const cleanPrice = rawPrice ? parseInt(rawPrice.replace(/\s/g, '')) : null;

        let licensesValue = document.getElementById('compLicenses').value
        if (licensesValue === '') {
            licensesValue = null;
        }

        const newCompanyData = {
            title: document.getElementById('compTitle').value,
            oked: document.getElementById('compOked').value,
            region: document.getElementById('compRegion').value,
            realactivity: document.getElementById('compRealActivity').value,
            activity: document.getElementById('compActivity').value,
            licenses: licensesValue,
            price: cleanPrice,
            taxes: collectDynamicData('taxes-container'),
            finances: collectDynamicData('finances-container'),
            seller_id: selectedSellerOption === 'new' ? null : selectedSellerOption
        };

        const newSellerData = {
            name: document.getElementById('compSellerName').value,
            surname: document.getElementById('compSellerSurname').value,
            phone_number: document.getElementById('compSellerPhone').value
        }

        if (selectedSellerOption === 'new') {
            newCompanyData.new_seller = newSellerData;
        }

        // Validation block
        const errors = [];

        if (!newCompanyData.title.trim()) errors.push("- Название ТОО");
        if (!newCompanyData.oked.trim()) errors.push("- ОКЭД");
        if (!newCompanyData.region) errors.push("- Регион");
        if (!newCompanyData.realactivity) errors.push("- Вид деятельности");
        if (!newCompanyData.activity.trim()) errors.push("- Описание");
        if (!newCompanyData.price || isNaN(newCompanyData.price)) errors.push("- Цена компании");

        // Sellers validation block
        if (!selectedSellerOption) {
            errors.push("- Выберите продавца или создайте нового");
        } else if (selectedSellerOption === 'new' || requestSellerUrl) {
            if (!newSellerData.name.trim()) errors.push("- Имя продавца");
            if (!newSellerData.surname.trim()) errors.push("- Фамилия продавца");
            if (!newSellerData.phone_number.trim()) errors.push("- Номер телефона продавца");
        }

        if (errors.length > 0) {
            alert("Пожалуйста, заполните следующие поля:\n\n" + errors.join('\n'));
            return;
        }

        console.log("Sending data to server:", newCompanyData);

        // --- NEW DATA SUBMISSION BLOCK (FETCH) ---
        try {
            const response = await fetch(requestUrl, {
                method: requestMethod, // Method to send new data
                headers: {
                    'Content-Type': 'application/json' // Telling the server we are sending JSON
                },
                credentials: 'include',
                body: JSON.stringify(newCompanyData) // Transforming our object into text to send
            });

            // Check if server successfully accepted data (status 200-299)
            if (response.ok) {
                const result = await response.json();

                document.getElementById('compTitle').value = '';
                document.getElementById('compPrice').value = '';
                if (requestSellerUrl) {
                    const responseSeller = await fetch(requestSellerUrl, {
                        method: requestMethod,
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        credentials: 'include',
                        body: JSON.stringify({newSellerData}),
                    });
                    if (!responseSeller.ok) {
                        const errorData = await responseSeller.json();
                        console.error("❌ Server error:", errorData);
                        alert("Сервер вернул ошибку. Проверьте консоль.");
                    }
                }
                console.log("✅ Server response:", result);
                alert("Данные обновлены!");
                // Close the form
                closeModal();
                // Update the page
                loadContent();
            } else {
                const errorData = await response.json();
                console.error("❌ Server error:", errorData);
                alert("Сервер вернул ошибку. Проверьте консоль.");
            }
        } catch (error) {
            console.error("❌ Network error:", error);
            alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
        }
    });
}
// DELETE/ARCHIVE COMPANY BUTTON
let isDeleteMode = false;
let isArchiveMode = false;

const deleteCompanyBtn = document.querySelector('.page-header-buttons .btn-red');
const archiveCompanyBtn = document.querySelector('.page-header-buttons .btn-blue');

function resetDeleteMode() {
    isDeleteMode = false;
    if (deleteCompanyBtn) {
        deleteCompanyBtn.classList.remove('btn-gray-deleteCompany');
        deleteCompanyBtn.classList.add('btn-red');
        deleteCompanyBtn.textContent = 'Удалить компанию';
    }
}

function resetArchiveMode() {
    isArchiveMode = false;
    if (archiveCompanyBtn) {
        archiveCompanyBtn.classList.remove('btn-gray-archiveCompany');
        archiveCompanyBtn.classList.add('btn-blue');
        archiveCompanyBtn.textContent = 'Архивировать компанию';
    }
}

if (deleteCompanyBtn) {
    deleteCompanyBtn.addEventListener('click', () => {
        if (!isDeleteMode) {
            isDeleteMode = true;
            deleteCompanyBtn.textContent = 'Отменить удаление';
            deleteCompanyBtn.classList.remove('btn-red');
            deleteCompanyBtn.classList.add('btn-gray-deleteCompany');

            resetArchiveMode();
        } else {
            resetDeleteMode();
        }
    });
}

if (archiveCompanyBtn) {
    archiveCompanyBtn.addEventListener('click', () => {
        if (!isArchiveMode) {
            isArchiveMode = true;
            archiveCompanyBtn.textContent = 'Отменить архивацию';
            archiveCompanyBtn.classList.remove('btn-blue');
            archiveCompanyBtn.classList.add('btn-gray-archiveCompany');

            resetDeleteMode();
        } else {
            resetArchiveMode();
        }
    });
}

const sendArchiveCompanyBtn = document.getElementById('saveArchiveBtn');
if (sendArchiveCompanyBtn) {
    sendArchiveCompanyBtn.addEventListener('click', async () => {
        const statusElement = document.querySelector('input[name="archiveStatus"]:checked').value;
        const clientElement = document.getElementById('modalClientSelect').value;
        const rawPriceElement = document.getElementById('archiveFinalPrice').value;
        const finalPriceElement = rawPriceElement ? parseInt(rawPriceElement.replace(/\s/g, '')) : null;
        const archiveReasonElement = document.getElementById('archiveReason').value;

        const archiveCompanyData = {
            status: statusElement ? statusElement : null,
            client_id: clientElement ? clientElement : null,
            final_price: finalPriceElement,
            archive_reason: archiveReasonElement ? archiveReasonElement : null,
        }

        //Validation
        if (archiveCompanyData.status === 'sold' && (!archiveCompanyData.client_id || !archiveCompanyData.final_price)) {
            alert("Пожалуйста, заполните все данные.");
            return;
        }
        if (archiveCompanyData.status === 'unsold' && !archiveCompanyData.archive_reason) {
            alert("Пожалуйста, заполните все данные.");
            return;
        }

        console.log("Sending data to server:", archiveCompanyData);
        try {
            const response = await fetch(`/api/admin/companies/archive/${archiveForm.dataset.archivingCompanyId}`,  {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(archiveCompanyData)
            });

            if (response.ok) {
                const result = await response.json();
                console.log(result);
                alert("Компания успешно добавлена в архив");

                closeArchiveModal();
                await loadContent();
                resetArchiveMode();
            } else {
                const errorData = await response.json();
                console.error("❌ Server error:", errorData);
                alert("Сервер вернул ошибку. Проверьте консоль.");
            }
        } catch (error) {
            console.error("❌ Network error:", error);
            alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
        }
    });
}

if (container) {
    container.addEventListener('click', async (event) => {
        const clickedCard = event.target.closest('.company-card');
        if (clickedCard) {
            const companyId = clickedCard.dataset.id;
            // Editing companies
            if (isDeleteMode) {
                // Delete company
                const isConfirmed = confirm('Вы уверены, что хотите удалить эту компанию?');
                if (isConfirmed) {
                    console.log('Deleting company with ID: ', companyId)
                    try {
                        const response = await fetch(`/api/admin/delete/companies/${companyId}`, {
                            method: 'DELETE', // Method to send new data
                            credentials: 'include',
                        });
                        // Check if server successfully accepted data (status 200-299)
                        if (response.ok) {
                            alert("ТОО успешно удалено!");
                            // Update the page
                            await loadContent();
                            deleteCompanyBtn.click();
                        } else {
                            const errorData = await response.json();
                            console.error("❌ Server error:", errorData);
                            alert("Сервер вернул ошибку. Проверьте консоль.");
                        }
                    } catch (error) {
                        console.error("❌ Network error:", error);
                        alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
                    }
                }
            }
            else if (isArchiveMode) {
                archiveModal.classList.add('active');
                archiveForm.dataset.archivingCompanyId = companyId;

                await populateClientsSelect('modalClientSelect', companyId);
                await loadContent();
            }
            else {
                try {
                    const response = await fetch(`/api/admin/get/companies/${companyId}`, {
                        method: 'GET',
                        credentials: 'include',
                    });

                    const responseSellers = await fetch(`/api/admin/get/sellers/${companyId}`, {
                        method: 'GET',
                        credentials: 'include',
                    });

                    if (response.ok) {
                        const companyData = await response.json();
                        let sellersData = await responseSellers.json();
                        modal.classList.add('active');

                        // Populate data
                        document.getElementById('compTitle').value = `${companyData.title}`;
                        document.getElementById('compOked').value = `${companyData.oked}`;
                        document.getElementById('compRegion').value = companyData.region;
                        document.getElementById('compRealActivity').value = companyData.realactivity;
                        document.getElementById('compActivity').value = `${companyData.activity}`;
                        document.getElementById('compSellerName').value = sellersData.name || '';
                        document.getElementById('compSellerSurname').value = sellersData.surname || '';
                        document.getElementById('compSellerPhone').value = sellersData.phone_number || '';

                        await populateSellersSelect('modalSellerSelect', 'modal', companyData.seller_id);

                        if (companyData.licenses === null) {
                            document.getElementById('compLicenses').value = ``;
                        } else {
                            document.getElementById('compLicenses').value = `${companyData.licenses}`;
                        }
                        const taxesContainer = document.getElementById('taxes-container');
                        taxesContainer.innerHTML = '';
                        for (const companyTax in companyData.taxes) {
                            addTaxBtn.click();
                            const taxYear = taxesContainer.lastElementChild.querySelector('.dyn-key');
                            const taxValue = taxesContainer.lastElementChild.querySelector('.dyn-value');
                            taxYear.value = companyTax;
                            taxValue.value = Number(companyData.taxes[companyTax]).toLocaleString('ru-RU');
                        }
                        const financeContainer = document.getElementById('finances-container');
                        financeContainer.innerHTML = '';
                        for (const companyFinance in companyData.finances) {
                            addFinanceBtn.click();
                            const financeKey = financeContainer.lastElementChild.querySelector('.dyn-key');
                            const financeValue = financeContainer.lastElementChild.querySelector('.dyn-value');
                            financeKey.value = companyFinance;
                            if (companyFinance === 'pun') {
                                financeValue.classList.remove('format-kzt');
                                financeValue.classList.add('format-percent');
                                financeValue.setAttribute('inputmode', 'decimal');
                                financeValue.placeholder = 'Напр., 5.3 (%)';
                            }
                            financeValue.disabled = false;
                            financeValue.value = Number(companyData.finances[companyFinance]);
                        }
                        document.getElementById('compPrice').value = `${Number(companyData.price).toLocaleString('ru-RU')}`;

                        // Save ID
                        form.dataset.editingId = companyId;
                        form.dataset.editingSellerId = sellersData.id;
                        await loadContent();
                    } else {
                        const errorData = await response.json();
                        console.error("❌ Server error:", errorData);
                        alert("Сервер вернул ошибку. Проверьте консоль.");
                    }
                } catch (error) {
                    console.error("❌ Network error:", error);
                    alert("Не удалось подключиться к серверу. Убедитесь, что сервер запущен.");
                }
            }
        }
    });
}