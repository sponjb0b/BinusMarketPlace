'use strict';
(() => {
    const form = document.getElementById('create-form');
    const btn = document.getElementById('submit-btn');
    bindCounter(form.description, 2000);

    form.images.addEventListener('change', () => setError(form.images, photoError(form.images.files.length, [...form.images.files])));

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors(form);
        const files = [...form.images.files];
        const photoMsg = photoError(files.length, files);
        if (photoMsg) setError(form.images, photoMsg);
        const textValid = validateProductText(form);
        if (photoMsg || !textValid) return;

        const data = new FormData();
        data.append('name', form.name.value.trim());
        data.append('price', form.price.value.trim());
        data.append('description', form.description.value.trim());
        files.forEach((f) => data.append('images', f));

        setBusy(btn, true, 'Uploading...');
        const r = await api('/products', { method: 'POST', body: data, timeout: UPLOAD_TIMEOUT });
        setBusy(btn, false);

        if (r.ok) {
            flash('Produk berhasil ditambahkan');
            location.href = `/Products/Detail/${r.data.id}`;
        } else {
            handleProductError(form, r);
        }
    });
})();
