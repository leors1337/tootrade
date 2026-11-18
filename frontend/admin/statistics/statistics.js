let salesChartInstance = null;
let winLossChartInstance = null;
let leaderboardChartInstance = null;
let regionChartInstance = null;

const colors = {
    yellow: '#fdd835',
    green: '#4ab73a',
    red: '#e74c3c',
    dark: '#2f3e45',
    gray: '#cfd8dc'
};

function escapeHTML(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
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
        profileCard.innerHTML = `<strong>${escapeHTML(admin.name)} ${escapeHTML(admin.surname)}</strong> - LLC Broker System`;

        const headerElement = document.querySelector('.user-profile');
        if (headerElement) {
            headerElement.appendChild(profileCard);
        }
    } catch (error) {
        console.error('Authorization error occurred:', error);
    }
}

async function loadBrokers() {
    try {
        const response = await fetch('/api/admin/statistics/get-admins', {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            throw new Error('Error loading brokers');
        }

        const brokers = await response.json();
        console.log("📥 Received brokers:", brokers);
        return brokers;
    } catch (error) {
        console.error('Failed to load brokers:', error);
    }
}

const brokerSelectElement = document.getElementById('filterBrokerSelect');
async function populateBrokerSelect() {
    const brokers = await loadBrokers();
    if (brokers && brokers.length > 0) {
        brokers.forEach((broker) => {
            const option = document.createElement('option');
            option.value = broker.id;
            option.textContent = `${broker.name} ${broker.surname}`;
            brokerSelectElement.appendChild(option);
        });
    }
}

// --- COLLECTING FILTERS DATA ---
function getActiveFilters() {
    return {
        period: document.getElementById('periodSelect').value,
        region: document.getElementById('regionSelect').value,
        realactivity: Array.from(document.querySelectorAll('#realActivitySelect input:checked')).map(cb => cb.value),
        broker: document.getElementById('filterBrokerSelect').value
    };
}

// --- REQUEST (API FETCH) ---
async function fetchKPIs(filters) {
    try {
        // Example URL: /api/admin/analytics/kpi?period=this_year&region=almaty
        const queryParams = new URLSearchParams(filters).toString();
        const response = await fetch(`/api/admin/statistics/kpi?${queryParams}`, { credentials: 'include' });
        if (!response.ok) throw new Error('Failed to load KPIs');
        return await response.json();
    } catch (error) {
        console.error(error);
        return null;
    }
}

async function fetchSalesVolume(filters) {
    try {
        const queryParams = new URLSearchParams(filters).toString();
        const response = await fetch(`/api/admin/statistics/sales-volume?${queryParams}`, { credentials: 'include' });
        if (!response.ok) throw new Error('Failed to load Sales Volume');
        return await response.json();
    } catch (error) {
        console.error(error);
        return null;
    }
}

async function fetchWinLoss(filters) {
    try {
        const queryParams = new URLSearchParams(filters).toString();
        const response = await fetch(`/api/admin/statistics/win-loss?${queryParams}`, { credentials: 'include' });
        if (!response.ok) throw new Error('Failed to load Win/Loss');
        return await response.json();
    } catch (error) {
        console.error(error);
        return null;
    }
}

async function fetchLeaderboard(filters) {
    try {
        const queryParams = new URLSearchParams(filters).toString();
        const response = await fetch(`/api/admin/statistics/leaderboard?${queryParams}`, { credentials: 'include' });
        if (!response.ok) throw new Error('Failed to load Leaderboard');
        return await response.json();
    } catch (error) {
        console.error(error);
        return null;
    }
}

async function fetchRegionActivity(filters) {
    try {
        const queryParams = new URLSearchParams(filters).toString();
        const response = await fetch(`/api/admin/statistics/regions?${queryParams}`, { credentials: 'include' });
        if (!response.ok) throw new Error('Failed to load Regions');
        return await response.json();
    } catch (error) {
        console.error(error);
        return null;
    }
}

// --- 3. RENDERING AND UPDATE PAGE ---
function updateKPIUI(data) {
    if (!data) return;

    const kpiCards = document.querySelectorAll('.kpi-card');
    if (kpiCards.length < 3) return;

    const updateCard = (cardIndex, valueText, trendValue, isInverseLogic = false, unit = '%') => {
        const card = kpiCards[cardIndex];
        card.querySelector('.kpi-value').textContent = valueText;

        const trendEl = card.querySelector('.kpi-trend');

        if (!data.trends) {
            trendEl.style.display = 'none';
            return;
        }

        trendEl.style.display = 'block';
        trendEl.className = 'kpi-trend';

        if (trendValue === 0) {
            trendEl.innerHTML = `<i class="fas fa-minus"></i> No change from last year`;
            trendEl.style.color = '#78909c';
            return;
        }

        const isPositiveChange = trendValue > 0;
        const icon = isPositiveChange ? 'fa-arrow-up' : 'fa-arrow-down';
        const sign = isPositiveChange ? '+' : '';

        let colorClass;
        if (isInverseLogic) {
            colorClass = isPositiveChange ? 'negative' : 'positive';
        } else {
            colorClass = isPositiveChange ? 'positive' : 'negative';
        }

        trendEl.classList.add(colorClass);
        trendEl.innerHTML = `<i class="fas ${icon}"></i> ${sign}${trendValue}${unit} from last year`;
    };

    updateCard(0, `${data.totalVolume.toLocaleString('ru-RU')} ₸`, data.trends?.volume);

    updateCard(1, `${data.timeToSell} Days`, data.trends?.time, true, ' days');

    updateCard(2, `${data.winRate}%`, data.trends?.winRate);
}

function renderSalesVolumeChart(data) {
    if (!data) return;

    const ctx = document.getElementById('salesVolumeChart').getContext('2d');

    if (salesChartInstance) salesChartInstance.destroy();

    salesChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.labels,
            datasets: [{
                label: 'Sales Volume (₸)',
                data: data.volumes,
                borderColor: colors.yellow,
                backgroundColor: 'rgba(253, 216, 53, 0.2)',
                borderWidth: 3,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });
}

function renderWinLossChart(data) {
    if (!data) return;
    const ctx = document.getElementById('winLossChart').getContext('2d');
    if (winLossChartInstance) winLossChartInstance.destroy();

    winLossChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Sold Successfully', 'Withdrawn / Cancelled'],
            datasets: [{
                data: [data.sold, data.unsold],
                backgroundColor: [colors.green, colors.red],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '70%',
            plugins: { legend: { position: 'bottom' } }
        }
    });
}

