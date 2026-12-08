'use strict';
(() => {
    const form = document.getElementById('login-form');
    const btn = document.getElementById('login-btn');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors(form);

        const username = form.username.value.trim(); // trim before sending to the API
        form.username.value = username;
        const password = form.password.value;

        let valid = true;
        if (!username) { setError(form.username, 'Username wajib diisi'); valid = false; }
        if (!password) { setError(form.password, 'Password wajib diisi'); valid = false; }
        if (!valid) return;

        setBusy(btn, true, 'Logging in...');
        const r = await api('/auth/login', { method: 'POST', json: { username, password } });
        setBusy(btn, false);

        if (r.ok) {
            Auth.save(r.data.token, r.data.user);
            location.replace('/');
        } else if (r.status === 429) {
            toast('Terlalu banyak percobaan, coba lagi nanti', 'error');
        } else if (r.status === 401) {
            toast('Username atau password salah', 'error');
        } else {
            toast(r.data.message, 'error');
        }
    });
})();
