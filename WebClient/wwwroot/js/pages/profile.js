'use strict';
(() => {
    const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
    const profileForm = document.getElementById('profile-form');
    const passwordForm = document.getElementById('password-form');
    const photoInput = document.getElementById('photo');
    const preview = document.getElementById('photo-preview');
    let photoFile = null;
    let previewUrl = null;

    function fill(u) {
        document.getElementById('username').value = u.username;
        profileForm.firstName.value = u.firstName;
        profileForm.lastName.value = u.lastName;
        profileForm.phoneNumber.value = u.phoneNumber;
        profileForm.address.value = u.address;
        preview.dataset.fellBack = '';
        preview.src = u.photoUrl || '/img/avatar.svg';
    }

    document.getElementById('change-photo-btn').addEventListener('click', () => photoInput.click());

    // Intercept files over 2MB or not JPG/PNG before they reach the API.
    photoInput.addEventListener('change', () => {
        const file = photoInput.files[0];
        photoInput.value = '';
        if (!file) return;
        if (!IMAGE_EXT.test(file.name) || !/^image\/(jpeg|png)$/.test(file.type)) {
            return setError(photoInput, 'Format foto harus JPG atau PNG');
        }
        if (file.size > MAX_PHOTO_BYTES) return setError(photoInput, 'Ukuran foto maksimal 2MB');
        setError(photoInput, '');
        photoFile = file;
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(file);
        preview.src = previewUrl;
    });

    profileForm.phoneNumber.addEventListener('input', () => {
        profileForm.phoneNumber.value = profileForm.phoneNumber.value.replace(/\D/g, '');
    });

    // Profile and password forms validate independently.
    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors(profileForm);
        const f = profileForm;
        let valid = true;
        const fail = (el, msg) => { setError(el, msg); valid = false; };
        if (!f.firstName.value.trim()) fail(f.firstName, 'First Name wajib diisi');
        const phone = f.phoneNumber.value.trim();
        if (!phone) fail(f.phoneNumber, 'Phone Number wajib diisi');
        else if (!/^\d+$/.test(phone)) fail(f.phoneNumber, 'Phone Number hanya boleh berisi angka');
        if (!f.address.value.trim()) fail(f.address, 'Address wajib diisi');
        if (!valid) return;

        const data = new FormData();
        data.append('firstName', f.firstName.value.trim());
        data.append('lastName', f.lastName.value.trim());
        data.append('phoneNumber', phone);
        data.append('address', f.address.value.trim());
        if (photoFile) data.append('photo', photoFile);

        const btn = document.getElementById('profile-btn');
        setBusy(btn, true, 'Saving...');
        const r = await api('/users/me', { method: 'PUT', body: data, timeout: 60000 });
        setBusy(btn, false);

        if (!r.ok) {
            if (isConnectionError(r.status)) return toast(UPLOAD_ERROR, 'error');
            if (!applyServerErrors(f, r.data)) toast(r.data.message, 'error');
            return;
        }
        photoFile = null;
        fill(r.data);
        Auth.setUser({ ...Auth.user, fullName: r.data.fullName, photoUrl: r.data.photoUrl });
        const headerAvatar = document.getElementById('header-avatar');
        headerAvatar.dataset.fellBack = '';
        headerAvatar.src = r.data.photoUrl || '/img/avatar.svg';
        toast('Profil berhasil diperbarui');
    });

    passwordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors(passwordForm);
        const f = passwordForm;
        let valid = true;
        const fail = (el, msg) => { setError(el, msg); valid = false; };
        if (!f.currentPassword.value) fail(f.currentPassword, 'Current Password wajib diisi');
        if (!f.newPassword.value) fail(f.newPassword, 'New Password wajib diisi');
        if (!f.confirmNewPassword.value) fail(f.confirmNewPassword, 'Confirm New Password wajib diisi');
        else if (f.newPassword.value && f.newPassword.value !== f.confirmNewPassword.value) fail(f.confirmNewPassword, 'Sandi baru tidak cocok');
        if (!valid) return;

        const btn = document.getElementById('password-btn');
        setBusy(btn, true, 'Updating...');
        const r = await api('/users/me/password', {
            method: 'PUT',
            json: { currentPassword: f.currentPassword.value, newPassword: f.newPassword.value, confirmNewPassword: f.confirmNewPassword.value },
        });
        setBusy(btn, false);

        if (!r.ok) {
            if (!applyServerErrors(f, r.data)) toast(r.data.message, 'error');
            return;
        }
        f.reset();
        toast(r.data.message || 'Password berhasil diperbarui');
    });

    (async () => {
        const r = await api('/users/me');
        if (r.ok) fill(r.data);
        else toast(r.data.message, 'error');
    })();
})();
