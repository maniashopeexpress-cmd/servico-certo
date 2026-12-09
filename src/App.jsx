import { useState } from 'react'

const services = [
  { icon: '⚡', name: 'Eletricista', desc: 'Instalações e reparos elétricos', active: true },
  { icon: '❄️', name: 'Ar-condicionado', desc: 'Instalação e manutenção Split', active: true },
  { icon: '🚰', name: 'Encanador', desc: 'Reparos e instalações', active: false },
  { icon: '🎨', name: 'Pintor', desc: 'Pintura residencial', active: false },
  { icon: '🪚', name: 'Marceneiro', desc: 'Móveis e consertos', active: false },
  { icon: '🔑', name: 'Chaveiro', desc: 'Chaves e fechaduras', active: false },
]

export default function App() {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState('')
  const [account, setAccount] = useState('client')

  const filtered = services.filter(service =>
    service.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="app">
      <header className="header">
        <a href="#" className="logo">
          <span className="logo-icon">✓</span>
          <span>Serviço <b>Certo</b></span>
        </a>
        <button className="login" onClick={() => document.getElementById('cadastro').scrollIntoView({ behavior: 'smooth' })}>
          Entrar
        </button>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="tag">SEU SERVIÇO, RESOLVIDO!</span>
            <h1>Precisou de um serviço?<br />
              <span>A gente conecta você!</span>
            </h1>
            <p>Encontre profissionais para sua casa com praticidade, segurança e confiança.</p>

            <div className="search-box">
              <span>🔎</span>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Qual serviço você precisa?"
              />
              <button onClick={() => document.getElementById('servicos').scrollIntoView({ behavior: 'smooth' })}>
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
            <div className="floating-card">⭐ Profissionais de confiança</div>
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
                className={`service-card ${selected === service.name ? 'selected' : ''}`}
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
              <button onClick={() => document.getElementById('cadastro').scrollIntoView({ behavior: 'smooth' })}>
                Continuar
              </button>
            </div>
          )}
        </section>

        <section className="how">
          <span className="tag">SIMPLES ASSIM</span>
          <h2>Como funciona?</h2>
          <div className="steps">
            <div><span>1</span><h3>Escolha o serviço</h3><p>Informe o que você precisa.</p></div>
            <div><span>2</span><h3>Receba propostas</h3><p>Converse com profissionais.</p></div>
            <div><span>3</span><h3>Contrate com confiança</h3><p>Acompanhe seu serviço.</p></div>
          </div>
        </section>

        <section className="register" id="cadastro">
          <span className="tag">FAÇA PARTE</span>
          <h2>Vamos começar?</h2>
          <p>Escolha como deseja utilizar o Serviço Certo.</p>

          <div className="account-options">
            <button className={account === 'client' ? 'account active' : 'account'} onClick={() => setAccount('client')}>
              🏠 <b>Sou cliente</b>
              <small>Quero encontrar profissionais</small>
            </button>
            <button className={account === 'professional' ? 'account active' : 'account'} onClick={() => setAccount('professional')}>
              🧑‍🔧 <b>Sou profissional</b>
              <small>Quero oferecer meus serviços</small>
            </button>
          </div>

          <button className="register-button" onClick={() => alert('Cadastro será ativado na próxima etapa!')}>
            Criar minha conta
          </button>
        </section>
      </main>

      <footer>
        <a href="#" className="logo"><span className="logo-icon">✓</span> Serviço <b>Certo</b></a>
        <p>Conectando quem precisa a quem sabe fazer.</p>
        <small>© 2026 Serviço Certo. Todos os direitos reservados.</small>
      </footer>
    </div>
  )
}
