'use strict';
(() => {
    const form = document.getElementById('register-form');
    const btn = document.getElementById('register-btn');
    const today = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    form.birthDate.max = iso(today);

    // Phone number accepts digits only.
    form.phoneNumber.addEventListener('input', () => {
        form.phoneNumber.value = form.phoneNumber.value.replace(/\D/g, '');
    });

    const required = {
        username: 'Username wajib diisi',
        firstName: 'First Name wajib diisi',
        lastName: 'Last Name wajib diisi',
        password: 'Password wajib diisi',
        confirmPassword: 'Re-type Password wajib diisi',
        birthDate: 'Birth of Date wajib diisi',
        gender: 'Gender wajib diisi',
        phoneNumber: 'Phone Number wajib diisi',
        address: 'Address wajib diisi',
    };

    function validate() {
        let valid = true;
        const fail = (name, msg) => { setError(form[name], msg); valid = false; };

        for (const [name, msg] of Object.entries(required)) {
            if (!form[name].value.trim()) fail(name, msg);
        }
        const pwd = form.password.value, confirm = form.confirmPassword.value;
        if (pwd && confirm && pwd !== confirm) fail('confirmPassword', 'Kata sandi tidak cocok');

        const phone = form.phoneNumber.value;
        if (phone && !/^\d+$/.test(phone)) fail('phoneNumber', 'Phone Number hanya boleh berisi angka');

        const bod = form.birthDate.value;
        if (bod) {
            const thirteen = new Date(today.getFullYear() - 13, today.getMonth(), today.getDate());
            if (bod > iso(today)) fail('birthDate', 'Tanggal lahir tidak boleh di masa depan');
            else if (bod > iso(thirteen)) fail('birthDate', 'Usia minimal untuk mendaftar adalah 13 tahun');
        }
        return valid;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors(form);
        if (!validate()) return;

        const body = Object.fromEntries(new FormData(form));
        body.username = body.username.trim();

        setBusy(btn, true, 'Registering...');
        const r = await api('/auth/register', { method: 'POST', json: body });
        setBusy(btn, false);

        if (r.ok) {
            await showModal({ title: 'Registrasi berhasil!', message: 'Silakan login dengan akun baru Anda.', confirmText: 'Go to Login' });
            location.replace('/Login');
        } else if (r.status === 409 || r.status === 400) {
            // e.g. 409 "Username telah digunakan, silakan pilih yang lain"
            if (!applyServerErrors(form, r.data)) toast(r.data.message, 'error');
        } else {
            toast(r.data.message, 'error');
        }
    });
})();
