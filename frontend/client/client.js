ymaps.ready(init);
function init(){
    var officeCoords = [43.247408, 76.868282];

    var myMap = new ymaps.Map("yandexMap", {
        center: officeCoords,
        zoom: 16,
        controls: ['zoomControl']
    });

    var myPlacemark = new ymaps.Placemark(officeCoords, {
        hintContent: 'tootrade.kz office',
        balloonContent: 'Amanat rent BC, 3rd floor, office 9'
    }, {
        preset: 'islands#blueDotIcon'
    });

    myMap.geoObjects.add(myPlacemark);
}

// Dictionaries for mapping
const regionNames = {
    almaty: "Almaty", astana: "Astana", shymkent: "Shymkent", abai_region: "Abai region",
    akmola_region: "Akmola region", aktobe_region: "Aktobe region", almaty_region: "Almaty region",
    atyrau_region: "Atyrau region", east_kazakhstan_region: "East Kazakhstan region",
    zhambyl_region: "Zhambyl region", zhetysu_region: "Zhetysu region", west_kazakhstan_region: "West Kazakhstan region",
    karaganda_region: "Karaganda region", kostanay_region: "Kostanay region", kyzylorda_region: "Kyzylorda region",
    mangystau_region: "Mangystau region", pavlodar_region: "Pavlodar region", north_kazakhstan_region: "North Kazakhstan region",
    turkistan_region: "Turkistan region", ulytau_region: "Ulytau region"
};

const activityNames = {
    trade: "Trade", services_and_business: "Services and business", production: "Production",
    professional_activity: "Professional activity", construction: "Construction",
    agriculture: "Agriculture", project_activity: "Project activity"
};

document.addEventListener('DOMContentLoaded', () => {
    // This function will be called on page load
    loadPublicCompanies();
});
const container = document.getElementById('companies-grid');
function renderZeroCompanies() {
    container.innerHTML = ''
    const zeroComp = document.createElement('div');
    zeroComp.className = 'zero-comp';
    zeroComp.innerHTML = `<strong>No companies found</strong>`;
    container.appendChild(zeroComp);
    return;
}

// Asynchronous function to fetch data from the server
async function loadPublicCompanies() {
    try {
        const response = await fetch('/api/client/companies');
        if (!response.ok) {
            throw new Error('Error loading data');
        }

        const companies = await response.json();

        console.log("📥 Received companies:", companies);
        renderCompanies(companies);
    } catch (error) {
        console.error("Error:", error);
        document.getElementById('companies-grid').innerHTML = '<p style="color:red;">Failed to load catalog. Please try again later.</p>';
    }
}

let selectedCompanyId = null;
// Function to render cards
function escapeHTML(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderCompanies(companies) {
    if (!container) return;
    // Clear container before loading (to prevent duplication)
    container.innerHTML = '';

    // Loop through each company from the database
    companies.forEach(company => {
        // 1. Format the price (1200000 -> 1 200 000)
        const formattedPrice = Number(company.price).toLocaleString('ru-RU') + ' KZT';

        let licensesHtml = '';
        if (company.licenses) {
            licensesHtml = `<b>Licenses:</b> ${escapeHTML(company.licenses)}`;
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
            taxesHtml = '<li>No data</li>';
        }
        // 3. Collect the list of finances from the object
        let financesHtml = '';
        if (company.finances && Object.keys(company.finances).length > 0) {
            const financeLabels = {
                sgd: 'SGD',
                pun: 'PUN',
                os: 'OS',
                fot: 'FOT'
            };
            for (const [key, amount] of Object.entries(company.finances)) {
                if (key in financeLabels) {
                    const val = !isNaN(amount) && amount !== "" ? Number(amount).toLocaleString('ru-RU') : amount;
                    // Check whether to add "KZT" or if it's a percentage (PUN)
                    const suffix = (key.includes('pun') || String(amount).includes('%')) ? '%' : ' KZT';
                    financesHtml += `<li>${financeLabels[key]} - ${escapeHTML(val)}${suffix}</li>`;
                }
            }
        } else {
            financesHtml = '<li>No data</li>';
        }

        // Translate region and activity using our dictionaries (fallback to raw value if not found)
        const displayRegion = regionNames[company.region] || company.region || '—';
        const displayActivity = activityNames[company.realactivity] || company.realactivity;

        // 4. Create the card itself and insert our collected data
        const card = document.createElement('div');
        card.className = 'company-card';
        card.style = "cursor : pointer;";
        card.dataset.id = company.id;
        card.innerHTML = `
        <div class="card-title">${escapeHTML(company.title)}</div>
        <div class="card-meta">
            <b>👤Seller:</b> ${escapeHTML(company.name) || '-'}<br>
            <b>Phone:</b> ${escapeHTML(company.phone_number)}<br>
            <b>OKED:</b> ${escapeHTML(company.oked) || '—'}<br>
            <b>Registration:</b> ${escapeHTML(displayRegion)}<br>
            <b>Activity type:</b> ${escapeHTML(displayActivity)}<br>
            <b>Description:</b> ${escapeHTML(company.activity)}<br>
            ${licensesHtml}
        </div>

        <div class="card-section-title">Taxes:</div>
        <ul class="card-list">${taxesHtml}</ul>

        <div class="card-section-title">Financial stability:</div>
        <ul class="card-list">${financesHtml}</ul>

        <div class="card-price">Price ${formattedPrice}</div>
        
        <button class="btn btn-green">Submit request</button>
      `;
        // Initialize the request button
        const requestBtn = card.querySelector('.btn-green');
        requestBtn.addEventListener('click', (e) => {
            e.preventDefault();
            selectedCompanyId = company.id;
            // A logged-in client gets their details filled in
            if (window.prefillRequestForm) window.prefillRequestForm();
            modal.classList.add('active')
        });

        // Add the finished card to the grid
        container.appendChild(card);
    });
}

// --- MODAL WINDOW FOR REQUEST ---
const modal = document.getElementById('keepRequestModal');
const form = document.getElementById('keepRequestForm');
const client_name = document.getElementById('clientName');
const modal_footer = document.getElementById('modalFooter');
const errorLabel = document.createElement('div');
errorLabel.style = 'color:red; position: absolute; left: 5px; font-size: 15px';
errorLabel.innerHTML = `<span>Please fill in the details!</span>`;

// Closing the modal window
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
const successMessageText = document.getElementById('successMessageText');

function showSucessMessage(text = 'Request sent successfully!') {
    successMessageText.textContent = text;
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
    // Validation of entered data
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
        company_id: selectedCompanyId
    };
    try {
        const response = await fetch('/api/client/request', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json' // Telling the server we are sending JSON
            },
            body: JSON.stringify(clientData)
        });
        // A request for this company has already been sent from this IP
        if (response.status === 409) {
            closeModalIcon.click();
            showSucessMessage('Request has already been sent, please wait for us to contact you');
            return;
        }
        if (response.status === 400) {
            alert('Please check that your name and phone number are correct.');
            return;
        }
        if(!response.ok) {
            throw new Error('Error submitting request');
        }
        const result = await response.json();

        console.log("✅ Server response:", result);
        closeModalIcon.click();
        showSucessMessage();
    } catch (error) {
        console.error("❌ Network error:", error);
        alert("Failed to connect to the server. Ensure the Backend is running.");
    }
});

