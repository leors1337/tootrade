const container = document.getElementById('companiesContainer');
function drawZeroCompanies() {
    container.innerHTML = ''
    const zeroComp = document.createElement('div');
    zeroComp.className = 'zero-comp';
    zeroComp.innerHTML = `<strong>Компании отсутствуют</strong>`;
    container.appendChild(zeroComp);
    return;
}

//Авторизованный пользователь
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
// Функция для загрузки и отрисовки карточек
async function loadCompanies() {
    try {
        const response = await fetch('/api/companies', { credentials: 'include' });

        if (!response.ok) {
            throw new Error('Ошибка при загрузке данных');
        }
        const companies = await response.json();
        if (response.status === 204) {
            return undefined;
        }
        console.log("📥 Полученные компании:", companies);
        return companies;
    } catch (error) {
        console.error("❌ Не удалось загрузить компании:", error);
    }
}

async function loadClients() {
    try {
        const response = await fetch('/api/admin/clients', { credentials: 'include' });

        if (!response.ok) {
            throw new Error('Ошибка при загрузке данных');
        }
        const clients = await response.json();
        console.log("📥 Полученные клиенты:", clients);
        return clients;
    } catch (error) {
        console.error("❌ Не удалось загрузить клиентов:", error);
    }
}

async function loadContent() {
    const companies = await loadCompanies();
    if (companies) {
        const clients = await loadClients();
        drawCompanies(companies, clients);
    } else {
        drawZeroCompanies();
    }
}

// Запускаем загрузку карточек сразу при открытии страницы
document.addEventListener('DOMContentLoaded', async () => {
    loadProfile();
    loadContent();
});

