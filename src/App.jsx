import { useState } from 'react'
import { supabase } from './supabase'

const services = [
  { id: 1, name: 'Eletricista', description: 'Instalações, reparos e segurança elétrica', active: true, symbol: 'bolt' },
  { id: 2, name: 'Ar-condicionado Split', description: 'Instalação e manutenção de climatização', active: true, symbol: 'snow' },
  { id: 3, name: 'Encanador', description: 'Reparos hidráulicos e instalações', active: false, symbol: 'drop' },
  { id: 4, name: 'Pintor', description: 'Pintura e acabamento residencial', active: false, symbol: 'paint' },
  { id: 5, name: 'Marceneiro', description: 'Móveis, ajustes e reparos', active: false, symbol: 'wood' },
  { id: 6, name: 'Carpinteiro', description: 'Serviços e reparos em madeira', active: false, symbol: 'hammer' },
  { id: 7, name: 'Chaveiro', description: 'Fechaduras e segurança', active: false, symbol: 'key' },
  { id: 8, name: 'Vidraceiro', description: 'Vidros, box e espelhos', active: false, symbol: 'glass' },
]

function Icon({ name, size = 22, strokeWidth = 1.7 }) {
  const paths = {
    bolt: <><path d="m13 2-3 8h7l-6 12 1-9H5l8-11Z" /></>,
    snow: <><path d="M12 2v20M4 6l16 12M20 6 4 18M8 3l4 3 4-3M8 21l4-3 4 3M3 10l1-4 4 1M21 10l-1-4-4 1M3 14l1 4 4-1M21 14l-1 4-4-1" /></>,
    drop: <><path d="M12 22a7 7 0 0 0 7-7c0-4-7-13-7-13S5 11 5 15a7 7 0 0 0 7 7Z" /></>,
    paint: <><path d="M3 4h18v7H3zM7 11v10h10V11M7 7h.01M11 7h.01M15 7h.01" /></>,
    wood: <><path d="M4 4h16v16H4zM4 9h16M9 4v16" /></>,
    hammer: <><path d="m14 7 3-3 4 4-3 3M13 8 5 16a2 2 0 0 0 3 3l8-8M3 21l3-3" /></>,
    key: <><circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 8-8 2 2-2 2 2 2-3 3-2-2-2 2" /></>,
    glass: <><path d="M4 3h16v18H4zM4 9h16M10 3v18" /></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    chat: <><path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.2A8.3 8.3 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z"/></>,
    star: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.check}</svg>
}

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
    window.setTimeout(() => document.getElementById('acesso')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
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
        showMessage('Cadastro realizado. Enviamos um link para seu e-mail. Confirme o endereço para ativar o acesso.', 'success')
      } else {
        showMessage('Conta criada com sucesso. Você já pode acessar o Serviço Certo.', 'success')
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
      showMessage('Login realizado com sucesso.', 'success')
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
    <div className="app-shell" id="inicio">
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Serviço Certo, início">
          <span className="brand-mark"><Icon name="check" size={19} strokeWidth={2.5}/></span>
          <span>serviço<span className="brand-accent">certo</span></span>
        </a>
        <nav className="desktop-nav" aria-label="Navegação principal">
          <a className="nav-link active" href="#inicio">Início</a>
          <a className="nav-link" href="#categorias">Serviços</a>
          <a className="nav-link" href="#como-funciona">Como funciona</a>
        </nav>
        <div className="header-actions">
          <button className="text-login" onClick={() => openAuth('login')}>Entrar</button>
          <button className="header-cta" onClick={() => openAuth('signup', 'client', null)}>Criar conta <Icon name="arrow" size={16}/></button>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line"></span> CUIDADO COM A SUA CASA, DO JEITO CERTO</div>
            <h1>O profissional certo.<br/><em>Sem complicação.</em></h1>
            <p className="hero-description">Encontre profissionais para cuidar da sua casa. Compare, converse e combine tudo em um só lugar.</p>
            <div className="hero-search">
              <Icon name="search" size={20}/>
              <input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && document.getElementById('categorias')?.scrollIntoView({ behavior: 'smooth' })} placeholder="Qual serviço você precisa?" aria-label="Buscar serviço"/>
              <button onClick={() => document.getElementById('categorias')?.scrollIntoView({ behavior: 'smooth' })}>Buscar <Icon name="arrow" size={17}/></button>
            </div>
            <div className="hero-trust">
              <span><Icon name="shield" size={16}/> Conversas pela plataforma</span>
              <span><Icon name="check" size={16}/> Cadastro gratuito</span>
            </div>
          </div>
          <div className="hero-image-wrap">
            <img className="hero-image" src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1200&q=85" alt="Profissional realizando serviço elétrico em ambiente residencial"/>
            <div className="image-shade"></div>
            <div className="hero-image-caption">
              <span className="caption-kicker">SERVIÇO CERTO</span>
              <strong>Mais tranquilidade<br/>para o seu dia a dia.</strong>
            </div>
            <div className="floating-proof"><span className="proof-icon"><Icon name="check" size={18}/></span><span><b>Do começo ao fim</b><small>Negociação no mesmo lugar</small></span></div>
          </div>
          <div className="hero-bottom-rule"><span>01</span><span className="rule"></span><span>ENCONTRE · CONVERSE · RESOLVA</span></div>
        </section>

        <section className="trust-strip" aria-label="Benefícios">
          <div><Icon name="shield" size={21}/><span><b>Mais transparência</b><small>Histórico da conversa e proposta</small></span></div>
          <div><Icon name="chat" size={21}/><span><b>Tudo em um só lugar</b><small>Converse sem sair da plataforma</small></span></div>
          <div><Icon name="star" size={21}/><span><b>Reputação que importa</b><small>Avaliações após o serviço</small></span></div>
        </section>

        <section className="categories-section" id="categorias">
          <div className="section-topline"><span className="section-kicker">ENCONTRE UM ESPECIALISTA</span><span className="section-index">01 / CATEGORIAS</span></div>
          <div className="section-title-row">
            <div><h2>O que sua casa <em>precisa hoje?</em></h2><p>Escolha uma especialidade e encontre quem entende do assunto.</p></div>
            <div className="category-search"><Icon name="search" size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filtrar categorias" aria-label="Filtrar categorias"/></div>
          </div>
          <div className="category-grid">
            {filtered.map(service => (
              <button key={service.id} className={`category-card ${service.active ? 'is-active' : 'is-coming'}`} onClick={() => chooseCategory(service)} disabled={!service.active}>
                <span className="category-symbol"><Icon name={service.symbol} size={25}/></span>
                <span className="category-copy"><strong>{service.name}</strong><small>{service.description}</small></span>
                <span className="category-arrow">{service.active ? <Icon name="arrow" size={19}/> : 'Em breve'}</span>
                {service.active && <span className="category-available">DISPONÍVEL</span>}
              </button>
            ))}
          </div>
          {filtered.length === 0 && <p className="no-results">Não encontramos essa categoria. Tente outra busca.</p>}
          <div className="categories-foot"><span>Novas especialidades serão adicionadas em breve.</span><span>Começamos com elétrica e ar-condicionado Split.</span></div>
        </section>

        <section className="how-section" id="como-funciona">
          <div className="how-intro"><span className="section-kicker">UMA EXPERIÊNCIA MAIS SIMPLES</span><h2>Resolver ficou <em>mais fácil.</em></h2><p>Da primeira mensagem até a avaliação, tudo organizado para você ter mais clareza em cada etapa.</p></div>
          <div className="how-steps">
            <article><span className="how-number">01</span><div className="how-icon"><Icon name="search" size={23}/></div><h3>Encontre</h3><p>Escolha o serviço e encontre profissionais da especialidade.</p></article>
            <article><span className="how-number">02</span><div className="how-icon"><Icon name="chat" size={23}/></div><h3>Converse</h3><p>Explique o que precisa, receba propostas e combine pelo chat.</p></article>
            <article><span className="how-number">03</span><div className="how-icon"><Icon name="star" size={23}/></div><h3>Avalie</h3><p>Depois do serviço concluído, registre sua experiência.</p></article>
          </div>
        </section>

        <section className="professional-cta">
          <div className="pro-cta-copy"><span className="section-kicker">VOCÊ É PROFISSIONAL?</span><h2>Seu trabalho merece<br/><em>ser encontrado.</em></h2><p>Crie seu perfil, apresente seus serviços e converse com clientes que precisam da sua especialidade.</p><button onClick={() => openAuth('signup', 'professional', null)}>Quero oferecer meus serviços <Icon name="arrow" size={18}/></button></div>
          <div className="pro-cta-visual"><div className="pro-visual-circle"></div><div className="pro-visual-label"><span>SC</span><b>Seu próximo<br/>cliente começa aqui.</b></div><div className="pro-visual-lines"></div></div>
        </section>

        <section className="access-section" id="acesso">
          <div className="access-heading"><span className="section-kicker">FAÇA PARTE</span><h2>Uma conta para <em>tudo.</em></h2><p>Com o mesmo acesso, você pode contratar serviços, oferecer seu trabalho ou fazer os dois.</p></div>
          <div className="access-layout">
            <div className="account-choice">
              <button className={account === 'client' ? 'choice-card selected' : 'choice-card'} onClick={() => {setAccount('client');setSelectedCategory(null)}}><span className="choice-number">01</span><span><b>Quero contratar</b><small>Estou procurando um profissional.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              <button className={account === 'professional' ? 'choice-card selected' : 'choice-card'} onClick={() => setAccount('professional')}><span className="choice-number">02</span><span><b>Quero trabalhar</b><small>Quero oferecer meus serviços.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              <button className={account === 'both' ? 'choice-card selected' : 'choice-card'} onClick={() => setAccount('both')}><span className="choice-number">03</span><span><b>Quero os dois</b><small>Contratar e também trabalhar.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              {(account === 'professional' || account === 'both') && <label className="category-select">Sua especialidade<select value={selectedCategory?.id || ''} onChange={e => setSelectedCategory(services.find(s => s.id === Number(e.target.value)) || null)}><option value="">Selecione uma categoria</option>{services.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
              {!authMode && <button className="access-primary" onClick={() => openAuth('signup')}>Criar minha conta <Icon name="arrow" size={18}/></button>}
              {!authMode && <button className="access-login" onClick={() => openAuth('login')}>Já tenho uma conta. <b>Entrar</b></button>}
            </div>
            {authMode && <div className="auth-panel">
              <div className="auth-panel-heading"><span className="section-kicker">{authMode === 'signup' ? 'NOVO CADASTRO' : 'BEM-VINDO DE VOLTA'}</span><h3>{authMode === 'signup' ? 'Crie seu acesso.' : 'Entre na sua conta.'}</h3><p>{authMode === 'signup' ? 'Seus dados ficam protegidos e sua conta é única.' : 'Acesse sua área do Serviço Certo.'}</p></div>
              <form className="auth-form" onSubmit={authMode === 'signup' ? handleSignup : handleLogin}>
                {authMode === 'signup' && <><label>Nome completo<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Seu nome" autoComplete="name" required/></label><label>Celular / WhatsApp<input type="tel" value={phone} onChange={e => setPhone(formatPhone(e.target.value))} placeholder="(11) 99999-9999" autoComplete="tel" inputMode="numeric" maxLength={15} required/></label></>}
                <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="email" required/></label>
                <label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required/></label>
                {authMode === 'signup' && <label>Confirmar senha<input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Digite novamente" autoComplete="new-password" minLength={6} required/></label>}
                <button className="access-primary" type="submit" disabled={loading}>{loading ? 'Aguarde...' : authMode === 'signup' ? 'Finalizar cadastro' : 'Entrar'} <Icon name="arrow" size={18}/></button>
              </form>
              {message && <div className={`auth-message ${messageType}`} role="status">{message}</div>}
              <div className="auth-footer">{authMode === 'signup' ? <>Já tem cadastro? <button onClick={() => openAuth('login')}>Entrar</button></> : <>Ainda não tem conta? <button onClick={() => openAuth('signup')}>Cadastre-se</button></>}</div>
              <button className="auth-cancel" onClick={() => {setAuthMode(null);setMessage('');setMessageType('')}}>Fechar</button>
            </div>}
          </div>
        </section>
      </main>

      <footer className="site-footer"><div className="footer-main"><a className="brand footer-brand" href="#inicio"><span className="brand-mark"><Icon name="check" size={19}/></span><span>serviço<span className="brand-accent">certo</span></span></a><p>Conectando quem precisa a quem sabe fazer.</p><a href="#inicio" className="back-top">Voltar ao início ↑</a></div><div className="footer-bottom"><span>© 2026 Serviço Certo. Todos os direitos reservados.</span><span>Feito para facilitar a vida.</span></div></footer>

      <nav className="mobile-nav" aria-label="Navegação inferior"><a href="#inicio" className="mobile-nav-active"><span>⌂</span>Início</a><a href="#categorias"><Icon name="search" size={19}/>Serviços</a><button onClick={() => openAuth('login')}><Icon name="chat" size={19}/>Conversas</button><button onClick={() => openAuth('login')}><Icon name="user" size={19}/>Perfil</button></nav>
    </div>
  )
}
