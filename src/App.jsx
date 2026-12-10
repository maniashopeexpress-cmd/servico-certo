import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const saoPauloNeighborhoods = [
  // Distritos oficiais do município de São Paulo
  'Água Rasa','Alto de Pinheiros','Anhanguera','Aricanduva','Artur Alvim','Barra Funda','Bela Vista','Belém','Bom Retiro','Brás','Brasilândia','Butantã','Cachoeirinha','Cambuci','Campo Belo','Campo Grande','Campo Limpo','Cangaíba','Capão Redondo','Carrão','Casa Verde','Cidade Ademar','Cidade Dutra','Cidade Líder','Cidade Tiradentes','Consolação','Cursino','Ermelino Matarazzo','Freguesia do Ó','Grajaú','Guaianases','Iguatemi','Ipiranga','Itaim Bibi','Itaim Paulista','Itaquera','Jabaquara','Jaçanã','Jaguara','Jaguaré','Jaraguá','Jardim Ângela','Jardim Helena','Jardim Paulista','Jardim São Luís','José Bonifácio','Lapa','Liberdade','Limão','Mandaqui','Marsilac','Moema','Mooca','Morumbi','Parelheiros','Pari','Parque do Carmo','Pedreira','Penha','Perdizes','Perus','Pinheiros','Pirituba','Ponte Rasa','Raposo Tavares','República','Rio Pequeno','Sacomã','Santa Cecília','Santana','Santo Amaro','São Domingos','São Lucas','São Mateus','São Miguel Paulista','São Rafael','Sapopemba','Saúde','Sé','Socorro','Tatuapé','Tremembé','Tucuruvi','Vila Andrade','Vila Curuçá','Vila Formosa','Vila Guilherme','Vila Jacuí','Vila Leopoldina','Vila Maria','Vila Mariana','Vila Matilde','Vila Medeiros','Vila Prudente',
  // Bairros e denominações locais frequentemente usadas
  'Aclimação','Água Branca','Alto da Lapa','Alto da Mooca','Alto do Pari','Americanópolis','Anália Franco','Bairro do Limão','Brooklin','Brooklin Novo','Brooklin Paulista','Burgo Paulista','Campo Limpo','Chácara Santo Antônio','Chácara Klabin','Cidade Jardim','Cidade Monções','Cidade Patriarca','Cidade Vargas','Colônia','Cupecê','Engenheiro Goulart','Fazenda Morumbi','Interlagos','Jardim América','Jardim Anália Franco','Jardim Bonfiglioli','Jardim Brasil','Jardim Europa','Jardim França','Jardim Marajoara','Jardim Paulista','Jardim Paulistano','Jardim Prudência','Jardim São Paulo','Jardim Têxtil','Jardins','Jockey Club','Lauzane Paulista','Parada Inglesa','Parque São Lucas','Planalto Paulista','Vila Alpina','Vila Bertioga','Vila Clementino','Vila Congonhas','Vila Ema','Vila Gomes Cardim','Vila Guilhermina','Vila Indiana','Vila Isolina Mazzei','Vila Madalena','Vila Nova Conceição','Vila Olímpia','Vila Prudente','Vila Ré','Vila Romana','Vila Sônia','Vila Zelina'
]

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
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [currentPage, setCurrentPage] = useState('home')
  const [account, setAccount] = useState('client')
  const [authMode, setAuthMode] = useState(null)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [age, setAge] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [bio, setBio] = useState('')
  const [yearsExperience, setYearsExperience] = useState('')
  const [avatarFile, setAvatarFile] = useState(null)
  const [portfolioFiles, setPortfolioFiles] = useState([])
  const [certificateFiles, setCertificateFiles] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [requestOpen, setRequestOpen] = useState(false)
  const [requestStep, setRequestStep] = useState('details')
  const [requestCategory, setRequestCategory] = useState('')
  const [requestDescription, setRequestDescription] = useState('')
  const [requestName, setRequestName] = useState('')
  const [requestEmail, setRequestEmail] = useState('')
  const [requestPhone, setRequestPhone] = useState('')
  const [requestAddress, setRequestAddress] = useState('')
  const [requestLocationSuggestions, setRequestLocationSuggestions] = useState([])
  const [requestPhotos, setRequestPhotos] = useState([])
  const [requestWantsPhotos, setRequestWantsPhotos] = useState('')
  const [requestCode, setRequestCode] = useState('')
  const [requestBusy, setRequestBusy] = useState(false)
  const [requestNotice, setRequestNotice] = useState('')
  const [clientRequest, setClientRequest] = useState(null)

  useEffect(() => {
    let active = true
    async function finishMagicLinkRequest() {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!active || !session?.user) return
        const savedDraft = localStorage.getItem('servico-certo-pending-request')
        if (!savedDraft) return
        const draft = JSON.parse(savedDraft)
        const { error } = await supabase.auth.updateUser({
          data: { last_service_request: draft },
        })
        if (error) throw error
        if (!active) return
        setClientRequest(draft)
        setRequestStep('complete')
        setRequestOpen(true)
        localStorage.removeItem('servico-certo-pending-request')
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
      } catch (error) {
        console.error('Não foi possível concluir a solicitação pelo link de acesso:', error)
      }
    }
    finishMagicLinkRequest()
    return () => { active = false }
  }, [])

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
  }

  function openServiceRequest(category = '') {
    setRequestCategory(category)
    setRequestWantsPhotos('')
    setRequestPhotos([])
    setRequestStep('details')
    setRequestNotice('')
    setRequestOpen(true)
  }

  function handleRequestLocationChange(value) {
    setRequestAddress(value)
    const query = value.trim().toLocaleLowerCase('pt-BR')
    setRequestLocationSuggestions(query.length >= 2
      ? saoPauloNeighborhoods.filter(item => item.toLocaleLowerCase('pt-BR').includes(query)).slice(0, 7)
      : [])
  }

  async function submitServiceRequest(event) {
    event.preventDefault()
    if (!requestCategory) {
      setRequestNotice('Escolha o serviço que você precisa.');
      return
    }
    if (!requestDescription.trim()) {
      setRequestNotice('Descreva brevemente o serviço que você precisa.')
      return
    }
    if (!requestName.trim()) {
      setRequestNotice('Informe seu nome completo para continuar.')
      return
    }
    if (!requestEmail.trim()) {
      setRequestNotice('Informe seu e-mail para receber o código de acesso.')
      return
    }
    setRequestBusy(true)
    setRequestNotice('')
    const draft = {
      category: requestCategory || 'Serviço geral',
      description: requestDescription.trim(),
      name: requestName.trim(),
      email: requestEmail.trim(),
      phone: requestPhone.trim(),
      location: requestAddress.trim(),
      photoNames: requestWantsPhotos === 'yes' ? requestPhotos.map(file => file.name) : [],
      createdAt: new Date().toISOString(),
    }
    try {
      localStorage.setItem('servico-certo-pending-request', JSON.stringify(draft))
      const { error } = await supabase.auth.signInWithOtp({
        email: draft.email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: 'https://servico-certo-black.vercel.app/',
          data: {
            full_name: draft.name,
            phone: draft.phone.replace(/\\D/g, ''),
            account_type: 'client',
          },
        },
      })
      if (error) throw error
      setRequestStep('verify')
      setRequestNotice('Enviamos um código para seu e-mail. Confira também a caixa de spam.')
    } catch (error) {
      setRequestNotice('Não foi possível enviar o código: ' + error.message)
    } finally {
      setRequestBusy(false)
    }
  }

  async function verifyServiceRequest(event) {
    event.preventDefault()
    setRequestBusy(true)
    setRequestNotice('')
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: requestEmail.trim(),
        token: requestCode.trim(),
        type: 'email',
      })
      if (error) throw error
      const draft = JSON.parse(localStorage.getItem('servico-certo-pending-request') || 'null')
      if (!draft || !data.user) throw new Error('Não encontramos os dados da solicitação. Volte e tente novamente.')
      const { error: updateError } = await supabase.auth.updateUser({
        data: { last_service_request: draft },
      })
      if (updateError) throw updateError
      setClientRequest(draft)
      localStorage.removeItem('servico-certo-pending-request')
      setRequestStep('complete')
      setRequestNotice('')
    } catch (error) {
      setRequestNotice(error.message || 'Não foi possível confirmar o código. Tente novamente.')
    } finally {
      setRequestBusy(false)
    }
  }

  function chooseCategory(service) {
    if (!service.active) return
    openServiceRequest(service.name)
  }

  async function handleSignup(event) {
    event.preventDefault()
    setMessage('')
    if (!fullName.trim()) return showMessage('Informe seu nome completo.')
    const phoneDigits = phone.replace(/\D/g, '')
    if (phoneDigits.length !== 11) return showMessage('Informe um celular válido com DDD.')
    if (account !== 'client' && (!age || Number(age) < 18 || Number(age) > 100)) return showMessage('Informe uma idade válida (18 a 100 anos).')
    if (account !== 'client' && !neighborhood.trim()) return showMessage('Informe seu bairro.')
    if (account !== 'client' && !yearsExperience) return showMessage('Informe seu tempo de experiência.')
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
        ...(account !== 'client' ? {
          age: String(age),
          neighborhood: neighborhood.trim(),
          bio: bio.trim(),
          years_experience: String(yearsExperience),
          ...(selectedCategory ? { service_category_id: String(selectedCategory.id) } : {}),
        } : {}),
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: metadata },
      })
      if (error) throw error
      if (data.user && !data.session) {
        showMessage('Cadastro realizado. Enviamos um link para seu e-mail. Confirme o endereço para ativar o acesso. Depois, entre para concluir o envio das fotos e certificados.', 'success')
      } else {
        showMessage(account !== 'client' ? 'Conta criada! Seu perfil profissional foi enviado e ficará sujeito à ativação pela plataforma.' : 'Conta criada com sucesso. Você já pode acessar o Serviço Certo.', 'success')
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
    <div className={`app-shell ${currentPage === 'professional' ? 'professional-mode' : ''}`} id="inicio">
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Serviço Certo, início">
          <span className="brand-mark"><Icon name="check" size={19} strokeWidth={2.5}/></span>
          <span>serviço<span className="brand-accent">certo</span></span>
        </a>
        <nav className="desktop-nav" aria-label="Navegação principal">
          {currentPage === 'home' ? <><a className="nav-link active" href="#inicio">Início</a><a className="nav-link" href="#categorias">Serviços</a><a className="nav-link" href="#como-funciona">Como funciona</a></> : <button className="nav-link" onClick={() => {setCurrentPage('home');window.scrollTo(0,0)}}>Voltar para clientes</button>}
        </nav>
        <div className="header-actions">
          <button className="header-cta" onClick={() => openAuth('login')}>Entrar <Icon name="arrow" size={16}/></button>
        </div>
      </header>

      <main>
        {currentPage === 'home' ? <>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line"></span> CUIDADO COM A SUA CASA, DO JEITO CERTO</div>
            <h1>O profissional certo.<br/><em>Sem complicação.</em></h1>
            <p className="hero-description">Encontre profissionais para cuidar da sua casa. Compare, converse e combine tudo em um só lugar.</p>
            <div className="hero-intent-actions">
              <button onClick={() => openServiceRequest('')}>Preciso contratar um serviço <Icon name="arrow" size={18}/></button>
            </div>
          </div>
        </section>

        {requestOpen && <div className="request-modal-backdrop" onClick={() => setRequestOpen(false)}>
          <section className="request-modal-client" id="solicitar-servico" aria-label="Solicitar um serviço" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <button type="button" className="request-close" onClick={() => setRequestOpen(false)} aria-label="Fechar solicitação">×</button>
            {requestStep === 'details' && <>
              <span className="section-kicker">QUERO CONTRATAR</span>
              <h2>Conte o que você precisa.</h2>
              <p className="request-intro">Comece sua solicitação sem criar uma senha. Depois, confirme seu e-mail para continuar.</p>
              <form className="request-form" autoComplete="off" onSubmit={submitServiceRequest}>
                <div className="request-category-field">
                  <div className="request-field-title">Qual serviço você precisa? <span>Escolha uma opção</span></div>
                  <div className="request-category-scroll" role="radiogroup" aria-label="Categorias de serviço">
                    {services.filter(s => s.active).map(s => (
                      <button type="button" key={s.id} role="radio" aria-checked={requestCategory === s.name} className={requestCategory === s.name ? 'request-category-option selected' : 'request-category-option'} onClick={() => setRequestCategory(s.name)}>
                        <span>{s.name}</span><small>{s.description}</small>{requestCategory === s.name && <Icon name="check" size={18}/>}
                      </button>
                    ))}
                  </div>
                </div>
                <label>Descreva o serviço <span>Obrigatório</span>
                  <textarea value={requestDescription} onChange={e => setRequestDescription(e.target.value)} placeholder="Ex.: preciso instalar um chuveiro ou verificar uma tomada..." rows="4" maxLength="1200" required/>
                </label>
                <div className="request-upload">
                  <div><b>Deseja anexar fotos do serviço?</b><small>As fotos são opcionais e ajudam o profissional a entender melhor o que precisa ser feito.</small></div>
                  <div className="request-photo-choice" role="radiogroup" aria-label="Deseja anexar fotos?">
                    <button type="button" role="radio" aria-checked={requestWantsPhotos === 'yes'} className={requestWantsPhotos === 'yes' ? 'selected' : ''} onClick={() => setRequestWantsPhotos('yes')}>Sim</button>
                    <button type="button" role="radio" aria-checked={requestWantsPhotos === 'no'} className={requestWantsPhotos === 'no' ? 'selected' : ''} onClick={() => {setRequestWantsPhotos('no');setRequestPhotos([])}}>Não</button>
                  </div>
                  {requestWantsPhotos === 'yes' && <>
                    <label className="upload-button"><Icon name="check" size={17}/> Adicionar fotos<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => setRequestPhotos(Array.from(e.target.files || []).filter(file => file.size <= 5 * 1024 * 1024).slice(0,5))}/></label>
                    {requestPhotos.length > 0 && <div className="request-files">{requestPhotos.map((file,i) => <span key={i}>{file.name}<button type="button" onClick={() => setRequestPhotos(files => files.filter((_,index) => index !== i))}>×</button></span>)}</div>}
                    <small>Até 5 imagens de 5 MB cada.</small>
                  </>}
                </div>
                <div className="request-two-cols">
                  <label>Seu nome completo<input type="text" name="request-person-label" value={requestName} onChange={e => setRequestName(e.target.value)} placeholder="Digite seu nome completo" autoComplete="off" required/></label>
                  <label>Celular (opcional)<input type="text" inputMode="text" name="request-phone-entry" value={requestPhone} onChange={e => setRequestPhone(formatPhone(e.target.value))} placeholder="Digite seu celular" autoComplete="off" autoCapitalize="off" spellCheck={false}/></label>
                </div>
                <div className="request-location-field">
                  <label htmlFor="request-location">Bairro onde será realizado o serviço <span>Digite o bairro e escolha uma sugestão</span></label>
                  <input id="request-location" type="text" name="service-neighborhood" value={requestAddress} onChange={e => handleRequestLocationChange(e.target.value)} placeholder="Comece a digitar o bairro" autoComplete="off" autoCapitalize="words" spellCheck={false} aria-describedby="request-location-help"/>
                  {requestLocationSuggestions.length > 0 && <div className="request-location-suggestions" role="listbox" aria-label="Sugestões de bairros">
                    {requestLocationSuggestions.map(item => <button type="button" role="option" key={item} onMouseDown={e => e.preventDefault()} onClick={() => {setRequestAddress(item + ', São Paulo - SP');setRequestLocationSuggestions([])}}>{item}</button>)}
                  </div>}
                  <small id="request-location-help">Digite as primeiras letras do bairro e selecione uma das sugestões. Você poderá informar o endereço completo depois.</small>
                </div>
                <label>Seu e-mail <span>Para acompanhar a solicitação</span><input type="text" inputMode="email" name="request-extra-field" value={requestEmail} onChange={e => setRequestEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="new-password" autoCapitalize="none" spellCheck={false} data-lpignore="true" data-1p-ignore="true" required/></label>
                {requestNotice && <div className="request-notice" role="status">{requestNotice}</div>}
                <button className="request-submit" type="submit" disabled={requestBusy}>{requestBusy ? 'Enviando...' : 'Continuar e acompanhar solicitação'} <Icon name="arrow" size={18}/></button>
              </form>
            </>}
            {requestStep === 'verify' && <div className="request-confirm">
              <span className="request-confirm-icon"><Icon name="chat" size={28}/></span><span className="section-kicker">SÓ MAIS UM PASSO</span>
              <h2>Confira seu e-mail.</h2><p>Enviamos um código para <b>{requestEmail}</b>. Digite-o abaixo para confirmar seu acesso.</p>
              <form className="request-form" onSubmit={verifyServiceRequest}>
                <label>Código de verificação<input value={requestCode} onChange={e => setRequestCode(e.target.value.replace(/\D/g,'').slice(0,8))} placeholder="Código recebido por e-mail" inputMode="numeric" autoComplete="one-time-code" required/></label>
                {requestNotice && <div className="request-notice" role="status">{requestNotice}</div>}
                <button className="request-submit" type="submit" disabled={requestBusy}>{requestBusy ? 'Confirmando...' : 'Confirmar e acessar'} <Icon name="arrow" size={18}/></button>
              </form>
            </div>}
            {requestStep === 'complete' && <div className="request-confirm">
              <span className="request-confirm-icon"><Icon name="check" size={28}/></span><span className="section-kicker">E-MAIL CONFIRMADO</span>
              <h2>Seu acesso está pronto!</h2>
              <p>Seu e-mail foi confirmado. A solicitação ainda será conectada ao painel de pedidos e ao envio definitivo das fotos.</p>
              {clientRequest && <div className="request-summary"><b>{clientRequest.category}</b><p>{clientRequest.description}</p><small>{clientRequest.email}</small></div>}
              <button className="request-submit" onClick={() => setRequestOpen(false)}>Voltar ao Serviço Certo</button>
            </div>}
          </section>
        </div>}

        <section className="how-section" id="como-funciona">
          <div className="how-intro"><h2>Resolver ficou <em>mais fácil.</em></h2><p>Da primeira mensagem até a avaliação, tudo organizado para você ter mais clareza em cada etapa.</p></div>
          <div className="how-steps">
            <article><img className="how-photo" src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=700&q=80" alt="Profissional realizando manutenção elétrica"/><span className="how-number">01</span><div className="how-icon"><Icon name="bolt" size={23}/></div><h3>Encontre</h3><p>Escolha o serviço e encontre profissionais da especialidade.</p></article>
            <article><img className="how-photo" src="https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=700&q=80" alt="Profissional técnico realizando manutenção em equipamento"/><span className="how-number">02</span><div className="how-icon"><Icon name="chat" size={23}/></div><h3>Converse</h3><p>Explique o que precisa, receba propostas e combine pelo chat.</p></article>
            <article><img className="how-photo" src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=700&q=80" alt="Profissional trabalhando em serviço residencial"/><span className="how-number">03</span><div className="how-icon"><Icon name="star" size={23}/></div><h3>Avalie</h3><p>Depois do serviço concluído, registre sua experiência.</p></article>
          </div>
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
            
          </div>
          <div className="category-grid">
            {services.filter(service => service.active).map(service => (
              <button key={service.id} className={`category-card ${service.active ? 'is-active' : 'is-coming'}`} onClick={() => chooseCategory(service)} disabled={!service.active}>
                <span className="category-symbol"><Icon name={service.symbol} size={25}/></span>
                <span className="category-copy"><strong>{service.name}</strong><small>{service.description}</small></span>
                <span className="category-arrow">{service.active ? <Icon name="arrow" size={19}/> : 'Em breve'}</span>
                {service.active && <span className="category-available">DISPONÍVEL</span>}
              </button>
            ))}
          </div>
          <div className="categories-foot"><span>Estas são as especialidades disponíveis no lançamento.</span><span>Novas categorias serão incluídas quando estiverem prontas.</span></div>
        </section>

        <section className="professional-invite"><span>É profissional?</span><button onClick={() => {setCurrentPage('professional');window.scrollTo(0,0)}}>Conheça a área para profissionais <Icon name="arrow" size={17}/></button></section>

        <section className={`access-section ${authMode ? 'modal-host' : 'modal-hidden'}`} id="acesso">
          <div className="access-heading"><span className="section-kicker">ACESSO</span><h2>Entre na sua conta.</h2></div>
          <div className="access-layout">
            <div className="account-choice">
              <button className={account === 'client' ? 'choice-card selected' : 'choice-card'} onClick={() => {setAccount('client');setSelectedCategory(null)}}><span className="choice-number">01</span><span><b>Quero contratar</b><small>Estou procurando um profissional.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              <button className={account === 'professional' ? 'choice-card selected' : 'choice-card'} onClick={() => setAccount('professional')}><span className="choice-number">02</span><span><b>Quero trabalhar</b><small>Quero oferecer meus serviços.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              <button className={account === 'both' ? 'choice-card selected' : 'choice-card'} onClick={() => setAccount('both')}><span className="choice-number">03</span><span><b>Quero os dois</b><small>Contratar e também trabalhar.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              {(account === 'professional' || account === 'both') && <label className="category-select">Sua especialidade<select value={selectedCategory?.id || ''} onChange={e => setSelectedCategory(services.find(s => s.id === Number(e.target.value)) || null)}><option value="">Selecione uma categoria</option>{services.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
              {!authMode && <button className="access-primary" onClick={() => openAuth('signup')}>Criar minha conta <Icon name="arrow" size={18}/></button>}
              {!authMode && <button className="access-login" onClick={() => openAuth('login')}>Já tenho uma conta. <b>Entrar</b></button>}
            </div>
            {authMode && <div className="auth-modal-backdrop" onClick={() => {setAuthMode(null);setMessage('');setMessageType('')}}>
            <div className="auth-modal" role="dialog" aria-modal="true" aria-label={authMode === 'signup' ? 'Cadastro no Serviço Certo' : 'Entrar no Serviço Certo'} onClick={e => e.stopPropagation()}>
              <button className="auth-modal-close" aria-label="Fechar" onClick={() => {setAuthMode(null);setMessage('');setMessageType('')}}>×</button>
              <div className="auth-panel">
              <div className="auth-panel-heading"><span className="section-kicker">{authMode === 'signup' ? 'NOVO CADASTRO' : 'BEM-VINDO DE VOLTA'}</span><h3>{authMode === 'signup' ? 'Crie seu acesso.' : 'Entre na sua conta.'}</h3><p>{authMode === 'signup' ? 'Seus dados ficam protegidos e sua conta é única.' : 'Acesse sua área do Serviço Certo.'}</p></div>
              <form className="auth-form" onSubmit={authMode === 'signup' ? handleSignup : handleLogin}>
                {authMode === 'signup' && <>
                  <label>Nome completo<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Seu nome" autoComplete="name" autoCapitalize="words" required/></label>
                  <label>Celular / WhatsApp<input type="tel" name="phone" value={phone} onChange={e => setPhone(formatPhone(e.target.value))} placeholder="(11) 99999-9999" autoComplete="tel" inputMode="tel" maxLength={15} required/></label>
                  {(account === 'professional' || account === 'both') && <>
                    <div className="form-subtitle">Seu perfil profissional</div>
                    <label>Profissão / especialidade<select value={selectedCategory?.id || ''} onChange={e => setSelectedCategory(services.find(s => s.active && s.id === Number(e.target.value)) || null)} required><option value="">Selecione sua especialidade</option>{services.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                    <label>Foto de perfil (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setAvatarFile(e.target.files?.[0] || null)}/><small>Uma foto sua ajuda o cliente a reconhecer quem vai atender.</small></label>
                    <div className="form-two-cols">
                      <label>Idade<input type="number" min="18" max="100" value={age} onChange={e => setAge(e.target.value)} placeholder="Sua idade" required/></label>
                      <label>Tempo de experiência<select value={yearsExperience} onChange={e => setYearsExperience(e.target.value)} required><option value="">Selecione</option><option value="0">Menos de 1 ano</option><option value="1">1 a 2 anos</option><option value="3">3 a 5 anos</option><option value="6">6 a 10 anos</option><option value="11">Mais de 10 anos</option></select></label>
                    </div>
                    <label>Bairro onde mora<input value={neighborhood} onChange={e => setNeighborhood(e.target.value)} placeholder="Ex.: Vila Mariana" required/></label>
                    <label>Fale um pouco sobre seu trabalho<textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Conte sua experiência, especialidades e como trabalha..." rows="4" maxLength="700"/></label>
                    <label>Fotos de serviços realizados (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => setPortfolioFiles(Array.from(e.target.files || []).slice(0,6))}/><small>Até 6 fotos. Serão exibidas no seu perfil.</small></label>
                    <label>Certificados e cursos (opcional)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple onChange={e => setCertificateFiles(Array.from(e.target.files || []).slice(0,5))}/><small>Até 5 arquivos. Os documentos ficam privados e só serão exibidos após validação e sua autorização.</small></label>
                  </>}
                </>}
                <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="email" required/></label>
                <label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required/></label>
                {authMode === 'signup' && <label>Confirmar senha<input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Digite novamente" autoComplete="new-password" minLength={6} required/></label>}
                <button className="access-primary" type="submit" disabled={loading}>{loading ? 'Aguarde...' : authMode === 'signup' ? 'Finalizar cadastro' : 'Entrar'} <Icon name="arrow" size={18}/></button>
              </form>
              {message && <div className={`auth-message ${messageType}`} role="status">{message}</div>}
              <div className="auth-footer">{authMode === 'signup' ? <>Já tem cadastro? <button onClick={() => openAuth('login')}>Entrar</button></> : <>Ainda não tem conta? <button onClick={() => openAuth('signup')}>Cadastre-se</button></>}</div>
              <button className="auth-cancel" onClick={() => {setAuthMode(null);setMessage('');setMessageType('')}}>Fechar</button>
            </div></div></div>}
          </div>
        </section>
        </> : <section className="professional-page">
          <div className="pro-page-hero"><span className="section-kicker">PARA QUEM FAZ ACONTECER</span><h1>Mais clientes.<br/><em>Mais oportunidades.</em></h1><p>Seu trabalho merece ser encontrado. Cadastre-se no Serviço Certo, apresente sua experiência e receba oportunidades de clientes que procuram profissionais em São Paulo.</p><button onClick={() => {setCurrentPage('home');openAuth('signup','professional',null)}}>Quero me cadastrar <Icon name="arrow" size={18}/></button><small>Cadastro gratuito nesta fase de lançamento.</small></div>
          <div className="pro-benefits"><article><span>01</span><h3>Encontre novos clientes</h3><p>Seja encontrado por pessoas que já estão procurando serviços como o seu.</p></article><article><span>02</span><h3>Apresente seu trabalho</h3><p>Mostre sua experiência, especialidades, fotos de serviços e cursos.</p></article><article><span>03</span><h3>Converse em um só lugar</h3><p>Receba pedidos e negocie diretamente pela plataforma, com histórico organizado.</p></article></div>
          <div className="pro-page-bottom"><h2>Valorize seu trabalho.<br/><em>Aumente suas oportunidades.</em></h2><button onClick={() => openAuth('signup','professional',null)}>Sou profissional — fazer cadastro <Icon name="arrow" size={18}/></button></div>
        </section>}
      </main>

      <footer className="site-footer"><div className="footer-main"><a className="brand footer-brand" href="#inicio"><span className="brand-mark"><Icon name="check" size={19}/></span><span>serviço<span className="brand-accent">certo</span></span></a><p>Conectando quem precisa a quem sabe fazer.</p><button type="button" className="back-top footer-pro-link" onClick={() => {setCurrentPage('professional');window.scrollTo(0,0)}}>Sou profissional →</button></div><div className="footer-bottom"><span>© 2026 Serviço Certo. Todos os direitos reservados.</span><span>Feito para facilitar a vida.</span></div></footer>

      <nav className="mobile-nav" aria-label="Navegação inferior"><button onClick={() => {setCurrentPage('home');window.scrollTo(0,0)}}><span>⌂</span>Início</button><button onClick={() => currentPage === 'home' ? document.getElementById('categorias')?.scrollIntoView({behavior:'smooth'}) : openAuth('signup','professional',null)}><Icon name="bolt" size={19}/>{currentPage === 'home' ? 'Serviços' : 'Cadastro'}</button><button onClick={() => {setCurrentPage(currentPage === 'home' ? 'professional' : 'home');window.scrollTo(0,0)}}><Icon name="user" size={19}/>{currentPage === 'home' ? 'Sou profissional' : 'Clientes'}</button></nav>
    </div>
  )
}