function drawCompanies(companies, clients) {
    if (!container) return;
    // Очищаем контейнер перед загрузкой (чтобы не дублировать)
    container.innerHTML = '';

    // Перебираем каждую компанию из базы
    companies.forEach(company => {
        // 1. Форматируем цену (1200000 -> 1 200 000)
        const formattedPrice = Number(company.price).toLocaleString('ru-RU') + ' тенге';

        let licensesHtml = '';
        if (company.licenses) {
            licensesHtml = `<b>Лицензии:</b> ${company.licenses}`;
        }

        // 2. Собираем список налогов из объекта (taxes)
        let taxesHtml = '';
        if (company.taxes && Object.keys(company.taxes).length > 0) {
            for (const [year, amount] of Object.entries(company.taxes)) {
                // Если это число, форматируем с пробелами
                const val = !isNaN(amount) && amount !== "" ? Number(amount).toLocaleString('ru-RU') : amount;
                taxesHtml += `<li>${year} - ${val} тг</li>`;
            }
        } else {
            taxesHtml = '<li>Нет данных</li>';
        }
        // 3. Собираем список финансов из объекта (finances)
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
                    // Проверяем, нужно ли добавить "тг" или это проценты (ПУН)
                    const suffix = (key.includes('pun') || String(amount).includes('%')) ? '%' : 'тг';
                    financesHtml += `<li>${financeLabels[key]} - ${val} ${suffix}</li>`;
                }
            }
        } else {
            financesHtml = '<li>Нет данных</li>';
        }

        const companyClients = clients.filter(client => client.company_id === company.id);

        const wrapper = document.createElement('div');
        wrapper.className = 'company-wrapper';

        // 4. Создаем саму карточку и вставляем в нее наши собранные данные
        const card = document.createElement('div');
        card.className = 'company-card';
        card.dataset.id = company.id;
        card.innerHTML = `
            <div class="card-title">${company.title}</div>
            <div class="card-meta">
                <b>ОКЭД</b> ${company.oked || '—'}<br>
                <b>Регистрация:</b> ${company.region || '—'}<br>
                <b>Вид деятельности:</b> ${company.realactivity}<br>
                <b>Описание:</b> ${company.activity}<br>
                ${licensesHtml}
            </div>
    
            <div class="card-section-title">Налоги:</div>
            <ul class="card-list">${taxesHtml}</ul>
    
            <div class="card-section-title">Финансовая устойчивость:</div>
            <ul class="card-list">${financesHtml}</ul>
    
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
            'work': 'Взят в работу',
            'success': 'Успешная сделка',
            'denial': 'Отказ'
        };

        if (companyClients.length === 0) {
            popover.innerHTML = `<div class="popover-empty">Пока нет заявок</div>`;
        } else {
            let clientsHtml = companyClients.map(client => `
                <div class="popover-client-item" data-id="${client.id}">
                    <div class="client-info">
                        <b>${client.name}</b>
                        <span>${client.phone_number}</span>
                    </div>
                    <div class="custom-status-select" data-id="${client.id}" data-value="${client.status}">
                        <div class="status-header status-${client.status}">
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
                                <div class="status-dot dot-work"></div>Взят в работу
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

                //STATUS (Кастомный)
                const customDropdowns = block.querySelectorAll('.custom-status-select');

                customDropdowns.forEach((dropdown) => {
                    const header = dropdown.querySelector('.status-header');
                    const headerText = dropdown.querySelector('.status-text');
                    const options = dropdown.querySelectorAll('.status-option');

                    // Функция для мгновенного изменения цвета и текста
                    function updateVisuals(value, text) {
                        header.className = `status-header status-${value}`;
                        headerText.textContent = text;
                        dropdown.dataset.value = value;
                    }

                    // 1. Устанавливаем начальное значение из базы данных
                    let tempStatusValue = currentClient.status;
                    let tempStatusText = statusNames[currentClient.status];
                    updateVisuals(tempStatusValue, tempStatusText); // Красим при загрузке

                    // 2. Логика открытия/закрытия по клику на плашку
                    header.addEventListener('click', (e) => {
                        e.stopPropagation(); // Останавливаем клик, чтобы не сработал document.click

                        // Закрываем другие селекты, если они открыты
                        document.querySelectorAll('.custom-status-select.active').forEach(d => {
                            if (d !== dropdown) d.classList.remove('active');
                        });

                        dropdown.classList.toggle('active');
                    });

                    // 3. Выбор нового статуса из выпадающего списка
                    options.forEach(option => {
                        option.addEventListener('click', async (e) => {
                            e.stopPropagation();
                            dropdown.classList.remove('active'); // Прячем меню

                            const newValue = option.dataset.value;
                            const newText = option.textContent.trim();

                            // Если кликнули на тот же самый статус — ничего не делаем
                            if (newValue === tempStatusValue) return;

                            // Оптимистичный UI: мгновенно меняем дизайн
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
                                    // Откат при ошибке сервера
                                    updateVisuals(tempStatusValue, tempStatusText);
                                    throw new Error('Ошибка при изменении статуса');
                                }

                                const result = await response.json();
                                console.log('✅ Ответ сервера:', result);

                                // Сохраняем новые данные как "успешные" для будущих кликов
                                tempStatusValue = newValue;
                                tempStatusText = newText;
                            } catch (error) {
                                console.error("❌ Ошибка сети:", error);
                                // Откат при падении сети
                                updateVisuals(tempStatusValue, tempStatusText);
                                alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
                            }
                        });
                    });
                    // Закрытие всех кастомных селектов при клике вне их области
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
                                <h3>${note.time}</h3>
                                <p>${note.note}</p>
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
                            throw new Error('Ошибка при сохранении заметки');
                        }

                        const result = await response.json();
                        console.log('✅ Ответ сервера:', result);
                    } catch (error) {
                        console.error("❌ Ошибка сети:", error);
                        alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
                    }
                });
            });
        }

        wrapper.appendChild(card);
        wrapper.appendChild(badge);
        wrapper.appendChild(popover);
        // Добавляем готовую карточку в сетку
        container.appendChild(wrapper);
    });
}

// --- БЕЗОПАСНАЯ ЛОГИКА БОКОВОЙ ПАНЕЛИ ---
const toggleBtn = document.getElementById('toggle-btn');
const sidebar = document.getElementById('sidebar');
if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
}

