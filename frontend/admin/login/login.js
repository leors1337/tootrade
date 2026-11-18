// Basic Login Form Script
class BasicLoginForm {
    constructor() {
        this.form = document.getElementById('loginForm');
        this.emailInput = document.getElementById('email');
        this.passwordInput = document.getElementById('password');
        this.passwordToggle = document.getElementById('passwordToggle');
        this.successMessage = document.getElementById('successMessage');

        //Show password
        this.passwordToggle.addEventListener('click', () => {
            if (this.passwordInput.type === 'password') {
                this.passwordInput.type = 'text';
            } else {
                this.passwordInput.type = 'password';
            }
            //Change icon of eye
            this.passwordToggle.querySelector('.eye-icon').classList.toggle('show-password');
        })

        this.init();
    }

    init() {
        this.form.addEventListener('submit', this.handleSubmit.bind(this));
    }

    async handleSubmit(e) {
        e.preventDefault();

        const email = this.emailInput.value.trim();
        const password = this.passwordInput.value.trim();

        const sendData = {
            email: email,
            password: password,
        }
        // Show loading state
        const submitBtn = this.form.querySelector('.login-btn');
        submitBtn.classList.add('loading');

        try {
            // Simulate login process
            const response = await fetch('/api/admins', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(sendData)
            })
            if (!response.ok) {
                throw new Error('Authorization error');
            }
            const result = await response.json();
            console.log("✅ Server response:", result);
            // Show success state
            this.showSuccess();
            //Redirect: super admin to their own panel, broker to the catalog
            const homePage = result.role === 'superadmin'
                ? '../superadmin/superadmin.html'
                : '../companies/companies.html';
            setTimeout(() => {
                window.location.href = homePage;
            }, 2000);
        } catch (error) {
            // Show error notification
            console.error("Error", error);
            alert("Введены неверные учетные данные");
            this.emailInput.value = '';
            this.emailInput.classList.remove('has-value');
            this.passwordInput.value = '';
            this.passwordInput.classList.remove('has-value');
        } finally {
            // Remove loading state
            submitBtn.classList.remove('loading');
        }
    }

    showSuccess() {
        // Hide the form
        this.form.style.display = 'none';

        // Show success message
        this.successMessage.classList.add('show');
    }
}

// Initialize the form ONLY if it exists on the page
document.addEventListener('DOMContentLoaded', () => {
    const loginFormElement = document.getElementById('loginForm');
    if (loginFormElement) {
        new BasicLoginForm();
    }
});

// Has.value controller (Safe approach)
const emailRow = document.getElementById('email');
if (emailRow) {
    emailRow.addEventListener('input', () => {
        if (emailRow.value !== '') {
            emailRow.classList.add('has-value');
        } else {
            emailRow.classList.remove('has-value');
        }
    });
}

const pswRow = document.getElementById('password');
if (pswRow) {
    pswRow.addEventListener('input', () => {
        if (pswRow.value !== '') {
            pswRow.classList.add('has-value');
        } else {
            pswRow.classList.remove('has-value');
        }
    });
}