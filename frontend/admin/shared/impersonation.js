// Banner on broker pages while a super admin works in a broker's account, with a way back to the super admin panel
async function showImpersonationBanner() {
    try {
        const response = await fetch('/api/admins', { credentials: 'include' });
        if (!response.ok) return;

        const profile = await response.json();
        if (!profile.impersonated) return;

        const banner = document.createElement('div');
        banner.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:15px;padding:8px 20px;' +
            'background:#2f3e45;color:#fff;font-size:14px;flex-shrink:0;';

        const text = document.createElement('span');
        text.innerHTML = '<i class="fas fa-user-secret"></i> You are working in the account of broker ';
        const name = document.createElement('strong');
        name.textContent = `${profile.name} ${profile.surname}`;
        text.appendChild(name);

        const backBtn = document.createElement('button');
        backBtn.textContent = 'Back to super admin panel';
        backBtn.style.cssText = 'background:#fdd835;color:#111;border:none;padding:6px 12px;border-radius:5px;font-weight:600;cursor:pointer;';
        backBtn.addEventListener('click', async () => {
            const result = await fetch('/api/admins/stop-impersonation', { method: 'POST', credentials: 'include' });
            window.location.href = result.ok ? '../superadmin/superadmin.html' : '../login/login.html';
        });

        banner.append(text, backBtn);
        (document.querySelector('.main-content') || document.body).prepend(banner);
    } catch (error) {
        console.error('Impersonation check failed:', error);
    }
}

showImpersonationBanner();
