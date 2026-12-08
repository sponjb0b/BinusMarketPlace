'use strict';
// Validation shared by Create New Listing and Edit Product.
const MAX_PHOTOS = 10;
const UPLOAD_TIMEOUT = 120000;

function validateProductText(form) {
    let valid = true;
    const fail = (el, msg) => { setError(el, msg); valid = false; };

    if (!form.name.value.trim()) fail(form.name, 'Item Name wajib diisi');

    const price = form.price.value.trim();
    if (!price) fail(form.price, 'Price wajib diisi');
    else if (!/^\d+$/.test(price)) fail(form.price, 'Price harus berupa angka murni tanpa titik atau koma');
    else if (Number(price) <= 0) fail(form.price, 'Price harus lebih besar dari 0');

    const desc = form.description.value.trim();
    if (!desc) fail(form.description, 'Description wajib diisi');
    else if (desc.length > 2000) fail(form.description, 'Description maksimal 2000 karakter');

    return valid;
}

// Returns an error message for a photo count / file list, or null.
function photoError(count, files = []) {
    if (count < 1) return 'Minimal 1 foto wajib dilampirkan';
    if (count > MAX_PHOTOS) return `Maksimal ${MAX_PHOTOS} foto`;
    const bad = files.find((f) => !IMAGE_EXT.test(f.name));
    return bad ? `Format file ${bad.name} tidak didukung (hanya .jpg, .jpeg, .png)` : null;
}

function bindCounter(textarea, max) {
    const label = document.querySelector(`[data-counter-for="${textarea.id}"]`);
    const update = () => (label.textContent = `${textarea.value.length}/${max}`);
    textarea.addEventListener('input', update);
    update();
    return update;
}

// Shared response handling for create/update submissions.
function handleProductError(form, r) {
    if (isConnectionError(r.status)) toast(UPLOAD_ERROR, 'error');
    else if (!applyServerErrors(form, r.data)) toast(r.data.message, 'error');
}
