import { useState } from 'react'
import { supabase } from './supabase'

const services = [
  { id: 1, icon: '⚡', name: 'Eletricista', desc: 'Instalações e reparos elétricos', active: true },
  { id: 2, icon: '❄️', name: 'Ar-condicionado Split', desc: 'Instalação e manutenção', active: true },
  { id: 3, icon: '🚰', name: 'Encanador', desc: 'Reparos e instalações', active: false },
  { id: 4, icon: '🎨', name: 'Pintor', desc: 'Pintura residencial', active: false },
  { id: 5, icon: '🪚', name: 'Marceneiro', desc: 'Móveis e consertos', active: false },
  { id: 6, icon: '🪵', name: 'Carpinteiro', desc: 'Reparos em madeira', active: false },
  { id: 7, icon: '🔑', name: 'Chaveiro', desc: 'Chaves e fechaduras', active: false },
  { id: 8, icon: '🪟', name: 'Vidraceiro', desc: 'Vidros e espelhos', active: false },
]

function formatPhone(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits ? `(${digits}` : ''
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

export default function App() {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [account, setAccount] = useState('client')
  const [authMode, setAuthMode] = useState(null)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')

  const filtered = services.filter(service => service.name.toLowerCase().includes(search.toLowerCase()))

  function showMessage(text, type = 'error') {
    setMessage(text)
    setMessageType(type)
  }

  function openAuth(mode, type = account, category = selectedCategory) {
    setAccount(type)
    setSelectedCategory(category)
    setAuthMode(mode)
    setMessage('')
    setMessageType('')
    window.setTimeout(() => document.getElementById('cadastro')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  function chooseCategory(service) {
    if (!service.active) return
    openAuth('signup', 'professional', service)
  }

  async function handleSignup(event) {
    event.preventDefault()
    setMessage('')
    if (!fullName.trim()) return showMessage('Informe seu nome completo.')
    const phoneDigits = phone.replace(/\D/g, '')
    if (phoneDigits.length !== 11) return showMessage('Informe um celular válido com DDD.')
    if (!email.trim()) return showMessage('Informe seu e-mail.')
    if (password.length < 6) return showMessage('A senha precisa ter pelo menos 6 caracteres.')
    if (password !== confirmPassword) return showMessage('As senhas não são iguais.')
    if (account !== 'client' && !selectedCategory) return showMessage('Escolha uma categoria profissional.')

    setLoading(true)
    try {
      const metadata = {
        full_name: fullName.trim(),
        phone: phoneDigits,
        account_type: account,
        ...(account !== 'client' && selectedCategory ? { service_category_id: String(selectedCategory.id) } : {}),
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: metadata },
      })
      if (error) throw error

      if (data.user && !data.session) {
        showMessage('Cadastro realizado! Enviamos um link para seu e-mail. Confirme o endereço para ativar o acesso.', 'success')
      } else {
        showMessage('Conta criada com sucesso! Você já pode acessar o Serviço Certo.', 'success')
      }
      setPassword('')
      setConfirmPassword('')
    } catch (error) {
      showMessage(error.message === 'User already registered'
        ? 'Este e-mail já possui cadastro. Entre na sua conta para continuar.'
        : `Não foi possível criar sua conta: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  async function handleLogin(event) {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw error
      showMessage('Login realizado com sucesso!', 'success')
      setPassword('')
    } catch (error) {
      showMessage(error.message === 'Invalid login credentials'
        ? 'E-mail ou senha incorretos. Se acabou de se cadastrar, confirme primeiro seu e-mail.'
        : `Não foi possível entrar: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app">
      <header className="header">
        <a href="#inicio" className="logo" aria-label="Serviço Certo - início">
          <span className="logo-icon">✓</span><span>serviço <b>certo</b></span>
        </a>
        <button className="login" onClick={() => openAuth('login')}>Entrar</button>
      </header>

      <main id="inicio">
        <section className="hero">
          <div className="hero-content">
            <span className="tag">SEU SERVIÇO, RESOLVIDO!</span>
            <h1>Precisou de um serviço?<br /><span>A gente conecta você.</span></h1>
            <p>Encontre profissionais para sua casa com praticidade, segurança e confiança. Ou ofereça seu trabalho para quem precisa.</p>
            <div className="hero-actions">
              <button className="primary-button" onClick={() => openAuth('signup', 'client', null)}>Sou cliente <span>→</span></button>
              <button className="secondary-button" onClick={() => openAuth('signup', 'professional', null)}>Sou profissional <span>→</span></button>
            </div>
            <div className="hero-note"><span>✓</span> Cadastro gratuito <span>✓</span> Converse pela plataforma</div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="visual-orbit orbit-one"></div><div className="visual-orbit orbit-two"></div>
            <div className="tool-emoji">🧰</div>
            <div className="visual-chip chip-top">⭐ Profissionais avaliados</div>
            <div className="visual-chip chip-bottom">🏠 Cuidado com seu lar</div>
          </div>
        </section>

        <section className="services section" id="servicos">
          <div className="section-heading">
            <span className="tag">ENCONTRE O QUE PRECISA</span>
            <h2>Qual serviço você procura?</h2>
            <p>Escolha uma categoria para iniciar seu pedido ou cadastro profissional.</p>
            <div className="search-box"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar serviço..." aria-label="Buscar serviço" /></div>
          </div>
          <div className="service-grid">
            {filtered.map(service => (
              <button key={service.id} className={`service-card ${service.active ? 'available' : 'coming-soon'}`} onClick={() => chooseCategory(service)} disabled={!service.active}>
                <span className="service-icon">{service.icon}</span>
                <strong>{service.name}</strong>
                <small>{service.desc}</small>
                <span className="service-status">{service.active ? 'Começar cadastro →' : 'Em breve'}</span>
              </button>
            ))}
          </div>
          {filtered.length === 0 && <p className="empty-search">Nenhuma categoria encontrada.</p>}
          <p className="category-note">Estamos começando com elétrica e instalação de ar-condicionado Split. Novas categorias serão liberadas em breve.</p>
        </section>

        <section className="how section">
          <div className="section-heading"><span className="tag">SIMPLES ASSIM</span><h2>Do primeiro contato à conclusão</h2><p>Mais organização e transparência para clientes e profissionais.</p></div>
          <div className="steps">
            <article><span className="step-number">01</span><div className="step-icon">🔎</div><h3>Encontre ou anuncie</h3><p>Escolha o serviço que precisa ou cadastre sua especialidade.</p></article>
            <article><span className="step-number">02</span><div className="step-icon">💬</div><h3>Converse e combine</h3><p>Troque mensagens e receba propostas dentro da plataforma.</p></article>
            <article><span className="step-number">03</span><div className="step-icon">⭐</div><h3>Conclua e avalie</h3><p>Acompanhe o serviço e construa uma reputação de confiança.</p></article>
          </div>
        </section>

        <section className="register section" id="cadastro">
          <div className="register-inner">
            <span className="tag">FAÇA PARTE DO SERVIÇO CERTO</span>
            <h2>Uma conta. Duas possibilidades.</h2>
            <p>Use o mesmo e-mail e senha para contratar serviços e também oferecer seu trabalho.</p>
            <div className="account-options">
              <button className={account === 'client' ? 'account active' : 'account'} onClick={() => { setAccount('client'); setSelectedCategory(null) }}>
                <span>🏠</span><b>Sou cliente</b><small>Quero contratar serviços</small>
              </button>
              <button className={account === 'professional' ? 'account active' : 'account'} onClick={() => setAccount('professional')}>
                <span>🧑‍🔧</span><b>Sou profissional</b><small>Quero oferecer meus serviços</small>
              </button>
              <button className={account === 'both' ? 'account active' : 'account'} onClick={() => setAccount('both')}>
                <span>🤝</span><b>Quero os dois</b><small>Contratar e trabalhar</small>
              </button>
            </div>
            {(account === 'professional' || account === 'both') && (
              <label className="category-select">Sua especialidade
                <select value={selectedCategory?.id || ''} onChange={e => setSelectedCategory(services.find(s => s.id === Number(e.target.value)) || null)}>
                  <option value="">Selecione uma categoria</option>
                  {services.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            )}
            {!authMode && <div className="auth-actions">
              <button className="primary-button wide" onClick={() => openAuth('signup')}>Criar minha conta <span>→</span></button>
              <button className="auth-toggle" onClick={() => openAuth('login')}>Já tenho uma conta. Entrar</button>
            </div>}
            {authMode && (
              <div className="auth-panel">
                <div className="auth-panel-heading"><span className="tag">{authMode === 'signup' ? 'NOVO CADASTRO' : 'BEM-VINDO DE VOLTA'}</span><h3>{authMode === 'signup' ? 'Crie seu acesso' : 'Entre na sua conta'}</h3><p>{authMode === 'signup' ? 'Seus dados ficam protegidos e sua conta é única.' : 'Acesse sua área do Serviço Certo.'}</p></div>
                <form className="auth-form" onSubmit={authMode === 'signup' ? handleSignup : handleLogin}>
                  {authMode === 'signup' && <>
                    <label>Nome completo<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Como podemos chamar você?" autoComplete="name" required /></label>
                    <label>Celular / WhatsApp<input type="tel" value={phone} onChange={e => setPhone(formatPhone(e.target.value))} placeholder="(11) 99999-9999" autoComplete="tel" inputMode="numeric" maxLength={15} required /></label>
                  </>}
                  <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="email" required /></label>
                  <label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required /></label>
                  {authMode === 'signup' && <label>Confirmar senha<input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Digite a senha novamente" autoComplete="new-password" minLength={6} required /></label>}
                  <button className="primary-button submit-button" type="submit" disabled={loading}>{loading ? 'Aguarde...' : authMode === 'signup' ? 'Finalizar cadastro' : 'Entrar'} <span>→</span></button>
                </form>
                {message && <div className={`auth-message ${messageType}`} role="status">{message}</div>}
                <div className="auth-footer">{authMode === 'signup' ? <>Já tem cadastro? <button onClick={() => openAuth('login')}>Entrar</button></> : <>Ainda não tem conta? <button onClick={() => openAuth('signup')}>Cadastre-se</button></>}</div>
                <button className="auth-cancel" onClick={() => { setAuthMode(null); setMessage(''); setMessageType('') }}>Fechar cadastro</button>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer><a href="#inicio" className="logo"><span className="logo-icon">✓</span><span>serviço <b>certo</b></span></a><p>Conectando quem precisa a quem sabe fazer.</p><small>© 2026 Serviço Certo. Todos os direitos reservados.</small></footer>
    </div>
  )
}
