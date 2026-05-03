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
                throw new Error('Ошибка при авторизации');
            }
            const result = await response.json();
            console.log("✅ Ответ сервера:", result);
            // Show success state
            this.showSuccess();
            //Redirect...
            setTimeout(() => {
                window.location.href = '../admin/admin.html';
            }, 2000);
        } catch (error) {
            // Show error notification
            console.error("Ошибка", error);
            alert("Данные введены неверно");
            emailRow.value = '';
            emailRow.classList.remove('has-value');
            pswRow.value = '';
            pswRow.classList.remove('has-value');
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

// Инициализируем форму ТОЛЬКО если она есть на странице
document.addEventListener('DOMContentLoaded', () => {
    const loginFormElement = document.getElementById('loginForm');
    if (loginFormElement) {
        new BasicLoginForm();
    }
});

// Has.value controller (Безопасный вариант)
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