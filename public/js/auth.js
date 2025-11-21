const form = document.getElementById('loginForm');
const msg = document.getElementById('loginMsg');

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.textContent = 'Memproses...';

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const data = await res.json();
      msg.textContent = data.message || 'Gagal login';
      msg.style.color = '#d32f2f';
      return;
    }
    msg.textContent = 'Berhasil, masuk...';
    msg.style.color = 'green';
    window.location.href = '/admin';
  } catch (e2) {
    msg.textContent = 'Error jaringan';
    msg.style.color = '#d32f2f';
  }
});