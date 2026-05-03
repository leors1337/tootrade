document.addEventListener('DOMContentLoaded', () => {
    // Эта функция будет вызвана при загрузке страницы
    loadPublicCompanies();
});
const container = document.getElementById('companies-grid');
function renderZeroCompanies() {
    container.innerHTML = ''
    const zeroComp = document.createElement('div');
    zeroComp.innerHTML = `<strong>Компании отсутствуют</strong>`;
    container.appendChild(zeroComp);
    return;
}

// Асинхронная функция для получения данных с сервера
async function loadPublicCompanies() {
    try {
        const response = await fetch('/api/client/companies');
        if (!response.ok) {
            throw new Error('Ошибка загрузки данных');
        }

        const companies = await response.json();

        console.log("📥 Полученные компании:", companies);
        renderCompanies(companies);
    } catch (error) {
        console.error("Ошибка:", error);
        document.getElementById('companies-grid').innerHTML = '<p style="color:red;">Не удалось загрузить каталог. Попробуйте позже.</p>';
    }
}

let selectedCompanyId = null;
let selectedCompanyOwnerId = null;
// Функция для отрисовки карточек (пока пустая, ждет реальных данных)
function renderCompanies(companies) {
    if (!container) return;
    // Очищаем контейнер перед загрузкой(чтобы не дублировать)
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

        // 4. Создаем саму карточку и вставляем в нее наши собранные данные
        const card = document.createElement('div');
        card.className = 'company-card';
        card.style = "cursor : pointer;";
        card.dataset.id = company.id;
        card.innerHTML = `
        <div class="card-title">${company.title}</div>
        <div class="card-meta">
            <b>👤Продавец:</b> ${company.name || '-'}<br>
            <b>Телефон:</b> ${company.phone_number}<br>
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
        
        <button class="btn btn-green">Оставить заявку</button>
      `;
        //Иницилиазируем кнопку для заявки
        const requestBtn = card.querySelector('.btn-green');
        requestBtn.addEventListener('click', (e) => {
            e.preventDefault();
            selectedCompanyId = company.id;
            selectedCompanyOwnerId = company.admin_id;
            modal.classList.add('active')
        });

        // Добавляем готовую карточку в сетку
        container.appendChild(card);
    });
}

// --- МОДАЛЬНОЕ ОКНО ДЛЯ ЗАЯВКИ ---
const modal = document.getElementById('keepRequestModal');
const form = document.getElementById('keepRequestForm');
const client_name = document.getElementById('clientName');
const modal_footer = document.getElementById('modalFooter');
const errorLabel = document.createElement('div');
errorLabel.style = 'color:red; position: absolute; left: 5px; font-size: 15px';
errorLabel.innerHTML = `<span>Заполните данные!</span>`;

//Закрытие модального окна
function closeModal() {
    if(modal) modal.classList.remove('active');
    if(form) {
        form.reset();
    }
}
function clearModalErrors() {
    client_name.classList.remove('error');
    phoneInput.classList.remove('error');
    errorLabel.remove();
}

const closeModalIcon = document.getElementById('closeRequestModal');
if (closeModalIcon) closeModalIcon.addEventListener('click', ()=>{
    closeModal();
    clearModalErrors();
});

const cancelModalBtn = document.getElementById('cancelModalBtn');
if (cancelModalBtn) cancelModalBtn.addEventListener('click', ()=>{
    closeModal();
    clearModalErrors();
});

//Success Message
const successMessage = document.getElementById('successMessage');
const closeSuccessMessage = document.getElementById('closeSuccessMessage');
const progressBar = document.getElementById('progressBar');

function showSucessMessage() {
    successMessage.classList.add('show');
    setTimeout(() => {
        progressBar.style.width = '0%';
    }, 50);

    setTimeout(()=>{
        if (successMessage.classList.contains('show')) {
            closeSuccessMessage.click();
        }
    }, 3000);
}

closeSuccessMessage.addEventListener('click', ()=>{
    successMessage.classList.remove('show');

    setTimeout(()=>{
        progressBar.style.width = '100%';
    }, 300);
});

