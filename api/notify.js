const RESEND_API_URL = 'https://api.resend.com/emails';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!apiKey || !from || !adminEmail) {
    return res.status(500).json({ error: 'Serviço de e-mail não configurado.' });
  }

  const { event, name, email, phone, accountType } = req.body || {};
  if (event !== 'signup') {
    return res.status(400).json({ error: 'Tipo de notificação inválido.' });
  }
  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Dados de cadastro inválidos.' });
  }

  const safeName = escapeHtml(name.trim().slice(0, 120));
  const safeEmail = escapeHtml(email.trim().slice(0, 254));
  const safePhone = escapeHtml(String(phone || '').slice(0, 30));
  const role = accountType === 'professional' ? 'Profissional' : 'Cliente';

  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [adminEmail],
        subject: `Novo cadastro no Serviço Certo: ${name.trim().slice(0, 80)}`,
        html: `<h2>Novo cadastro no Serviço Certo</h2><p><b>Nome:</b> ${safeName}</p><p><b>E-mail:</b> ${safeEmail}</p><p><b>Telefone:</b> ${safePhone || 'Não informado'}</p><p><b>Perfil:</b> ${role}</p>`,
        text: `Novo cadastro no Serviço Certo\nNome: ${name.trim()}\nE-mail: ${email.trim()}\nTelefone: ${String(phone || '')}\nPerfil: ${role}`
      })
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error('Resend error:', response.status, result);
      return res.status(502).json({ error: 'O Resend não conseguiu enviar a notificação.' });
    }

    return res.status(200).json({ sent: true, id: result.id });
  } catch (error) {
    console.error('Email notification failed:', error);
    return res.status(502).json({ error: 'Falha ao enviar a notificação.' });
  }
}
