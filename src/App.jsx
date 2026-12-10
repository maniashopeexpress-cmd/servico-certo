
import { useState } from 'react'
import { supabase } from './supabase'

const services = [
  { icon: '⚡', name: 'Eletricista', desc: 'Instalações e reparos elétricos', active: true },
  { icon: '❄️', name: 'Ar-condicionado', desc: 'Instalação e manutenção Split', active: true },
  { icon: '🚰', name: 'Encanador', desc: 'Reparos e instalações', active: false },
  { icon: '🎨', name: 'Pintor', desc: 'Pintura residencial', active: false },
  { icon: '🪚', name: 'Marceneiro', desc: 'Móveis e consertos', active: false },
  { icon: '🔑', name: 'Chaveiro', desc: 'Chaves e fechaduras', active: false },
]

function formatPhone(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11)

  if (digits.length === 0) return ''
  if (digits.length <= 2) return `(${digits}`

  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  }

  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}.${digits.slice(6)}`
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}.${digits.slice(7)}`
}

export default function App() {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState('')
  const [account, setAccount] = useState('client')

  const [authMode, setAuthMode] = useState(null)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pendingVerification, setPendingVerification] = useState(false)
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')

  const filtered = services.filter(service =>
    service.name.toLowerCase().includes(search.toLowerCase())
  )

  function openAuth(mode) {
    setAuthMode(mode)
    setMessage('')
    setMessageType('')

    document.getElementById('cadastro')?.scrollIntoView({
      behavior: 'smooth'
    })
  }

  async function handleSignup(e) {
    e.preventDefault()
    setMessage('')
    setMessageType('')
    setPendingVerification(false)
    setOtp('')

    if (!fullName.trim()) {
      setMessage('Informe seu nome completo.')
      setMessageType('error')
      return
    }

    const phoneDigits = phone.replace(/\D/g, '')

    if (phoneDigits.length !== 11) {
      setMessage('Informe um telefone celular válido com DDD.')
      setMessageType('error')
      return
    }

    if (password.length < 6) {
      setMessage('A senha precisa ter pelo menos 6 caracteres.')
      setMessageType('error')
      return
    }

    if (password !== confirmPassword) {
      setMessage('As senhas não são iguais.')
      setMessageType('error')
      return
    }

    setLoading(true)

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            account_type: account
          }
        }
      })

      if (error) throw error

      // Avisa a administração sobre o novo cadastro. A confirmação de endereço
      // continua sendo gerenciada pelo Supabase Auth.
      try {
        const notification = await fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'signup',
            name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            accountType: account
          })
        })
        if (!notification.ok) {
          console.warn('Cadastro concluído, mas a notificação administrativa não foi enviada.')
        }
      } catch (notificationError) {
        console.warn('Não foi possível enviar a notificação administrativa:', notificationError)
      }

      if (data.user && !data.session) {
        setPendingVerification(true)
        setMessage(
          `Cadastro iniciado! Enviamos um código de 6 dígitos para ${email.trim()}. Informe o código abaixo para confirmar seu e-mail e ativar a conta.`
        )
        setMessageType('success')
      } else {
        setMessage(
          'Conta criada com sucesso! Você já pode acessar o Serviço Certo.'
        )
        setMessageType('success')
      }

      setPassword('')
      setConfirmPassword('')
    } catch (error) {
      setMessage(
        error.message === 'User already registered'
          ? 'Este e-mail já possui cadastro. Tente entrar na sua conta.'
          : `Não foi possível criar sua conta: ${error.message}`
      )
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault()
    setMessage('')
    setMessageType('')

    const token = otp.replace(/\\D/g, '')
    if (token.length !== 6) {
      setMessage('Digite os 6 números do código recebido.')
      setMessageType('error')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: 'signup'
      })
      if (error) throw error

      setPendingVerification(false)
      setOtp('')
      setMessage('E-mail confirmado! Sua conta do Serviço Certo está ativada.')
      setMessageType('success')
    } catch (error) {
      setMessage(`Não foi possível confirmar o código: ${error.message}`)
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  async function handleResendOtp() {
    setMessage('')
    setMessageType('')
    setLoading(true)
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim()
      })
      if (error) throw error
      setMessage('Se o endereço estiver aguardando confirmação, um novo código foi enviado.')
      setMessageType('success')
    } catch (error) {
      setMessage(`Não foi possível reenviar o código: ${error.message}`)
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  async function handleLogin(e) {
    e.preventDefault()
    setMessage('')
    setMessageType('')
    setLoading(true)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      })

      if (error) throw error

      setMessage('Login realizado com sucesso!')
      setMessageType('success')
      setPassword('')
    } catch (error) {
      setMessage(
        error.message === 'Invalid login credentials'
          ? 'E-mail ou senha incorretos. Se você acabou de se cadastrar, confirme primeiro seu e-mail.'
          : `Não foi possível entrar: ${error.message}`
      )
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app">
      <header className="header">
        <a href="#" className="logo">
          <span className="logo-icon">✓</span>
          <span>Serviço <b>Certo</b></span>
        </a>

        <button className="login" onClick={() => openAuth('login')}>
          Entrar
        </button>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="tag">SEU SERVIÇO, RESOLVIDO!</span>

            <h1>
              Precisou de um serviço?<br />
              <span>A gente conecta você!</span>
            </h1>

            <p>
              Encontre profissionais para sua casa com praticidade,
              segurança e confiança.
            </p>

            <div className="search-box">
              <span>🔎</span>

              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Qual serviço você precisa?"
              />

              <button
                onClick={() =>
                  document.getElementById('servicos')?.scrollIntoView({
                    behavior: 'smooth'
                  })
                }
              >
                Buscar
              </button>
            </div>

            <div className="hero-note">
              ✓ Clientes grátis &nbsp; ✓ Profissionais avaliados
            </div>
          </div>

          <div className="hero-art">
            <div className="art-circle">
              <span>🧰</span>
            </div>

            <div className="floating-card">
              ⭐ Profissionais de confiança
            </div>
          </div>
        </section>

        <section className="services" id="servicos">
          <div className="section-heading">
            <div>
              <span className="tag">ENCONTRE O QUE PRECISA</span>
              <h2>O que você está procurando?</h2>
              <p>Escolha uma categoria para começar.</p>
            </div>
          </div>

          <div className="service-grid">
            {filtered.map(service => (
              <button
                className={`service-card ${
                  selected === service.name ? 'selected' : ''
                }`}
                key={service.name}
                onClick={() => setSelected(service.name)}
              >
                <span className="service-icon">{service.icon}</span>
                <strong>{service.name}</strong>
                <small>{service.desc}</small>

                <span className="service-status">
                  {service.active ? 'Disponível em breve' : 'Em breve'}
                </span>
              </button>
            ))}
          </div>

          {filtered.length === 0 && <p>Nenhum serviço encontrado.</p>}

          {selected && (
            <div className="selection">
              Você selecionou: <b>{selected}</b>

              <button onClick={() => openAuth('signup')}>
                Continuar
              </button>
            </div>
          )}
        </section>

        <section className="how">
          <span className="tag">SIMPLES ASSIM</span>
          <h2>Como funciona?</h2>

          <div className="steps">
            <div>
              <span>1</span>
              <h3>Escolha o serviço</h3>
              <p>Informe o que você precisa.</p>
            </div>

            <div>
              <span>2</span>
              <h3>Receba propostas</h3>
              <p>Converse com profissionais.</p>
            </div>

            <div>
              <span>3</span>
              <h3>Contrate com confiança</h3>
              <p>Acompanhe seu serviço.</p>
            </div>
          </div>
        </section>

        <section className="register" id="cadastro">
          <span className="tag">FAÇA PARTE</span>
          <h2>Vamos começar?</h2>
          <p>Escolha como deseja utilizar o Serviço Certo.</p>

          <div className="account-options">
            <button
              className={account === 'client' ? 'account active' : 'account'}
              onClick={() => setAccount('client')}
            >
              🏠 <b>Sou cliente</b>
              <small>Quero encontrar profissionais</small>
            </button>

            <button
              className={account === 'professional' ? 'account active' : 'account'}
              onClick={() => setAccount('professional')}
            >
              🧑‍🔧 <b>Sou profissional</b>
              <small>Quero oferecer meus serviços</small>
            </button>
          </div>

          {!authMode && (
            <div className="auth-actions">
              <button
                className="register-button"
                onClick={() => openAuth('signup')}
              >
                Criar minha conta
              </button>

              <button
                className="auth-toggle"
                onClick={() => openAuth('login')}
              >
                Já tenho uma conta. Entrar
              </button>
            </div>
          )}

          {authMode && (
            <div className="auth-panel">
              <h3>
                {authMode === 'signup'
                  ? 'Criar minha conta'
                  : 'Entrar na minha conta'}
              </h3>

              <p>
                {authMode === 'signup'
                  ? account === 'client'
                    ? 'Cadastre-se para encontrar profissionais.'
                    : 'Cadastre-se para oferecer seus serviços.'
                  : 'Acesse sua conta no Serviço Certo.'}
              </p>

              {pendingVerification ? (
                <form className="auth-form" onSubmit={handleVerifyOtp}>
                  <label>
                    Código de confirmação
                    <input
                      type="text"
                      value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                    />
                  </label>
                  <button className="register-button auth-submit" type="submit" disabled={loading}>
                    {loading ? 'Verificando...' : 'Confirmar e-mail'}
                  </button>
                  <button className="auth-toggle" type="button" onClick={handleResendOtp} disabled={loading}>
                    Reenviar código
                  </button>
                </form>
              ) : (
              <form
                className="auth-form"
                onSubmit={
                  authMode === 'signup' ? handleSignup : handleLogin
                }
              >
                {authMode === 'signup' && (
                  <>
                    <label>
                      Nome completo
                      <input
                        type="text"
                        value={fullName}
                        onChange={e => setFullName(e.target.value)}
                        placeholder="Digite seu nome completo"
                        autoComplete="name"
                        required
                      />
                    </label>

                    <label>
                      Telefone / WhatsApp
                      <input
                        type="tel"
                        value={phone}
                        onChange={e => setPhone(formatPhone(e.target.value))}
                        placeholder="(11) 97126.1618"
                        autoComplete="tel"
                        maxLength={15}
                        inputMode="numeric"
                        required
                      />
                    </label>
                  </>
                )}

                <label>
                  E-mail
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="seuemail@exemplo.com"
                    autoComplete="email"
                    required
                  />
                </label>

                <label>
                  Senha
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    autoComplete={
                      authMode === 'signup'
                        ? 'new-password'
                        : 'current-password'
                    }
                    minLength={6}
                    required
                  />
                </label>

                {authMode === 'signup' && (
                  <label>
                    Confirmar senha
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Digite a senha novamente"
                      autoComplete="new-password"
                      minLength={6}
                      required
                    />
                  </label>
                )}

                <button
                  className="register-button auth-submit"
                  type="submit"
                  disabled={loading}
                >
                  {loading
                    ? 'Aguarde...'
                    : authMode === 'signup'
                      ? 'Finalizar cadastro'
                      : 'Entrar'}
                </button>
              </form>
              )}

              {message && (
                <div className={`auth-message ${messageType}`}>
                  {message}
                </div>
              )}

              <div className="auth-footer">
                {authMode === 'signup' ? (
                  <>
                    Já possui cadastro?{' '}
                    <button onClick={() => openAuth('login')}>
                      Faça login
                    </button>
                  </>
                ) : (
                  <>
                    Ainda não tem conta?{' '}
                    <button onClick={() => openAuth('signup')}>
                      Cadastre-se
                    </button>
                  </>
                )}
              </div>

              <button
                className="auth-cancel"
                onClick={() => {
                  setAuthMode(null)
                  setMessage('')
                  setMessageType('')
                }}
              >
                Voltar
              </button>
            </div>
          )}

          {messageType === 'success' && !authMode && (
            <div className="auth-message success">{message}</div>
          )}
        </section>
      </main>

      <footer>
        <a href="#" className="logo">
          <span className="logo-icon">✓</span> Serviço <b>Certo</b>
        </a>

        <p>Conectando quem precisa a quem sabe fazer.</p>

        <small>© 2026 Serviço Certo. Todos os direitos reservados.</small>
      </footer>
    </div>
  )
}