// --- FORMATTING LOGIC ---
//Phone number mask
const phoneInput = document.getElementById('clientPhone');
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
//Mask for prices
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

const sidebar = document.querySelector('.sidebar-filters-client');
const toggleBtn = document.getElementById('toggleFiltersBtn');
const closeBtn = document.getElementById('closeFiltersBtn');
const overlay = document.getElementById('filtersOverlay');
document.addEventListener('DOMContentLoaded', () => {
    // Toggle function
    toggleBtn.addEventListener('click', () => {
        if (window.innerWidth <= 992) {
            // Mobile logic: bring to front
            sidebar.classList.add('open-mobile');
            if(overlay) overlay.classList.add('show');
        } else {
            // PC logic: hide on the side
            sidebar.classList.toggle('hidden-desktop');
        }
    });

    // Close function (for mobile)
    const closeMobileFilters = () => {
        sidebar.classList.remove('open-mobile');
        if(overlay) overlay.classList.remove('show');
    };

    if(closeBtn) closeBtn.addEventListener('click', closeMobileFilters);
    if(overlay) overlay.addEventListener('click', closeMobileFilters);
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
    const selectedRegion = document.getElementById('regionSelect').value;
    const selectedRealActivity = Array.from(document.querySelectorAll('#realActivitySelect input:checked')).map(cb => cb.value);
    const licenseFilter = document.querySelector('.radio-group input:checked').value;

    // 2. Form the final object with all data
    const filterData = {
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
        const response = await fetch('/api/client/companies/search', {
            method: 'POST', // Method to send new data
            headers: {
                'Content-Type': 'application/json' // Telling the server we are sending JSON
            },
            body: JSON.stringify(filterData) // Transforming our object into text to send
        });

        if (!response.ok) {
            throw new Error('Error filtering data');
        }
        const result = await response.json();
        console.log("✅ Server response:", result);
        if (!result.companies || result.companies.length === 0) {
            alert('No companies found');
            return renderZeroCompanies();
        }
        // Update the page
        closeBtn.click();
        renderCompanies(result.companies);
    } catch (error) {
        console.error("❌ Network error:", error);
        alert("Failed to connect to the server. Ensure the Backend is running.");
    }
});

// Button: RESET FILTERS
document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    // Clear all text inputs
    document.querySelectorAll('.sidebar-filters input[type="text"]').forEach(input => input.value = '');
    // Reset city
    document.querySelector('#regionSelect').value = '';
    // Reset checkboxes
    document.querySelectorAll('#realActivitySelect input').forEach(cb => cb.checked = false);
    // Return radio button to default
    document.querySelector('.radio-group input[value="all"]').checked = true;
    // Reset slider
    priceSlider.noUiSlider.reset();
    alert('Filters reset');
    closeBtn.click();
    loadPublicCompanies();
});