// --- ЛОГИКА ФОРМАТИРОВАНИЯ ---
function formatKZT(value) {
    let numbers = value.replace(/\D/g, '');
    return numbers.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

// Делегирование событий для маски ввода
// Работает для статических элементов И для элементов, добавленных динамически (через JS)
document.addEventListener('input', function(e) {
    if (e.target.classList.contains('format-kzt')) {
        e.target.value = formatKZT(e.target.value);
    }
    if (e.target.classList.contains('format-percent')) {
        e.target.value = e.target.value.replace(/[^\d.,]/g, '');
    }
});

// --- ЛОГИКА NOUISLIDER (ДВОЙНОЙ ПОЛЗУНОК) ---
const priceSlider = document.getElementById('filter-price-slider');
const priceMinInput = document.getElementById('filter-price-min');
const priceMaxInput = document.getElementById('filter-price-max');

// 1. Создаем двойной слайдер
noUiSlider.create(priceSlider, {
    start: [0, 200000000], // Начальные позиции (От и До)
    connect: true,         // Закрашивать область между ползунками
    step: 1000000,          // Шаг прокрутки
    range: {
        'min': 0,
        'max': 200000000
    }
});

let isTyping = false; // Наш флаг

// 1. Управляем флагом при фокусе (курсор внутри) и потере фокуса (курсор снаружи)
priceMinInput.addEventListener('focus', () => isTyping = true);
priceMinInput.addEventListener('blur', () => isTyping = false);
priceMaxInput.addEventListener('focus', () => isTyping = true);
priceMaxInput.addEventListener('blur', () => isTyping = false);

// 2. Слайдер обновляет текст ТОЛЬКО если мы не печатаем
priceSlider.noUiSlider.on('update', function (values, handle) {
    // values - это массив [min, max], handle - индекс ползунка (0 или 1)
    if (!isTyping) {
        let value = Math.round(values[handle]);

        if (handle === 0) {
            priceMinInput.value = formatKZT(value.toString());
        } else {
            priceMaxInput.value = formatKZT(value.toString());
        }
    }
});

// 3. Вводим текст ручками -> двигаются ползунки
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

// Функция для очистки пробелов в целых числах (тенге): 33 000 -> 33000
function getCleanNumber(inputId) {
    const inputElement = document.getElementById(inputId);
    if (!inputElement || !inputElement.value) return null;
    return parseInt(inputElement.value.replace(/\s/g, ''));
}

// Новая функция для дробных чисел (проценты ПУН): "5,3" -> 5.3
function getCleanFloat(inputId) {
    const inputElement = document.getElementById(inputId);
    if (!inputElement || !inputElement.value) return null;
    // Заменяем запятую на точку на случай, если пользователь ввел дробь через запятую
    return parseFloat(inputElement.value.replace(',', '.'));
}

// Кнопка: ПРИМЕНИТЬ ФИЛЬТРЫ
document.getElementById('applyFiltersBtn').addEventListener('click', async () => {
    // 1. Собираем чекбоксы и радио-кнопки
    const selectedRegion = document.getElementById('regionSelect').value;
    const selectedRealActivity = Array.from(document.querySelectorAll('#realActivitySelect input:checked')).map(cb => cb.value);
    const licenseFilter = document.querySelector('.radio-group input:checked').value;

    // 2. Формируем итоговый объект со всеми данными
    const filterData = {
        region: selectedRegion,
        license: licenseFilter,
        realactivity: selectedRealActivity,

        // Основные финансовые фильтры (Тенге)
        priceMin: getCleanNumber('filter-price-min'),
        priceMax: getCleanNumber('filter-price-max'),
        // Финансовая устойчивость
        finances: {
            sgdMin: getCleanNumber('filter-sgd-min'), // Тенге
            sgdMax: getCleanNumber('filter-sgd-max'),

            punMin: getCleanFloat('filter-pun-min'),  // Проценты (дробные)
            punMax: getCleanFloat('filter-pun-max'),

            osMin: getCleanNumber('filter-os-min'),   // Тенге
            osMax: getCleanNumber('filter-os-max'),

            fotMin: getCleanNumber('filter-fot-min'), // Тенге
            fotMax: getCleanNumber('filter-fot-max')
        }
    };

    try {
        const response = await fetch('/api/companies/search', {
            method: 'POST', // Метод для отправки новых данных
            headers: {
                'Content-Type': 'application/json' // Говорим серверу, что отправляем JSON
            },
            credentials: 'include',
            body: JSON.stringify(filterData) // Превращаем наш объект в текст для пересылки
        });

        if (!response.ok) {
            throw new Error('Ошибка при фильтрации');
        }
        const result = await response.json();
        console.log("✅ Ответ сервера:", result);
        if (response.status === 201) {
            return drawZeroCompanies();
        }
        // Обновляем страницу
        const clients = await loadClients();
        drawCompanies(result.companies, clients);
    } catch (error) {
        console.error("❌ Ошибка сети:", error);
        alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
    }
});

// Кнопка: СБРОСИТЬ ФИЛЬТРЫ
document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    // Очищаем все текстовые инпуты
    document.querySelectorAll('.sidebar-filters input[type="text"]').forEach(input => input.value = '');
    //Возвращаем город
    document.querySelector('#regionSelect').value = '';
    // Сбрасываем чекбоксы
    document.querySelectorAll('#realActivitySelect input').forEach(cb => cb.checked = false);
    // Возвращаем радио-кнопку по умолчанию
    document.querySelector('.radio-group input[value="all"]').checked = true;
    // Сбрасываем ползунок
    priceSlider.noUiSlider.reset();
    loadContent();
});

// --- МОДАЛЬНОЕ ОКНО ДОБАВЛЕНИЯ ---
const modal = document.getElementById('addCompanyModal');
const form = document.getElementById('addCompanyForm');