const keepRequestBtn = document.getElementById('keepRequestBtn');
if (keepRequestBtn) keepRequestBtn.addEventListener('click', async ()=> {
    //Проверка заполненных данных
    let nameHasError = false;
    let phoneHasError = false;

    client_name.addEventListener('change', ()=>{
        client_name.classList.remove('error');
        nameHasError = false;
    });

    if (client_name.value.trim() === "") {
        client_name.classList.add('error');
        nameHasError = true;
    }
    if (phoneInput.value.indexOf('_') !== -1 || phoneInput.value.trim() === "") {
        phoneInput.classList.add('error');
        phoneHasError = true;
    }

    if (nameHasError || phoneHasError) {
        modal_footer.appendChild(errorLabel);
        return;
    }
    const clientData = {
        name: client_name.value,
        phone_number: phoneInput.value,
        company_id: selectedCompanyId,
        admin_id: selectedCompanyOwnerId,
    };
    try {
        const response = await fetch('/api/client/request', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json' // Говорим серверу, что отправляем JSON
            },
            body: JSON.stringify(clientData)
        });
        if(!response.ok) {
            throw new Error('Ошибка при отправке заявки');
        }
        const result = await response.json();

        console.log("✅ Ответ сервера:", result);
        closeModalIcon.click();
        showSucessMessage();
    } catch (error) {
        console.error("❌ Ошибка сети:", error);
        alert("Не удалось связаться с сервером. Убедитесь, что Backend запущен.");
    }
});

// --- ЛОГИКА ФОРМАТИРОВАНИЯ ---
//Phone number mask
const phoneInput = document.getElementById('clientPhone');
phoneInput.addEventListener('input', (e) => {
    phoneInput.classList.remove('error');
    let cleanedValue = phoneInput.value.replace(/\D/g, '').substring(1);

    let template = '+7(___)-___-__-__';
    let countTemp = 0;

    let formattedNumber = template.replace(/_/g, (match) => {
        if (cleanedValue[countTemp]) {
            let currentDigit = countTemp;
            countTemp += 1;
            return cleanedValue[currentDigit];
        } else {
            return match;
        }
    });
    let cursorPosition;
    if (e.inputType === 'insertText') {
        cursorPosition = formattedNumber.indexOf('_');
    } else {
        cursorPosition = phoneInput.selectionStart;
    }
    phoneInput.value = formattedNumber;
    phoneInput.setSelectionRange(cursorPosition, cursorPosition);
});
//Mask for prices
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

const sidebar = document.querySelector('.sidebar-filters-client');
const toggleBtn = document.getElementById('toggleFiltersBtn');
const closeBtn = document.getElementById('closeFiltersBtn');
const overlay = document.getElementById('filtersOverlay');
document.addEventListener('DOMContentLoaded', () => {
    // Функция переключения
    toggleBtn.addEventListener('click', () => {
        if (window.innerWidth <= 992) {
            // Логика для телефона: выводим поверх
            sidebar.classList.add('open-mobile');
            if(overlay) overlay.classList.add('show');
        } else {
            // Логика для ПК: прячем сбоку
            sidebar.classList.toggle('hidden-desktop');
        }
    });

    // Функция закрытия (для мобилок)
    const closeMobileFilters = () => {
        sidebar.classList.remove('open-mobile');
        if(overlay) overlay.classList.remove('show');
    };

    if(closeBtn) closeBtn.addEventListener('click', closeMobileFilters);
    if(overlay) overlay.addEventListener('click', closeMobileFilters);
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
        const response = await fetch('/api/client/companies/search', {
            method: 'POST', // Метод для отправки новых данных
            headers: {
                'Content-Type': 'application/json' // Говорим серверу, что отправляем JSON
            },
            body: JSON.stringify(filterData) // Превращаем наш объект в текст для пересылки
        });

        if (!response.ok) {
            throw new Error('Ошибка при фильтрации');
        }
        const result = await response.json();
        console.log("✅ Ответ сервера:", result);
        if (response.status === 201) {
            alert('Компании не найдены');
            return renderZeroCompanies();
        }
        // Обновляем страницу
        closeBtn.click();
        renderCompanies(result.companies);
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
    alert('Фильтры сброшены');
    closeBtn.click();
    loadPublicCompanies();
});