function renderLeaderboardChart(data) {
    if (!data) return;
    // Expected format: { labels: ['John', 'Peter'], volumes: [450, 320] }

    const ctx = document.getElementById('leaderboardChart').getContext('2d');
    if (leaderboardChartInstance) leaderboardChartInstance.destroy();

    leaderboardChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.labels,
            datasets: [{
                label: 'Volume (₸)',
                data: data.volumes,
                backgroundColor: colors.dark,
                borderRadius: 4
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });
}

function renderRegionChart(data) {
    if (!data) return;

    const ctx = document.getElementById('regionChart').getContext('2d');
    if (regionChartInstance) regionChartInstance.destroy();

    regionChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.labels,
            datasets: data.datasets
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom' } },
            scales: {
                x: { stacked: true },
                y: { stacked: true, beginAtZero: true }
            }
        }
    });
}

// --- 4. MAIN FUNCTION OF UPDATING PAGE ---
async function updateDashboard() {
    const filters = getActiveFilters();
    console.log("Updating dashboard with filters:", filters);

    const [salesData, winLossData, leaderboardData, regionData, kpiData] = await Promise.all([
        fetchSalesVolume(filters),
        fetchWinLoss(filters),
        fetchLeaderboard(filters),
        fetchRegionActivity(filters),
        fetchKPIs(filters)
    ]);

    renderSalesVolumeChart(salesData);
    renderWinLossChart(winLossData);
    renderLeaderboardChart(leaderboardData);
    renderRegionChart(regionData);
    updateKPIUI(kpiData);
}

// --- 5. BUTTON LISTENERS ---
document.addEventListener('DOMContentLoaded', async () => {
    await loadProfile();
    await populateBrokerSelect();
    await updateDashboard();

    const applyBtn = document.getElementById('applyFiltersBtn');
    if (applyBtn) {
        applyBtn.addEventListener('click', async () => {
            const originalText = applyBtn.innerHTML;
            applyBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
            applyBtn.disabled = true;

            await updateDashboard();

            applyBtn.innerHTML = originalText;
            applyBtn.disabled = false;
        });
    }
});

// SIDEBAR TOGGLE
const toggleBtn = document.getElementById('toggle-btn');
const sidebar = document.getElementById('sidebar');
if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
}