const openModalBtn = document.querySelector('.page-header-buttons .btn-green');
if (openModalBtn && modal) {
    openModalBtn.addEventListener('click', () => modal.classList.add('active'));
}

//Закрытие модального окна
function closeModal() {
    if(modal) modal.classList.remove('active');
    if(form) {
        form.reset();
        delete form.dataset.editingId;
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

// --- ДИНАМИЧЕСКИЕ ПОЛЯ (НАЛОГИ) ---
const addTaxBtn = document.getElementById('add-tax-btn');
if (addTaxBtn) {
    addTaxBtn.addEventListener('click', () => {
        const container = document.getElementById('taxes-container');
        const row = document.createElement('div');
        row.style.display = 'flex'; row.style.gap = '10px'; row.style.marginBottom = '10px';

        row.innerHTML = `
          <input type="text" inputmode="numeric" class="dyn-key form-control" placeholder="Год (напр. 2022)" style="width: 30%;">
          <input type="text" inputmode="numeric" class="dyn-value form-control format-kzt" placeholder="Сумма в тг" style="flex-grow: 1;">
          <button type="button" class="btn btn-red remove-row-btn" style="padding: 8px 12px;"><i class="fas fa-trash"></i></button>
        `;
        row.querySelector('.remove-row-btn').addEventListener('click', () => row.remove());
        container.appendChild(row);
    });
}

// --- ДИНАМИЧЕСКИЕ ПОЛЯ (ФИНАНСЫ С УМНЫМ ФОРМАТИРОВАНИЕМ) ---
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
          <input type="text" inputmode="numeric" class="dyn-value form-control format-kzt" placeholder="Сумма в тг" style="flex-grow: 1;" disabled>
          <button type="button" class="btn btn-red remove-row-btn" style="padding: 8px 12px;"><i class="fas fa-trash"></i></button>
        `;

        const selectEl = row.querySelector('.dyn-key');
        const inputEl = row.querySelector('.dyn-value');

        // Логика изменения поля в зависимости от выбранного показателя
        selectEl.addEventListener('change', function() {
            inputEl.disabled = false; // Разблокируем поле после выбора показателя
            inputEl.value = ''; // Очищаем поле при смене

            if (this.value === 'pun') {
                inputEl.classList.remove('format-kzt');
                inputEl.classList.add('format-percent');
                inputEl.setAttribute('inputmode', 'decimal');
                inputEl.placeholder = 'Напр. 5.3 (%)';
            } else {
                inputEl.classList.remove('format-percent');
                inputEl.classList.add('format-kzt');
                inputEl.setAttribute('inputmode', 'numeric');
                inputEl.placeholder = 'Сумма в тг';
            }
        });

        row.querySelector('.remove-row-btn').addEventListener('click', () => row.remove());
        container.appendChild(row);
    });
}

// ВАЖНО: добавили слово async перед () =>
const saveCompanyBtn = document.getElementById('saveCompanyBtn');
if (saveCompanyBtn) {
    saveCompanyBtn.addEventListener('click', async () => {
        let requestUrl;
        let requestMethod;
        if (form.dataset.editingId) {
            console.log('Режим изменения: ' + form.dataset.editingId);
            requestUrl = `/api/companies/${form.dataset.editingId}`;
            requestMethod = 'PUT';
        } else {
            console.log('Режим добавления компании');
            requestUrl = '/api/companies';
            requestMethod = 'POST';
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
            finances: collectDynamicData('finances-container')
        };

        console.log("Отправляем данные на сервер:", newCompanyData);

        // --- НОВЫЙ БЛОК ОТПРАВКИ ДАННЫХ (FETCH) ---
        try {
            // Стучимся на наш локальный бэкенд (порт 5000)
            const response = await fetch(requestUrl, {
                method: requestMethod, // Метод для отправки новых данных
                headers: {
                    'Content-Type': 'application/json' // Говорим серверу, что отправляем JSON
                },
                credentials: 'include',
                body: JSON.stringify(newCompanyData) // Превращаем наш объект в текст для пересылки
            });

            // Проверяем, успешно ли сервер принял данные (статус 200-299)
            if (response.ok) {
                const result = await response.json();
                console.log("✅ Ответ сервера:", result);
                alert("Данные изменены!");

                document.getElementById('compTitle').value = '';
                document.getElementById('compPrice').value = '';
                // Закрываем форму
                closeModal();
                // Обновляем страницу
                loadContent();
            } else {
                const errorData = await response.json();
                console.error("❌ Ошибка сервера:", errorData);
                alert("Сервер вернул ошибку. Проверьте консоль.");
            }
        } catch (error) {
            console.error("❌ Ошибка сети:", error);
            alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
        }
    });
}
//Кнопка УДАЛЕНИЯ КОМПАНИИ
let isDeleteMode = false;
const deleteCompanyBtn = document.querySelector('.page-header-buttons .btn-red');
if (deleteCompanyBtn) {
    deleteCompanyBtn.addEventListener('click', () => {
        if (!isDeleteMode) {
            isDeleteMode = true;
            deleteCompanyBtn.textContent = 'Отменить удаление';
            deleteCompanyBtn.classList.remove('btn-red');
            deleteCompanyBtn.classList.add('btn-gray-deleteCompany');
        } else {
            isDeleteMode = false;
            deleteCompanyBtn.classList.remove('btn-gray-deleteCompany');
            deleteCompanyBtn.classList.add('btn-red');
            deleteCompanyBtn.textContent = 'Удалить компанию';
        }
    });
}
if (container) {
    container.addEventListener('click', async (event) => {
        const clickedCard = event.target.closest('.company-card');
        if (clickedCard) {
            const companyId = clickedCard.dataset.id;
            //Изменение компаний
            if (!isDeleteMode) {
                try {
                    const response = await fetch(`/api/companies/${companyId}`, {
                        method: 'GET',
                        credentials: 'include',
                    });
                    if (response.ok) {
                        const companyData = await response.json();
                        modal.classList.add('active');
                        //Заполняем данные
                        document.getElementById('compTitle').value = `${companyData.title}`;
                        document.getElementById('compOked').value = `${companyData.oked}`;
                        document.getElementById('compRegion').value = `${companyData.region}`;
                        document.getElementById('compRealActivity').value = `${companyData.realactivity}`
                        document.getElementById('compActivity').value = `${companyData.activity}`;
                        if (companyData.licenses === null) {
                            document.getElementById('compLicenses').value = ``;
                        } else {
                            document.getElementById('compLicenses').value = `${companyData.licenses}`;
                        }
                        const taxesContainer = document.getElementById('taxes-container');
                        for (const companyTax in companyData.taxes) {
                            addTaxBtn.click();
                            const taxYear = taxesContainer.lastElementChild.querySelector('.dyn-key');
                            const taxValue = taxesContainer.lastElementChild.querySelector('.dyn-value');
                            taxYear.value = companyTax;
                            taxValue.value = Number(companyData.taxes[companyTax]).toLocaleString('ru-RU');
                        }
                        const financeContainer = document.getElementById('finances-container');
                        for (const companyFinance in companyData.finances) {
                            addFinanceBtn.click();
                            const financeKey = financeContainer.lastElementChild.querySelector('.dyn-key');
                            const financeValue = financeContainer.lastElementChild.querySelector('.dyn-value');
                            financeKey.value = companyFinance;
                            if (companyFinance === 'pun') {
                                financeValue.classList.remove('format-kzt');
                                financeValue.classList.add('format-percent');
                                financeValue.setAttribute('inputmode', 'decimal');
                                financeValue.placeholder = 'Напр. 5.3 (%)';
                            }
                            financeValue.disabled = false;
                            financeValue.value = Number(companyData.finances[companyFinance]);
                        }
                        document.getElementById('compPrice').value = `${Number(companyData.price).toLocaleString('ru-RU')}`;

                        //Сохраняем ID
                        form.dataset.editingId = companyId;
                        loadContent();
                    } else {
                        const errorData = await response.json();
                        console.error("❌ Ошибка сервера:", errorData);
                        alert("Сервер вернул ошибку. Проверьте консоль.");
                    }
                } catch (error) {
                    console.error("❌ Ошибка сети:", error);
                    alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
                }
            } else {
                //Удаление компании
                const isConfirmed = confirm('Вы уверены что хотите удалить эту компанию?');
                if (isConfirmed) {
                    console.log('Удаляю компанию с ID: ', companyId)
                    try {
                        // Стучимся на наш локальный бэкенд (порт 5000)
                        const response = await fetch(`/api/companies/${companyId}`, {
                            method: 'DELETE', // Метод для отправки новых данных
                            credentials: 'include',
                        });
                        // Проверяем, успешно ли сервер принял данные (статус 200-299)
                        if (response.ok) {
                            alert("ТОО успешно удалено!");
                            // Обновляем страницу
                            loadContent();
                            deleteCompanyBtn.click();
                        } else {
                            const errorData = await response.json();
                            console.error("❌ Ошибка сервера:", errorData);
                            alert("Сервер вернул ошибку. Проверьте консоль.");
                        }
                    } catch (error) {
                        console.error("❌ Ошибка сети:", error);
                        alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
                    }
                }
            }
        }
    });
}