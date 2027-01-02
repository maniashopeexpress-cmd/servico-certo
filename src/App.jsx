import { Fragment, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

// Mantém os links de autenticação no ambiente de teste atual.
const AUTH_REDIRECT_URL = window.location.origin

function formatPortalDisplayName(value) {
  const parts = String(value || '').trim().split(/\\s+/).filter(Boolean)
  if (parts.length <= 1) return parts[0] || ''
  return parts[0] + ' ' + parts[parts.length - 1]
}

function formatSelectedServices(values) {
  const items = (Array.isArray(values) ? values : [])
    .map(value => String(value || '').replace(/^(?:Serviço|Equipamento):\\s*/i, '').trim())
    .filter(Boolean)
  return items.sort((a, b) => {
    const original = (value) => String(value || '')
    const source = (Array.isArray(values) ? values : [])
    const aRaw = source.find(value => original(value).replace(/^(?:Serviço|Equipamento):\\s*/i, '').trim() === a) || ''
    const bRaw = source.find(value => original(value).replace(/^(?:Serviço|Equipamento):\\s*/i, '').trim() === b) || ''
    const rank = value => /^Equipamento:/i.test(String(value)) ? 0 : /^Serviço:/i.test(String(value)) ? 1 : 2
    return rank(aRaw) - rank(bRaw)
  }).join(' · ')
}

async function attachSignedPhotoItems(opportunities) {
  const paths = [...new Set((opportunities || []).flatMap(item => Array.isArray(item.photo_paths) ? item.photo_paths : []))]
  if (!paths.length) return (opportunities || []).map(item => ({ ...item, photoItems: [], photoError: '' }))
  const { data, error } = await supabase.storage.from('service-request-photos').createSignedUrls(paths, 3600)
  if (error) {
    console.warn('Não foi possível gerar os links temporários das fotos das oportunidades:', error)
    return (opportunities || []).map(item => ({ ...item, photoItems: [], photoError: item.photo_paths?.length ? 'Não foi possível carregar as fotos agora.' : '' }))
  }
  const urlsByPath = new Map((data || []).map((file, index) => [paths[index], file.signedUrl]))
  return (opportunities || []).map(item => ({
    ...item,
    photoItems: (Array.isArray(item.photo_paths) ? item.photo_paths : [])
      .map(path => ({ path, url: urlsByPath.get(path) }))
      .filter(photo => photo.url),
    photoError: '',
  }))
}

function RequestPhotoGallery({ photos, requestId }) {
  if (!photos?.length) return null
  return <div aria-label="Fotos do serviço" style={{ margin: '10px 0 13px' }}>
    <strong style={{ display: 'block', color: '#16324f', fontSize: 13, marginBottom: 7 }}>Fotos do serviço</strong>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, maxWidth: 420 }}>
      {photos.map((photo, index) => <a key={photo.path} href={photo.url} target="_blank" rel="noreferrer" aria-label={'Ampliar foto ' + (index + 1) + ' do pedido ' + requestId} style={{ display: 'block', aspectRatio: '1 / 1', overflow: 'hidden', borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
        <img src={photo.url} alt={'Foto ' + (index + 1) + ' do serviço do pedido ' + requestId} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}/>
      </a>)}
    </div>
  </div>
}

async function cacheCepCoordinates(cep) {
  const digits = String(cep || '').replace(/\D/g, '')
  const { data, error } = await supabase.functions.invoke('resolve-postal-code', { body: { cep: digits } })
  if (error) throw error
  if (!data?.success) throw new Error(data?.error || 'Não foi possível localizar as coordenadas deste CEP.')
  return true
}

const featuredSaoPauloNeighborhoods = [
  "Aclimação", "Água Branca", "Alto de Pinheiros", "Bela Vista", "Belém",
  "Bixiga", "Bom Retiro", "Brás", "Brooklin", "Butantã", "Cambuci",
  "Campo Belo", "Campo Grande", "Campo Limpo", "Carrão", "Casa Verde",
  "Cerqueira César", "Consolação", "Cursino", "Freguesia do Ó", "Grajaú",
  "Higienópolis", "Ipiranga", "Itaim Bibi", "Itaim Paulista", "Itaquera",
  "Jabaquara", "Jaçanã", "Jaguaré", "Jardim América", "Jardim Anália Franco",
  "Jardim Europa", "Jardim Paulista", "Jardim Paulistano", "Jardim São Luís",
  "Lapa", "Liberdade", "Limão", "Moema", "Mooca", "Morumbi", "Parelheiros",
  "Pari", "Penha", "Perdizes", "Pinheiros", "Pirituba", "Pompeia",
  "República", "Santana", "Santo Amaro", "Saúde", "Sacomã", "Santa Cecília",
  "Tatuapé", "Tremembé", " Tucuruvi", "Vila Andrade", "Vila Formosa",
  "Vila Guilherme", "Vila Leopoldina", "Vila Mariana", "Vila Matilde",
  "Vila Medeiros", "Vila Olímpia", "Vila Prudente", "Vila Sônia"
].map(name => name.trim())

const saoPauloNeighborhoods = [
  "Aclimação",
  "Água Branca",
  "Água Fria",
  "Água Funda",
  "Água Rasa",
  "Alto da Boa Vista",
  "Alto da Lapa",
  "Alto da Mooca",
  "Alto da Riviera",
  "Alto de Pinheiros",
  "Alto do Pari",
  "Altos de Vila Prudente",
  "Americanópolis",
  "Anhangüera",
  "Aricanduva",
  "Artur Alvim",
  "Associação Sobradinho",
  "Balneário Dom Carlos",
  "Balneário Mar Paulista",
  "Balneário São Francisco",
  "Balneário São José",
  "Barra Funda",
  "Barragem",
  "Barro Branco (Zona Norte)",
  "Bela Aliança",
  "Bela Vista",
  "Belenzinho",
  "Boaçava",
  "Bom Retiro",
  "Bororé",
  "Bortolândia",
  "Bosque da Saúde",
  "Brás",
  "Brasilândia",
  "Brooklin Novo",
  "Brooklin Paulista",
  "Burgo Paulista",
  "Butantã",
  "Cachoeirinha",
  "Cambuci",
  "Campininha",
  "Campo Belo",
  "Campo Grande",
  "Campo Limpo",
  "Campos Elíseos",
  "Cangaíba",
  "Canindé",
  "Cantinho do Céu",
  "Capão do Embira",
  "Capão Redondo",
  "Capela do Socorro",
  "Carandiru",
  "Casa Verde",
  "Casa Verde Alta",
  "Casa Verde Baixa",
  "Casa Verde Média",
  "Catumbi",
  "Caxingui",
  "Centro",
  "Cerqueira César",
  "Chácara Bandeirantes",
  "Chácara Belenzinho",
  "Chácara Bosque do Sol",
  "Chácara Califórnia",
  "Chácara Cocaia",
  "Chácara Cruzeiro do Sul",
  "Chácara da Enseada",
  "Chácara das Corujas",
  "Chácara do Conde",
  "Chácara do Sol",
  "Chácara Dona Olívia",
  "Chácara Figueira Grande",
  "Chácara Flora",
  "Chácara Flórida",
  "Chácara Gaivotas",
  "Chácara Inglesa",
  "Chácara Itaim",
  "Chácara Japonesa",
  "Chácara Jaraguá",
  "Chácara Mafalda",
  "Chácara Maria Trindade",
  "Chácara Meyer",
  "Chácara Monte Alegre",
  "Chácara Monte Sol",
  "Chácara Morro Alto",
  "Chácara Nani",
  "Chácara Nossa Senhora Aparecida",
  "Chácara Nossa Senhora do Bom Conselho",
  "Chácara Pirajussara",
  "Chácara Santa Etelvina",
  "Chácara Santa Maria",
  "Chácara Santana",
  "Chácara Santo Antônio (Zona Leste)",
  "Chácara Santo Antônio (Zona Sul)",
  "Chácara Santo Hubertus",
  "Chácara São João",
  "Chácara São Silvestre",
  "Chácara Seis de Outubro",
  "Chácara Tatuapé",
  "Chácara Três Meninas",
  "Chácara Vista Alegre",
  "Chora Menino",
  "Cidade Ademar",
  "Cidade Antônio Estevão de Carvalho",
  "Cidade Auxiliadora",
  "Cidade Centenário",
  "Cidade Continental",
  "Cidade D'Abril",
  "Cidade de Deus",
  "Cidade Domitila",
  "Cidade dos Bandeirantes",
  "Cidade Dutra",
  "Cidade Ipava",
  "Cidade Jardim",
  "Cidade Júlia",
  "Cidade Kemel",
  "Cidade Líder",
  "Cidade Luz",
  "Cidade Mãe do Céu",
  "Cidade Monções",
  "Cidade Nitro Operária",
  "Cidade Nitro Química",
  "Cidade Nova América",
  "Cidade Nova Heliópolis",
  "Cidade Nova São Miguel",
  "Cidade Patriarca",
  "Cidade Popular",
  "Cidade São Francisco",
  "Cidade São Mateus",
  "Cidade São Miguel",
  "Cidade Satélite Santa Bárbara",
  "Cidade Tiradentes",
  "Cidade Vargas",
  "Cipó do Meio",
  "City América",
  "Cohab Monet",
  "Colônia (Zona Leste)",
  "Colônia (Zona Sul)",
  "Condomínio Jequirituba",
  "Conjunto City Jaraguá",
  "Conjunto Habitacional A E Carvalho",
  "Conjunto Habitacional Águia de Haia",
  "Conjunto Habitacional Barreira Grande",
  "Conjunto Habitacional Barro Branco I",
  "Conjunto Habitacional Barro Branco II",
  "Conjunto Habitacional Brigadeiro Eduardo Gomes",
  "Conjunto Habitacional Brigadeiro Faria Lima",
  "Conjunto Habitacional Castro Alves",
  "Conjunto Habitacional Fazenda do Carmo",
  "Conjunto Habitacional Inácio Monteiro",
  "Conjunto Habitacional Instituto Adventista",
  "Conjunto Habitacional Jardim São Bento",
  "Conjunto Habitacional Jova Rural",
  "Conjunto Habitacional Juscelino Kubitschek",
  "Conjunto Habitacional Marechal Mascarenhas de Morais",
  "Conjunto Habitacional Padre José de Anchieta",
  "Conjunto Habitacional Padre Manoel da Nóbrega",
  "Conjunto Habitacional Padre Manoel de Paiva",
  "Conjunto Habitacional Parque Valo Velho II",
  "Conjunto Habitacional Pirajussara",
  "Conjunto Habitacional Recanto dos Humildes",
  "Conjunto Habitacional Santa Etelvina II",
  "Conjunto Habitacional Santa Etelvina III",
  "Conjunto Habitacional Sitio Conceição",
  "Conjunto Habitacional Teotonio Vilela",
  "Conjunto Habitacional Turística",
  "Conjunto Habitacional Vila Nova Cachoeirinha",
  "Conjunto Promorar Estrada da Parada",
  "Conjunto Promorar Raposo Tavares",
  "Conjunto Promorar Rio Claro",
  "Conjunto Promorar São Luis",
  "Conjunto Promorar Sapopemba",
  "Conjunto Promorar Vila Maria III",
  "Conjunto Residencial Alpes do Jaraguá",
  "Conjunto Residencial Bandeirantes",
  "Conjunto Residencial Butantã",
  "Conjunto Residencial Elisio Teixeira Leite",
  "Conjunto Residencial Ingai",
  "Conjunto Residencial Jardim Canaã",
  "Conjunto Residencial José Bonifácio",
  "Conjunto Residencial Morada do Sol",
  "Conjunto Residencial Novo Pacaembu",
  "Conjunto Residencial Paraíso",
  "Conjunto Residencial Prestes Maia",
  "Conjunto Residencial Sabará - Campo Grande",
  "Conjunto Residencial Salvador Tolezani",
  "Conjunto Residencial Santa Terezinha",
  "Conjunto Residencial Sitio Oratório",
  "Conjunto Residencial Vista Verde",
  "Consolação",
  "Copacabana",
  "Cupecê",
  "Cursino",
  "Educandário",
  "Eldorado",
  "Embura",
  "Engenheiro Goulart",
  "Engenheiro Marsilac",
  "Ermelino Matarazzo",
  "Estância Jaraguá",
  "Estância Mirim",
  "Estância Tangara",
  "Fazenda Aricanduva",
  "Fazenda da Juta",
  "Fazenda Itaim",
  "Fazenda Morumbi",
  "Ferreira",
  "Flor da Cantareira",
  "Freguesia do Ó",
  "Furnas",
  "Gleba do Pêssego",
  "Granja Julieta",
  "Granja Nossa Senhora Aparecida",
  "Guacuri",
  "Guaianazes",
  "Guaiaúna",
  "Guapira",
  "Guarapiranga",
  "Higienópolis",
  "Horto",
  "Horto Florestal",
  "Ibirapuera",
  "Imirim",
  "Indianópolis",
  "Instituto de Previdência",
  "Interlagos",
  "Ipiranga",
  "Itaberaba",
  "Itaim Bibi",
  "Itaim Paulista",
  "Itaquera",
  "Jabaquara",
  "Jaçanã",
  "Jaguaré",
  "Jaraguá",
  "Jardim Adelaide",
  "Jardim Adelfiore",
  "Jardim Adélia",
  "Jardim Adhemar de Barros",
  "Jardim Adutora",
  "Jardim Aeroporto",
  "Jardim Aida",
  "Jardim Aimoré",
  "Jardim Aladim",
  "Jardim Alfredo",
  "Jardim Almanara",
  "Jardim Almeida",
  "Jardim Almeida Prado",
  "Jardim Alpino",
  "Jardim Alto Alegre (São Rafael)",
  "Jardim Alto Alegre (Zona Leste)",
  "Jardim Alto Paulistano",
  "Jardim Alto Pedroso",
  "Jardim Alvina",
  "Jardim Alviverde",
  "Jardim Alvorada (Zona Norte)",
  "Jardim Alvorada (Zona Oeste)",
  "Jardim Alvorada (Zona Sul)",
  "Jardim Alzira",
  "Jardim Amália",
  "Jardim Amaralina",
  "Jardim América",
  "Jardim América da Penha",
  "Jardim Ampliação",
  "Jardim Ana Lúcia",
  "Jardim Ana Maria",
  "Jardim Ana Rosa",
  "Jardim Anália Franco",
  "Jardim Andaraí",
  "Jardim Ângela (Zona Leste)",
  "Jardim Ângela (Zona Sul)",
  "Jardim Angelina",
  "Jardim Anhangüera",
  "Jardim Antártica",
  "Jardim Aparecida",
  "Jardim Apuana",
  "Jardim Apurá",
  "Jardim Aracati",
  "Jardim Arantes",
  "Jardim Arco-Iris",
  "Jardim Aricanduva",
  "Jardim Aristocrata",
  "Jardim Arize",
  "Jardim Arizona",
  "Jardim Arpoador",
  "Jardim Artur Alvim",
  "Jardim Ataliba Leonel",
  "Jardim Atlântico",
  "Jardim Augusta",
  "Jardim Augusto",
  "Jardim Áurea",
  "Jardim Aurélia",
  "Jardim Aurélio",
  "Jardim Aurora (Zona Leste)",
  "Jardim Avelino",
  "Jardim Avenida",
  "Jardim Azano I",
  "Jardim Azano II",
  "Jardim Bandeirante (São Rafael)",
  "Jardim Bandeirantes",
  "Jardim Bandeirantes (Zona Norte)",
  "Jardim Bartira",
  "Jardim Batalha",
  "Jardim Beatriz",
  "Jardim Beatriz (Zona Leste)",
  "Jardim Bela Vista (Zona Norte)",
  "Jardim Bela Vista (Zona Sul)",
  "Jardim Belaura",
  "Jardim Belcito",
  "Jardim Belém",
  "Jardim Bélgica",
  "Jardim Benfica",
  "Jardim Bichinhos",
  "Jardim Boa Esperança",
  "Jardim Boa Vista (Zona Oeste)",
  "Jardim Boa Vista (Zona Sul)",
  "Jardim Bom Clima",
  "Jardim Bom Pastor",
  "Jardim Bom Refúgio",
  "Jardim Bonfiglioli",
  "Jardim Bonito",
  "Jardim Borba Gato",
  "Jardim Botucatu",
  "Jardim Brasil (Zona Norte)",
  "Jardim Brasil (Zona Sul)",
  "Jardim Brasil Novo",
  "Jardim Brasília",
  "Jardim Brasília (Zona Leste)",
  "Jardim Brasília (Zona Norte)",
  "Jardim Britânia",
  "Jardim Bronzato",
  "Jardim Buriti",
  "Jardim Caboré",
  "Jardim Cabuçu",
  "Jardim Cachoeira",
  "Jardim Caguassu",
  "Jardim Camargo Novo",
  "Jardim Cambara",
  "Jardim Campinas",
  "Jardim Campo dos Ferreiros",
  "Jardim Campo Grande",
  "Jardim Campo Limpo",
  "Jardim Campo Limpo (Zona Norte)",
  "Jardim Campos",
  "Jardim Capão Redondo",
  "Jardim Capela",
  "Jardim Capelinha",
  "Jardim Caravelas",
  "Jardim Carlu",
  "Jardim Carolina",
  "Jardim Carombé",
  "Jardim Casa Grande",
  "Jardim Casa Pintada",
  "Jardim Casablanca",
  "Jardim Castelo",
  "Jardim Castro Alves",
  "Jardim Catanduva",
  "Jardim Catarina",
  "Jardim Cecy",
  "Jardim Celeste",
  "Jardim Célia",
  "Jardim Célia (Zona Sul)",
  "Jardim Centenário",
  "Jardim Chácaras Oriente",
  "Jardim Cibele",
  "Jardim Cidade Pirituba",
  "Jardim Cidália",
  "Jardim Cinco de Julho",
  "Jardim Clara Regina",
  "Jardim Clarice",
  "Jardim Cláudia",
  "Jardim Cleide",
  "Jardim Clímax",
  "Jardim Cliper",
  "Jardim Coimbra",
  "Jardim Colibri",
  "Jardim Colombo",
  "Jardim Colonial",
  "Jardim Colorado",
  "Jardim Comercial",
  "Jardim Concórdia",
  "Jardim Consórcio",
  "Jardim Copacabana",
  "Jardim Cordeiro",
  "Jardim Corisco",
  "Jardim Cotching",
  "Jardim Cotiana",
  "Jardim Cotinha",
  "Jardim Cris",
  "Jardim Cristal",
  "Jardim Cristália",
  "Jardim Cristina",
  "Jardim Cruz do Corisco",
  "Jardim Cruzeiro",
  "Jardim D'Abril",
  "Jardim da Cachoeira",
  "Jardim da Campina",
  "Jardim da Conquista (Zona Leste)",
  "Jardim da Conquista (Zona Oeste)",
  "Jardim da Glória",
  "Jardim da Laranjeira (Zona Leste)",
  "Jardim da Pedreira",
  "Jardim da Saúde",
  "Jardim Dalmo",
  "Jardim Damasceno",
  "Jardim Danfer",
  "Jardim Danubio Azul",
  "Jardim das Acácias",
  "Jardim das Bandeiras",
  "Jardim das Camélias",
  "Jardim das Camélias (Zona Sul)",
  "Jardim das Carmelitas",
  "Jardim das Esmeraldas",
  "Jardim das Flores",
  "Jardim das Fontes",
  "Jardim das Graças",
  "Jardim das Imbuias",
  "Jardim das Laranjeiras",
  "Jardim das Laranjeiras (Zona Sul)",
  "Jardim das Oliveiras",
  "Jardim das Oliveiras (Zona Sul)",
  "Jardim das Palmas",
  "Jardim das Palmeiras",
  "Jardim das Palmeiras (Zona Sul)",
  "Jardim das Pedras",
  "Jardim das Pedras(Zona Sul)",
  "Jardim das Praias",
  "Jardim das Rosas (Iguatemi)",
  "Jardim das Rosas (Zona Leste)",
  "Jardim das Rosas (Zona Norte)",
  "Jardim das Rosas (Zona Sul)",
  "Jardim das Vertentes",
  "Jardim Daysy",
  "Jardim de Lorenzo",
  "Jardim Denise",
  "Jardim Dinar",
  "Jardim Dinorah",
  "Jardim Dionisio",
  "Jardim do Alto",
  "Jardim do Campo",
  "Jardim do Carmo",
  "Jardim do Centro",
  "Jardim do Colégio",
  "Jardim do Colégio (Zona Norte)",
  "Jardim do Divino",
  "Jardim do Lago",
  "Jardim do Russo",
  "Jardim do Tiro",
  "Jardim Dom Bosco",
  "Jardim Dom Fernando",
  "Jardim Dom José",
  "Jardim Domitila",
  "Jardim Dona Deolinda",
  "Jardim Dona Sinhá",
  "Jardim Donária",
  "Jardim dos Álamos",
  "Jardim dos Bichinhos",
  "Jardim dos Cataldis",
  "Jardim dos Estados",
  "Jardim dos Eucaliptos",
  "Jardim dos Francos",
  "Jardim dos Ipês",
  "Jardim dos Lagos",
  "Jardim dos Manacás",
  "Jardim dos Prados",
  "Jardim Dracena",
  "Jardim Duprat",
  "Jardim Edda",
  "Jardim Edi",
  "Jardim Edilene",
  "Jardim Edith",
  "Jardim Egle",
  "Jardim Elba",
  "Jardim Eledy",
  "Jardim Eliana",
  "Jardim Eliane",
  "Jardim Elisa Maria",
  "Jardim Elisio",
  "Jardim Eliza",
  "Jardim Elizabeth",
  "Jardim Ellus",
  "Jardim Elza",
  "Jardim Ernestina",
  "Jardim Esmeralda",
  "Jardim Esmeralda (Zona Sul)",
  "Jardim Ester",
  "Jardim Ester Yolanda",
  "Jardim Estrela D'alva",
  "Jardim Etelvina",
  "Jardim Europa",
  "Jardim Eva",
  "Jardim Everest",
  "Jardim Fanganiello",
  "Jardim Faria Lima",
  "Jardim Felicidade (Zona Norte)",
  "Jardim Felicidade (Zona Oeste)",
  "Jardim Fernandes",
  "Jardim Figueira Grande",
  "Jardim Filhos da Terra",
  "Jardim Flor de Maio",
  "Jardim Floresta",
  "Jardim Flórida Paulista",
  "Jardim Fluminense",
  "Jardim Fontalis",
  "Jardim Fonte do Morumbi",
  "Jardim Franca",
  "Jardim Francisco Mendes",
  "Jardim Fraternidade",
  "Jardim Fujihara",
  "Jardim Galli",
  "Jardim Germânia",
  "Jardim Gianetti",
  "Jardim Gilberto",
  "Jardim Gilda Maria",
  "Jardim Gonzaga",
  "Jardim Grimaldi",
  "Jardim Guacuri",
  "Jardim Guaianazes",
  "Jardim Guairaca",
  "Jardim Guanabara",
  "Jardim Guanca",
  "Jardim Guanhembu",
  "Jardim Guapira",
  "Jardim Guarani",
  "Jardim Guarapiranga",
  "Jardim Guarau",
  "Jardim Guarujá",
  "Jardim Guedala",
  "Jardim Guiomar",
  "Jardim Gustavo",
  "Jardim Hadad",
  "Jardim Haia do Carrão",
  "Jardim Hebrom",
  "Jardim Helena",
  "Jardim Helga",
  "Jardim Helian",
  "Jardim Heloisa",
  "Jardim Hercilia",
  "Jardim Herculano",
  "Jardim Herplin",
  "Jardim Hípico",
  "Jardim Horizonte Azul",
  "Jardim Humaitá",
  "Jardim Iae",
  "Jardim Iara",
  "Jardim Ibirapuera",
  "Jardim Ibiratiba",
  "Jardim Ibitirama",
  "Jardim Icaraí",
  "Jardim Ida Guedes",
  "Jardim Ideal",
  "Jardim Iguatemi",
  "Jardim Imbé",
  "Jardim Imperador (Zona Leste)",
  "Jardim Imperador (Zona Sul)",
  "Jardim Imperial",
  "Jardim Império",
  "Jardim Indaiá",
  "Jardim Independência",
  "Jardim Ingá",
  "Jardim Internacional",
  "Jardim Ipanema (Cidade Líder)",
  "Jardim Ipanema (São Miguel)",
  "Jardim Ipanema (Zona Oeste)",
  "Jardim Ipanema (Zona Sul)",
  "Jardim Ipê",
  "Jardim Iporã",
  "Jardim Iporanga",
  "Jardim Iracema",
  "Jardim Irapiranga",
  "Jardim Irene",
  "Jardim Íris",
  "Jardim Itacolomi",
  "Jardim Itajai",
  "Jardim Itália",
  "Jardim Itaoca",
  "Jardim Itapema",
  "Jardim Itapemirim",
  "Jardim Itapeva",
  "Jardim Itápolis",
  "Jardim Itapura",
  "Jardim Itatiaia",
  "Jardim Itatinga",
  "Jardim Iva",
  "Jardim Ivana",
  "Jardim Ivone",
  "Jardim Jabaquara",
  "Jardim Jaçanã",
  "Jardim Jamaica",
  "Jardim Japão",
  "Jardim Jaqueline",
  "Jardim Jaraguá",
  "Jardim Jaraguá (Itaim Paulista)",
  "Jardim Jaraguá (São Domingos)",
  "Jardim Jaú (Zona Leste)",
  "Jardim Jaú (Zona Sul)",
  "Jardim Joamar",
  "Jardim Joana D'Arc",
  "Jardim João XXIII",
  "Jardim Jordão",
  "Jardim Jua",
  "Jardim Julieta",
  "Jardim Jurema",
  "Jardim Jussara",
  "Jardim Kagohara",
  "Jardim Keralux",
  "Jardim Kika",
  "Jardim Kioto",
  "Jardim Labitary",
  "Jardim Lajeado",
  "Jardim Lallo",
  "Jardim Laone",
  "Jardim Lapena",
  "Jardim Laura",
  "Jardim Leila",
  "Jardim Leme",
  "Jardim Leni",
  "Jardim Leonardo",
  "Jardim Leônidas Moreira",
  "Jardim Leonor",
  "Jardim Leonor Mendes de Barros",
  "Jardim Letícia",
  "Jardim Líbano",
  "Jardim Lider",
  "Jardim Liderança",
  "Jardim Lídia",
  "Jardim Lilah",
  "Jardim Limoeiro",
  "Jardim Lisboa",
  "Jardim Londrina",
  "Jardim Los Angeles",
  "Jardim Lourdes",
  "Jardim Lourdes (Zona Sul)",
  "Jardim Luanda",
  "Jardim Lucélia",
  "Jardim Lúcia",
  "Jardim Luciana",
  "Jardim Lucinda",
  "Jardim Lúcio de Castro",
  "Jardim Luísa",
  "Jardim Luso",
  "Jardim Luzitânia",
  "Jardim Mabel",
  "Jardim Macedônia",
  "Jardim Machado",
  "Jardim Maggi",
  "Jardim Maia",
  "Jardim Mália I",
  "Jardim Mália II",
  "Jardim Mangalot",
  "Jardim Mar Lune",
  "Jardim Marabá",
  "Jardim Marabá(Zona Sul)",
  "Jardim Maracá",
  "Jardim Maracanã",
  "Jardim Marajoara",
  "Jardim Marcel",
  "Jardim Marcelo",
  "Jardim Marco Paulo",
  "Jardim Margarida",
  "Jardim Maria Amália",
  "Jardim Maria Augusta",
  "Jardim Maria Duarte",
  "Jardim Maria Emília",
  "Jardim Maria Estela",
  "Jardim Maria Lídia",
  "Jardim Maria Lúcia",
  "Jardim Maria Luiza",
  "Jardim Maria Nazaré",
  "Jardim Maria Rita",
  "Jardim Maria Sampaio",
  "Jardim Maria Virginia",
  "Jardim Mariane",
  "Jardim Marilda",
  "Jardim Marília",
  "Jardim Mariliza",
  "Jardim Marilu",
  "Jardim Maringá",
  "Jardim Marisa",
  "Jardim Maristela",
  "Jardim Marpu",
  "Jardim Marquesa",
  "Jardim Martini",
  "Jardim Martinica",
  "Jardim Martins Silva",
  "Jardim Matarazzo",
  "Jardim Mazza",
  "Jardim Meliunas",
  "Jardim Melo",
  "Jardim Mimar",
  "Jardim Miragaia",
  "Jardim Mirante",
  "Jardim Miriam",
  "Jardim Mitsutani",
  "Jardim Modelo",
  "Jardim Mônica",
  "Jardim Monjolo",
  "Jardim Monte Alegre",
  "Jardim Monte Alegre (Zona Norte)",
  "Jardim Monte Azul",
  "Jardim Monte Belo",
  "Jardim Monte Belo (Raposo Tavares)",
  "Jardim Monte Kemel",
  "Jardim Monte Verde",
  "Jardim Morada do Sol",
  "Jardim Morais Prado",
  "Jardim Moreno",
  "Jardim Morganti",
  "Jardim Morro Verde",
  "Jardim Morumbi",
  "Jardim Mutinga",
  "Jardim Myrna",
  "Jardim Myrna II",
  "Jardim Nadir",
  "Jardim Nair",
  "Jardim Nakamura",
  "Jardim Namba",
  "Jardim Naufal",
  "Jardim Nazareth",
  "Jardim Neide",
  "Jardim Neila",
  "Jardim Nélia",
  "Jardim Nelia IV",
  "Jardim Nelly",
  "Jardim Nice",
  "Jardim Ninho Verde II",
  "Jardim Niteroi",
  "Jardim Nizia",
  "Jardim Noemia",
  "Jardim Nordeste",
  "Jardim Norma",
  "Jardim Noronha",
  "Jardim Nossa Senhora Aparecida",
  "Jardim Nossa Senhora do Carmo",
  "Jardim Nosso Lar",
  "Jardim Nova Conquista",
  "Jardim Nova Germania",
  "Jardim Nova Guaianazes",
  "Jardim Nova Harmonia",
  "Jardim Nova São Paulo(São Rafael)",
  "Jardim Nova Tereza",
  "Jardim Nova Vitória I",
  "Jardim Nova Vitória II",
  "Jardim Nove de Julho",
  "Jardim Novo Carrão",
  "Jardim Novo Horizonte",
  "Jardim Novo Jaú",
  "Jardim Novo Lar",
  "Jardim Novo Mundo",
  "Jardim Novo Pantanal",
  "Jardim Novo Parelheiros",
  "Jardim Novo Santo Amaro",
  "Jardim Novo Taboão",
  "Jardim Odete",
  "Jardim Olinda",
  "Jardim Olympia",
  "Jardim Ondina",
  "Jardim Orbam",
  "Jardim Oriental",
  "Jardim Oriental (Parelheiros)",
  "Jardim Orly",
  "Jardim Paineiras",
  "Jardim Palmares (Zona Norte)",
  "Jardim Palmares (Zona Sul)",
  "Jardim Panorama",
  "Jardim Panorama (Zona Leste)",
  "Jardim Panorama (Zona Sul)",
  "Jardim Panorama D'Oeste",
  "Jardim Pantanal",
  "Jardim Papai Noel",
  "Jardim Paquetá (Zona Norte)",
  "Jardim Paquetá (Zona Sul)",
  "Jardim Paraguaçu",
  "Jardim Paraíso",
  "Jardim Paraná",
  "Jardim Paris",
  "Jardim Parque Morumbi",
  "Jardim Patente",
  "Jardim Patente Novo",
  "Jardim Paulista",
  "Jardim Paulistano",
  "Jardim Paulistano (Zona Norte)",
  "Jardim Paulo Afonso",
  "Jardim Paulo VI",
  "Jardim Pedra Branca",
  "Jardim Pedro José Nunes",
  "Jardim Penha",
  "Jardim Pereira Leite",
  "Jardim Peri",
  "Jardim Peri Novo",
  "Jardim Peri Peri",
  "Jardim Pérola I",
  "Jardim Pérola II",
  "Jardim Pérola III",
  "Jardim Petrópolis",
  "Jardim Picolo",
  "Jardim Pinheiros",
  "Jardim Piqueroby",
  "Jardim Piracuama",
  "Jardim Pirajussara",
  "Jardim Piratininga",
  "Jardim Pirituba",
  "Jardim Planalto",
  "Jardim Poleti",
  "Jardim Ponte Rasa",
  "Jardim Popular",
  "Jardim Portal I e II",
  "Jardim Porteira Grande",
  "Jardim Pouso Alegre",
  "Jardim Prainha",
  "Jardim Premiano",
  "Jardim Presidente",
  "Jardim Previdência",
  "Jardim Primavera (Zona Norte)",
  "Jardim Primavera (Zona Sul)",
  "Jardim Princesa",
  "Jardim Progresso",
  "Jardim Promissão",
  "Jardim Prudência",
  "Jardim Quarto Centenário",
  "Jardim Quisisana (Vila Nova Curuçá)",
  "Jardim Ramala",
  "Jardim Raposo Tavares",
  "Jardim Real",
  "Jardim Recanto do Sol",
  "Jardim Recanto Verde",
  "Jardim Record",
  "Jardim Recreio",
  "Jardim Redenção",
  "Jardim Redil",
  "Jardim Regina",
  "Jardim Regis",
  "Jardim Reimberg",
  "Jardim Remo",
  "Jardim Represa",
  "Jardim Represa (Parelheiros)",
  "Jardim República",
  "Jardim Ricardo",
  "Jardim Rincão",
  "Jardim Rio Bonito",
  "Jardim Rio Douro",
  "Jardim Rio Pequeno",
  "Jardim Riviera",
  "Jardim Rizzo",
  "Jardim Robru",
  "Jardim Rodolfo Pirani",
  "Jardim Romano",
  "Jardim Roni",
  "Jardim Rosa Maria",
  "Jardim Rosana",
  "Jardim Roschel",
  "Jardim Roseli",
  "Jardim Rosider",
  "Jardim Rosina",
  "Jardim Rosinha",
  "Jardim Rossin",
  "Jardim Rubilene",
  "Jardim Rubio",
  "Jardim Russo",
  "Jardim Ruth",
  "Jardim S Kemel",
  "Jardim Sabará",
  "Jardim Sabiá",
  "Jardim Sabiá II",
  "Jardim Sagrado Coração",
  "Jardim Samambaia",
  "Jardim Samara",
  "Jardim Sandra",
  "Jardim Sandra Maria",
  "Jardim Santa Adélia",
  "Jardim Santa Bárbara",
  "Jardim Santa Cruz (Campo Grande)",
  "Jardim Santa Cruz (Parelheiros)",
  "Jardim Santa Cruz (Sacomã)",
  "Jardim Santa Cruz (Zona Norte)",
  "Jardim Santa Edwiges (Capela do Socorro)",
  "Jardim Santa Edwiges (Grajaú)",
  "Jardim Santa Efigênia",
  "Jardim Santa Emília",
  "Jardim Santa Etelvina",
  "Jardim Santa Fé (Zona Oeste)",
  "Jardim Santa Fé (Zona Sul)",
  "Jardim Santa Francisca Cabrini",
  "Jardim Santa Gertrudes",
  "Jardim Santa Helena",
  "Jardim Santa Inês",
  "Jardim Santa Josefina",
  "Jardim Santa Lucrécia",
  "Jardim Santa Margarida",
  "Jardim Santa Maria",
  "Jardim Santa Mônica",
  "Jardim Santa Rita",
  "Jardim Santa Tereza",
  "Jardim Santa Terezinha (Parelheiros)",
  "Jardim Santa Terezinha (Pedreira)",
  "Jardim Santa Terezinha (Zona Leste)",
  "Jardim Santa Zélia",
  "Jardim Santana",
  "Jardim Santo Alberto",
  "Jardim Santo Amaro",
  "Jardim Santo André",
  "Jardim Santo Antoninho",
  "Jardim Santo Antônio",
  "Jardim Santo Elias",
  "Jardim Santo Elias (São Miguel)",
  "Jardim Santo Onofre",
  "Jardim Santos Dumont",
  "Jardim São Benedito",
  "Jardim São Bento",
  "Jardim São Bento Novo",
  "Jardim São Bernardo",
  "Jardim São Carlos (Zona Leste)",
  "Jardim São Carlos (Zona Sul)",
  "Jardim São Cristóvão",
  "Jardim São Francisco",
  "Jardim São Francisco (Zona Leste)",
  "Jardim São Francisco de Assis",
  "Jardim São Francisco de Assis (Parelheiros)",
  "Jardim São Francisco(Zona Sul)",
  "Jardim São Gabriel",
  "Jardim São Gilberto",
  "Jardim São Gonçalo",
  "Jardim São Januário",
  "Jardim São João",
  "Jardim São João (Guaianazes)",
  "Jardim São João (Jaraguá)",
  "Jardim São João (São Rafael)",
  "Jardim São João (Zona Leste)",
  "Jardim São João (Zona Norte)",
  "Jardim São Joaquim",
  "Jardim São Jorge",
  "Jardim São Jorge (Raposo Tavares)",
  "Jardim São José",
  "Jardim São José (Artur Alvim)",
  "Jardim São José (São Mateus)",
  "Jardim São José (Zona Norte)",
  "Jardim São Judas Tadeu",
  "Jardim São Luís",
  "Jardim São Luís (Zona Leste)",
  "Jardim São Luís (Zona Norte)",
  "Jardim São Manoel",
  "Jardim São Martinho",
  "Jardim São Mateus",
  "Jardim São Miguel",
  "Jardim São Nicolau",
  "Jardim São Paulo(Zona Leste)",
  "Jardim São Paulo(Zona Norte)",
  "Jardim São Pedro",
  "Jardim São Pedro (Zona Sul)",
  "Jardim São Rafael",
  "Jardim São Raimundo",
  "Jardim São Remo",
  "Jardim São Ricardo",
  "Jardim São Roberto",
  "Jardim São Roque",
  "Jardim São Savério",
  "Jardim São Sebastião",
  "Jardim São Silvestre",
  "Jardim São Vicente",
  "Jardim São Vitor",
  "Jardim Sapopemba",
  "Jardim Sarah",
  "Jardim Satélite",
  "Jardim Seckler",
  "Jardim Selma",
  "Jardim Senice",
  "Jardim Sertãozinho",
  "Jardim Shangrilá (Zona Norte)",
  "Jardim Shangrilá (Zona Sul)",
  "Jardim Silva Teles",
  "Jardim Silveira",
  "Jardim Sílvia (Zona Leste)",
  "Jardim Sílvia (Zona Oeste)",
  "Jardim Sipramar",
  "Jardim Soares",
  "Jardim Solange",
  "Jardim Somara",
  "Jardim Sônia (Zona Sul)",
  "Jardim Sônia Inga",
  "Jardim Sônia Regina",
  "Jardim Soraia",
  "Jardim Souza",
  "Jardim Sul São Paulo",
  "Jardim Suzana",
  "Jardim Sydney",
  "Jardim Taboão",
  "Jardim Taipas",
  "Jardim Tamoio",
  "Jardim Tanay",
  "Jardim Tango",
  "Jardim Tapera",
  "Jardim Taquaral",
  "Jardim Tenani",
  "Jardim Teresa",
  "Jardim Teresa Cristina",
  "Jardim Textil",
  "Jardim Thealia",
  "Jardim Thomaz",
  "Jardim Tietê",
  "Jardim Tiro ao Pombo",
  "Jardim Toca",
  "Jardim Tremembé",
  "Jardim Três Corações",
  "Jardim Três Marias",
  "Jardim Triana",
  "Jardim Tropical",
  "Jardim Trussardi",
  "Jardim Tuã",
  "Jardim Tupã",
  "Jardim Tupi",
  "Jardim Turquesa",
  "Jardim Uberaba",
  "Jardim Ubirajara (Zona Leste)",
  "Jardim Ubirajara (Zona Sul)",
  "Jardim Uirapuru",
  "Jardim Umarizal",
  "Jardim Umuarama",
  "Jardim União",
  "Jardim Uniserve",
  "Jardim Universidade Pinheiros",
  "Jardim Vale das Virtudes",
  "Jardim Vale do Sol",
  "Jardim Valparaiso",
  "Jardim Valquiria",
  "Jardim Varginha",
  "Jardim Vaz de Lima",
  "Jardim Vazani",
  "Jardim Vera Cruz",
  "Jardim Vera Cruz (Parelheiros)",
  "Jardim Vera Cruz(Zona Leste)",
  "Jardim Vera Cruz(Zona Sul)",
  "Jardim Vergueiro",
  "Jardim Vergueiro (Sacomã)",
  "Jardim Verônia",
  "Jardim Viana",
  "Jardim Vieira",
  "Jardim Vila Carrão",
  "Jardim Vila Formosa",
  "Jardim Vila Mariana",
  "Jardim Vila Rica",
  "Jardim Vilas Boas",
  "Jardim Vilma",
  "Jardim Virginia",
  "Jardim Virginia Bianca",
  "Jardim Vista Alegre",
  "Jardim Vista Linda",
  "Jardim Vitória",
  "Jardim Vitória Régia",
  "Jardim Vitória Régia (Zona Norte)",
  "Jardim Vivan",
  "Jardim Wanda",
  "Jardim Wilma Flor",
  "Jardim Yara",
  "Jardim Ymay",
  "Jardim Zaira",
  "Jardim Zilda",
  "Jardins",
  "Jardins Recanto das Rosas",
  "Jordanópolis",
  "José Bonifácio",
  "Jurubatuba",
  "Lajeado",
  "Lapa",
  "Lapa de Baixo",
  "Lar São Paulo",
  "Lauzane Paulista",
  "Liberdade",
  "Limão",
  "Limoeiro",
  "Loteamento City Jaragua",
  "Luz",
  "Mandaqui",
  "Maranhão",
  "Mata Fria",
  "Miami Paulista",
  "Mirandópolis",
  "Moema",
  "Moinho Velho",
  "Mooca",
  "Morada do Sol",
  "Morro do Índio",
  "Morro dos Ingleses",
  "Morro Grande",
  "Morumbi",
  "Nossa Senhora do Ó",
  "Nova Piraju",
  "Núcleo do Engordador",
  "Núcleo Lageado",
  "Pacaembu",
  "Paineiras do Morumbi",
  "Palanque",
  "Parada",
  "Parada Inglesa",
  "Parada XV de Novembro",
  "Paraíso",
  "Paraíso do Morumbi",
  "Paraisópolis",
  "Parelheiros",
  "Pari",
  "Parque Alto do Rio Bonito",
  "Parque Alves de Lima",
  "Parque Amazonas",
  "Parque Amélia",
  "Parque América",
  "Parque Anhangüera",
  "Parque Anhangüera (São Domingos)",
  "Parque Arariba",
  "Parque Artur Alvim",
  "Parque Atlântico",
  "Parque Bairro Morumbi",
  "Parque Belém",
  "Parque Boa Esperança",
  "Parque Bologne",
  "Parque Boturussu",
  "Parque Brasil",
  "Parque Bristol",
  "Parque Casa de Pedra",
  "Parque Central",
  "Parque Císper",
  "Parque Cocaia",
  "Parque Colonial",
  "Parque Continental",
  "Parque Cristina",
  "Parque Cruzeiro do Sul",
  "Parque Cruzeiro do Sul (Vila Formosa)",
  "Parque da Lapa",
  "Parque da Mooca",
  "Parque da Vila Prudente",
  "Parque das Árvores",
  "Parque das Cerejeiras",
  "Parque das Flores",
  "Parque das Paineiras",
  "Parque Deizy",
  "Parque do Carmo",
  "Parque do Castelo",
  "Parque do Lago",
  "Parque do Morumbi",
  "Parque do Otero",
  "Parque do Terceiro Lago",
  "Parque Dom João Neri",
  "Parque Doroteia",
  "Parque dos Bancários",
  "Parque dos Príncipes",
  "Parque Edu Chaves",
  "Parque Esmeralda",
  "Parque Esperança",
  "Parque Fernanda",
  "Parque Flamengo",
  "Parque Florestal",
  "Parque Fongaro",
  "Parque Grajaú",
  "Parque Guaianazes",
  "Parque Guarani",
  "Parque Ibirapuera",
  "Parque Imperial",
  "Parque Independência",
  "Parque Industrial",
  "Parque Industrial Tomas Edson",
  "Parque Ipê",
  "Parque Itaberaba",
  "Parque Jabaquara",
  "Parque Jardim Mirassol",
  "Parque Lagoa Rica",
  "Parque Ligia",
  "Parque Luis Mucciolo",
  "Parque Malagoli",
  "Parque Mandaqui",
  "Parque Mandi",
  "Parque Maria Alice",
  "Parque Maria Domitila",
  "Parque Maria Fernandes",
  "Parque Maria Helena",
  "Parque Maria Luiza",
  "Parque Monteiro Soares",
  "Parque Munhoz",
  "Parque Nações Unidas",
  "Parque Novo Grajaú",
  "Parque Novo Lar",
  "Parque Novo Mundo",
  "Parque Novo Santo Amaro",
  "Parque Paineiras",
  "Parque Paiolzinho",
  "Parque Palmas do Tremembé",
  "Parque Panamericano",
  "Parque Paulistano",
  "Parque Penha",
  "Parque Pereira",
  "Parque Peruche",
  "Parque Planalto",
  "Parque Primavera",
  "Parque Ramos Freitas",
  "Parque Reboucas",
  "Parque Recreio",
  "Parque Regina",
  "Parque Residencial Cocaia",
  "Parque Residencial D'Abril",
  "Parque Residencial da Lapa",
  "Parque Residencial dos Lagos",
  "Parque Residencial Julia",
  "Parque Residencial Oratorio",
  "Parque Rodrigues Alves",
  "Parque Santa Amélia",
  "Parque Santa Bárbara",
  "Parque Santa Cecília",
  "Parque Santa Cecília (Grajaú)",
  "Parque Santa Madalena",
  "Parque Santa Rita",
  "Parque Santana",
  "Parque Santo Amaro",
  "Parque Santo Antônio",
  "Parque Santo Antônio (Aricanduva)",
  "Parque Santo Eduardo",
  "Parque São Domingos",
  "Parque São Jorge",
  "Parque São José",
  "Parque São Lourenço",
  "Parque São Lucas",
  "Parque São Luís",
  "Parque São Miguel",
  "Parque São Paulo",
  "Parque São Rafael",
  "Parque Savoy City",
  "Parque Sevilha",
  "Parque Sonia",
  "Parque Taipas",
  "Parque Tamari",
  "Parque Tietê",
  "Parque Tomas Saraiva",
  "Parque Universitário Espírita",
  "Parque Veloso",
  "Parque Vila Maria",
  "Parque Vitória",
  "Pedreira",
  "Penha de França",
  "Perdizes",
  "Perus",
  "Pinheiros",
  "Piqueri",
  "Pirajussara",
  "Pirituba",
  "Planalto Paulista",
  "Ponte Pequena",
  "Praia Azul",
  "Praia da Lagoa",
  "Praia do Leblon",
  "Praia Paulistinha",
  "Praias Paulistanas",
  "Promorar Vila Maria",
  "Protendit",
  "Quarta Parada",
  "Quinta da Paineira",
  "Raposo Tavares",
  "Real Parque",
  "Recanto Alegre",
  "Recanto Ana Maria",
  "Recanto Campo Belo",
  "Recanto das Andorinhas",
  "Recanto dos Sonhos",
  "Recanto Marisa",
  "Recanto Monte Alegre",
  "Recanto Paraíso",
  "Recanto Santo Antônio",
  "Recanto Verde do Sol",
  "República",
  "Residencial Morumbi",
  "Residencial Sol Nascente",
  "Residencial Taipas",
  "Residencial Vilela",
  "Retiro Morumbi",
  "Rio Bonito",
  "Rio Pequeno",
  "Riviera Paulista",
  "Rolinópolis",
  "Sacomã",
  "Santa Amélia",
  "Santa Cecília",
  "Santa Efigênia",
  "Santa Etelvina",
  "Santa Teresinha",
  "Santana",
  "Santo Amaro",
  "São João Clímaco",
  "São Judas",
  "São Mateus",
  "São Miguel Paulista",
  "São Salvador",
  "Sapopemba",
  "Saúde",
  "Sé",
  "Sete Praias",
  "Siciliano",
  "Sítio Areião",
  "Sítio Barrocada",
  "Sítio Botuquara",
  "Sítio Canela Branca",
  "Sítio Caraguata",
  "Sítio da Barra",
  "Sítio da Figueira",
  "Sítio do Mandaqui",
  "Sítio do Morro",
  "Sítio do Piqueri",
  "Sítio Itaberaba I",
  "Sítio Itaberaba II",
  "Sítio Morro Grande",
  "Sítio Pinheirinho",
  "Sítio Represa",
  "Socorro",
  "Sol Nascente",
  "Sumaré",
  "Sumarezinho",
  "Super Quadra Morumbi",
  "Tatuapé",
  "Terceira Divisão",
  "Terceira Divisão de Interlagos",
  "Tremembé",
  "Três Cruzes",
  "Tucuruvi",
  "Umarizal",
  "União de Vila Nova",
  "Usina Piratininga",
  "Valo Velho",
  "Várzea da Barra Funda",
  "Várzea de Baixo",
  "Veleiros",
  "Vila ABC",
  "Vila Acre",
  "Vila Adalgisa",
  "Vila Água Funda",
  "Vila Agueda",
  "Vila Aimoré",
  "Vila Alabama",
  "Vila Alba",
  "Vila Albano",
  "Vila Albertina",
  "Vila Alexandria",
  "Vila Almeida",
  "Vila Alpina",
  "Vila Alzira",
  "Vila Amália (Zona Leste)",
  "Vila Amália (Zona Norte)",
  "Vila Amélia",
  "Vila América",
  "Vila Americana",
  "Vila Ana Rosa",
  "Vila Anadir",
  "Vila Analia",
  "Vila Anastácio",
  "Vila Andes",
  "Vila Andrade",
  "Vila Anglo Brasileira",
  "Vila Anhangüera",
  "Vila Antonieta",
  "Vila Antonina",
  "Vila Antônio",
  "Vila Antônio dos Santos",
  "Vila Aparecida",
  "Vila Aparecida Ivone",
  "Vila Araguaia",
  "Vila Arapuã",
  "Vila Arcádia",
  "Vila Arco Íris",
  "Vila Aricanduva",
  "Vila Arriete",
  "Vila Arruda",
  "Vila Aurea",
  "Vila Aurora",
  "Vila Aurora (Zona Norte)",
  "Vila Ayrosa",
  "Vila Azevedo",
  "Vila Babilônia",
  "Vila Baby",
  "Vila Bancária",
  "Vila Bancária Munhoz",
  "Vila Bandeirantes",
  "Vila Barbosa",
  "Vila Barreto",
  "Vila Baruel",
  "Vila Basileia",
  "Vila Bauab",
  "Vila Beatriz",
  "Vila Bela",
  "Vila Bela Aliança",
  "Vila Bela do Sapopemba",
  "Vila Bela Vista (Zona Norte)",
  "Vila Bela Vista (Zona Sul)",
  "Vila Belo Horizonte",
  "Vila Bertioga",
  "Vila Bianca",
  "Vila Boaçava",
  "Vila Bom Jardim",
  "Vila Bonilha",
  "Vila Bonilha Nova",
  "Vila Borges",
  "Vila Bozzini",
  "Vila Brasil",
  "Vila Brasilândia",
  "Vila Brasília (Zona Sul)",
  "Vila Brasilina",
  "Vila Brasílio Machado",
  "Vila Bruna",
  "Vila Buarque",
  "Vila Buenos Aires",
  "Vila Butantã",
  "Vila Cachoeira",
  "Vila Caiçara",
  "Vila Caiúba",
  "Vila Caju",
  "Vila Califórnia",
  "Vila Califórnia(Zona Sul)",
  "Vila Calu",
  "Vila Campanela",
  "Vila Campestre",
  "Vila Campo Grande",
  "Vila Canero",
  "Vila Capela",
  "Vila Caraguatá",
  "Vila Carbone",
  "Vila Cardoso Franco",
  "Vila Carioca",
  "Vila Carlos de Campos",
  "Vila Carmem",
  "Vila Carmosina",
  "Vila Carolina",
  "Vila Carrão",
  "Vila Castelo",
  "Vila Catupia",
  "Vila Cavaton",
  "Vila Caxambu",
  "Vila Celeste",
  "Vila Centenário",
  "Vila Central",
  "Vila Chabilândia",
  "Vila Charlote",
  "Vila Chavantes",
  "Vila Chica Luisa",
  "Vila Chuca",
  "Vila Cisper",
  "Vila Clara",
  "Vila Clarice",
  "Vila Cláudia",
  "Vila Clélia",
  "Vila Clementino",
  "Vila Cleonice",
  "Vila Comercial",
  "Vila Conceição",
  "Vila Conde do Pinhal",
  "Vila Congonhas",
  "Vila Constança",
  "Vila Continental",
  "Vila Corberi",
  "Vila Cordeiro",
  "Vila Cosmopolita",
  "Vila Costa Melo",
  "Vila Cristália",
  "Vila Cruz das Almas",
  "Vila Cruzeiro",
  "Vila Cunha Bueno",
  "Vila Curuçá",
  "Vila da Paz",
  "Vila da Saúde",
  "Vila Dalila",
  "Vila Dalva",
  "Vila Damaceno",
  "Vila Danubio Azul",
  "Vila Darli",
  "Vila das Belezas",
  "Vila das Mercês",
  "Vila Deodoro",
  "Vila Dinorah",
  "Vila Dionisia",
  "Vila Diva (Zona Leste)",
  "Vila Diva (Zona Norte)",
  "Vila Divina Pastora",
  "Vila do Bosque",
  "Vila do Castelo",
  "Vila do Encontro",
  "Vila do Sol",
  "Vila Dom Pedro I",
  "Vila Dom Pedro II",
  "Vila Domitila",
  "Vila Dona Augusta",
  "Vila Dona Meta",
  "Vila Dona Sara",
  "Vila Dorna",
  "Vila dos Andradas",
  "Vila dos Andrades",
  "Vila dos Minérios",
  "Vila dos Palmares",
  "Vila dos Remédios",
  "Vila Doutor Eiras",
  "Vila Duarte",
  "Vila Ede",
  "Vila Elias Nigri",
  "Vila Elvira",
  "Vila Elze",
  "Vila Ema",
  "Vila Emir",
  "Vila Erna",
  "Vila Ernesto",
  "Vila Escolar",
  "Vila Espanhola",
  "Vila Esperança",
  "Vila Ester",
  "Vila Ester (Zona Norte)",
  "Vila Euthalia",
  "Vila Fachini",
  "Vila Fanton",
  "Vila Fátima",
  "Vila Fazzeoni",
  "Vila Feliz",
  "Vila Fernandes",
  "Vila Fiat Lux",
  "Vila Fidalgo",
  "Vila Fidelis Ribeiro",
  "Vila Firmiano Pinto",
  "Vila Formosa",
  "Vila Franca",
  "Vila Franci",
  "Vila Francos",
  "Vila Friburgo",
  "Vila Frugoli",
  "Vila Fukuya",
  "Vila Gabriel",
  "Vila Gea",
  "Vila Genioli",
  "Vila Germinal",
  "Vila Gertrudes",
  "Vila Gil",
  "Vila Gilda",
  "Vila Giordano",
  "Vila Gomes",
  "Vila Gomes Cardim",
  "Vila Gouveia",
  "Vila Graciosa",
  "Vila Granada",
  "Vila Graziela",
  "Vila Guaca",
  "Vila Guacuri",
  "Vila Guaraciaba",
  "Vila Guarani (Z Sul)",
  "Vila Guarani(Zona Leste)",
  "Vila Guedes",
  "Vila Guilherme",
  "Vila Guilhermina",
  "Vila Guiomar",
  "Vila Gumercindo",
  "Vila Gustavo",
  "Vila Hamburguesa",
  "Vila Hebe",
  "Vila Helena",
  "Vila Heliópolis",
  "Vila Hermínia",
  "Vila Homero",
  "Vila Hortência",
  "Vila Icarai",
  "Vila Ida",
  "Vila Iguaçu",
  "Vila Império",
  "Vila Inácio",
  "Vila Inah",
  "Vila Independência",
  "Vila Independente",
  "Vila Indiana",
  "Vila Industrial",
  "Vila Inglesa",
  "Vila Invernada",
  "Vila Iolanda II",
  "Vila Iolanda(Lajeado)",
  "Vila Iório",
  "Vila Ipojuca",
  "Vila Irmãos Arnoni",
  "Vila Isa",
  "Vila Isabel",
  "Vila Isabel (Parelheiros)",
  "Vila Isolina Mazzei",
  "Vila Itaberaba",
  "Vila Itaim",
  "Vila Ivg",
  "Vila Ivone",
  "Vila Jacuí",
  "Vila Jaguara",
  "Vila Jaguari",
  "Vila Jaraguá",
  "Vila Joaniza",
  "Vila João Batista",
  "Vila Julio Cesar",
  "Vila Jurema",
  "Vila Jussara",
  "Vila Klaunig",
  "Vila Lageado",
  "Vila Laís",
  "Vila Lar Nacional",
  "Vila Leme",
  "Vila Leonor",
  "Vila Leopoldina",
  "Vila Libanesa",
  "Vila Lisboa",
  "Vila Liviero",
  "Vila Londrina",
  "Vila Lourdes",
  "Vila Lúcia",
  "Vila Lúcia Elvira",
  "Vila Luzimar",
  "Vila Macedópolis",
  "Vila Madalena",
  "Vila Mafra",
  "Vila Mangalot",
  "Vila Mara",
  "Vila Maracanã",
  "Vila Marari",
  "Vila Marcelo",
  "Vila Margareth",
  "Vila Margarida",
  "Vila Maria",
  "Vila Maria Alta",
  "Vila Maria Baixa",
  "Vila Maria Eugenia",
  "Vila Maria Luisa",
  "Vila Maria Trindade",
  "Vila Maria Zélia",
  "Vila Mariana",
  "Vila Marieta",
  "Vila Marilena",
  "Vila Marina",
  "Vila Mariza Mazzei",
  "Vila Marte",
  "Vila Mascote",
  "Vila Matias",
  "Vila Matilde",
  "Vila Mazzei",
  "Vila Medeiros",
  "Vila Mendes",
  "Vila Mercedes",
  "Vila Mesquita",
  "Vila Miami",
  "Vila Michelina",
  "Vila Minerva",
  "Vila Mira",
  "Vila Mirante",
  "Vila Miriam",
  "Vila Mirim",
  "Vila Missionária",
  "Vila Moinho Velho",
  "Vila Monte Alegre",
  "Vila Monte Santo",
  "Vila Monumento",
  "Vila Moraes",
  "Vila Moreira",
  "Vila Morgadouro",
  "Vila Morse",
  "Vila Morumbi",
  "Vila Nair",
  "Vila Nancy",
  "Vila Narciso",
  "Vila Nascente",
  "Vila Natal",
  "Vila Natália",
  "Vila Neila",
  "Vila Nelson",
  "Vila Nhocune",
  "Vila Nilo",
  "Vila Nilva",
  "Vila Nina",
  "Vila Nitro Operária",
  "Vila Nivi",
  "Vila Noca",
  "Vila Norma",
  "Vila Nossa Senhora Aparecida",
  "Vila Nossa Senhora do Retiro",
  "Vila Nova",
  "Vila Nova Alba",
  "Vila Nova Cachoeirinha",
  "Vila Nova Caledônia",
  "Vila Nova Carolina",
  "Vila Nova Conceição",
  "Vila Nova Curuçá",
  "Vila Nova das Belezas",
  "Vila Nova Esperança",
  "Vila Nova Galvão",
  "Vila Nova Jaguaré",
  "Vila Nova Manchester",
  "Vila Nova Mazzei",
  "Vila Nova Parada",
  "Vila Nova Pauliceia",
  "Vila Nova Pirajussara",
  "Vila Nova Savoia",
  "Vila Nova Teresa",
  "Vila Nova Utinga",
  "Vila Nova York",
  "Vila Odete",
  "Vila Olga",
  "Vila Olímpia",
  "Vila Olinda",
  "Vila Oratório",
  "Vila Paiva",
  "Vila Palmeiras",
  "Vila Paranaguá",
  "Vila Parque Jabaquara",
  "Vila Patrimonial",
  "Vila Paulicéia",
  "Vila Paulista",
  "Vila Paulista I",
  "Vila Paulista II",
  "Vila Paulistana",
  "Vila Paulistania",
  "Vila Paulo Silas",
  "Vila Pedra Branca",
  "Vila Pedrosa",
  "Vila Pedroso",
  "Vila Penteado",
  "Vila Pereira Barreto",
  "Vila Pereira Cerca",
  "Vila Perus",
  "Vila Piauí",
  "Vila Picinin",
  "Vila Pierina",
  "Vila Piracicaba",
  "Vila Pirajussara",
  "Vila Pirituba",
  "Vila Pita",
  "Vila Plana",
  "Vila Polopoli",
  "Vila Pompéia",
  "Vila Ponte Rasa",
  "Vila Popular",
  "Vila Portugal",
  "Vila Portuguesa",
  "Vila Prado",
  "Vila Praia",
  "Vila Prel",
  "Vila Primavera",
  "Vila Princesa Isabel",
  "Vila Progredior",
  "Vila Progresso (Zona Leste)",
  "Vila Progresso (Zona Norte)",
  "Vila Progresso (Zona Sul)",
  "Vila Prudente",
  "Vila Quintana",
  "Vila Ramos",
  "Vila Raquel",
  "Vila Ré",
  "Vila Regente Feijó",
  "Vila Regina",
  "Vila Regina ( Zona Leste)",
  "Vila Reis",
  "Vila Renato (Zona Leste)",
  "Vila Renato (Zona Norte)",
  "Vila Represa",
  "Vila Ribeiro de Barros",
  "Vila Rica",
  "Vila Rio Branco",
  "Vila Robertina",
  "Vila Romana",
  "Vila Romano",
  "Vila Romero",
  "Vila Roque",
  "Vila Rosa",
  "Vila Rosa Molla",
  "Vila Rosaria",
  "Vila Roschel",
  "Vila Roseira II",
  "Vila Rosina",
  "Vila Rubi",
  "Vila Rui Barbosa",
  "Vila Sabrina",
  "Vila Salete",
  "Vila Sampaio",
  "Vila Santa Catarina",
  "Vila Santa Clara",
  "Vila Santa Cruz",
  "Vila Santa Cruz (Zona Leste)",
  "Vila Santa Delfina",
  "Vila Santa Edwiges",
  "Vila Santa Eulalia",
  "Vila Santa Inês",
  "Vila Santa Isabel",
  "Vila Santa Lúcia",
  "Vila Santa Maria",
  "Vila Santa Teresa (Zona Leste)",
  "Vila Santa Teresa (Zona Sul)",
  "Vila Santa Teresinha",
  "Vila Santa Terezinha (Zona Norte)",
  "Vila Santa Virginia",
  "Vila Santana",
  "Vila Santista",
  "Vila Santo Antônio",
  "Vila Santo Estéfano",
  "Vila Santo Estevão",
  "Vila Santo Henrique",
  "Vila Santos",
  "Vila São Camilo",
  "Vila São Domingos",
  "Vila São Francisco",
  "Vila São Francisco (Zona Leste)",
  "Vila São Francisco (Zona Sul)",
  "Vila São Geraldo",
  "Vila São José (Cidade Dutra)",
  "Vila São José (Guaianazes)",
  "Vila São José (Ipiranga)",
  "Vila São José (Itaim Paulista)",
  "Vila São Judas",
  "Vila São Luís(Zona Oeste)",
  "Vila São Nicolau",
  "Vila São Paulo",
  "Vila São Pedro",
  "Vila São Silvestre",
  "Vila São Silvestre (Zona Leste)",
  "Vila São Vicente",
  "Vila Sapopemba",
  "Vila Seabra",
  "Vila Sérgio",
  "Vila Serralheiro",
  "Vila Silva Teles",
  "Vila Sílvia",
  "Vila Simone",
  "Vila Sinhá",
  "Vila Siqueira (Zona Leste)",
  "Vila Siqueira (Zona Norte)",
  "Vila Sirene",
  "Vila Siria",
  "Vila Socorro",
  "Vila Sofia",
  "Vila Solange",
  "Vila Sônia",
  "Vila Souza",
  "Vila Suiça",
  "Vila Sulina",
  "Vila Suzana",
  "Vila Talarico",
  "Vila Taquari",
  "Vila Teresinha",
  "Vila Tiradentes",
  "Vila Tolstoi",
  "Vila Tramontano",
  "Vila Uberabinha",
  "Vila União (Zona Leste)",
  "Vila União(Zona Norte)",
  "Vila Universitária",
  "Vila Ursulina",
  "Vila Valdemar",
  "Vila Vasconcelos",
  "Vila Vera",
  "Vila Verde",
  "Vila Vermelha",
  "Vila Vessoni",
  "Vila Virginia",
  "Vila Vitório Mazzei",
  "Vila Yara",
  "Vila Zat",
  "Vila Zefira",
  "Vila Zelina",
  "Vila Zilda (Tatuapé)",
  "Vila Zilda (Zona Norte)",
  "Vila Zulmira"
]

const defaultServices = [
  { id: 2, name: 'Ar-condicionado', description: 'Instalação, limpeza, higienização e manutenção', active: true, symbol: 'snow', image: '/images/ar-condicionado.webp' },
  { id: 1, name: 'Eletricista', description: 'Instalações, quadros, tomadas, iluminação e manutenção elétrica', active: true, symbol: 'bolt', image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=640&q=65&fm=webp' },
  { id: 3, name: 'Encanador', description: 'Torneiras, vazamentos, sifões, descargas e tubulações', active: true, symbol: 'drop', image: 'https://ntlofnyc.com/img/industries/plumbing-hero.webp' },
  { id: 9, name: 'Marido de aluguel', description: 'Pequenos reparos, instalações e manutenção residencial', active: true, symbol: 'hammer', image: 'https://theprofessionalhomerepair.com/assets/hero-homepage-CVBMyCft.jpg' },
  { id: 5, name: 'Marceneiro e montador de móveis', description: 'Montagem e desmontagem de móveis prontos e fabricação ou instalação de móveis em MDF, com desenho reto e acabamento', active: true, symbol: 'wood', image: 'https://www.mobilyamontajkurulum.com/assets/img/hero-photo.webp' },
  { id: 10, name: 'Mudanças e carretos', description: 'Pequenas mudanças, transporte de móveis e carretos', active: true, symbol: 'truck', image: 'https://lirp.cdn-website.com/c61db21f/dms3rep/multi/opt/shutterstock_782696686-1280w.jpg' },
  { id: 6, name: 'Pedreiro', description: 'Pequenos reparos de alvenaria, reboco, assentamento de pisos e revestimentos e manutenção residencial', active: true, symbol: 'hammer', image: 'https://tamoiosnews.com.br/wp-content/uploads/2020/10/REBOCAR-001.jpg' },
  { id: 4, name: 'Pintor', description: 'Pintura residencial, retoques e acabamentos', active: true, symbol: 'paint', image: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=640&q=65&fm=webp' },
]


const SERVICE_CATALOG = {
  'Ar-condicionado': {
    services: ['Instalação', 'Remoção', 'Manutenção', 'Higienização'],
    machines: ['Split', 'Multi Split', 'Cassete e Piso-Teto', 'Ar-condicionado de janela'],
    unknownMachine: 'Não sei / Não tenho certeza',
  },
  'Eletricista': ['Instalação elétrica residencial', 'Quadro de distribuição e disjuntores', 'DPS e DR / IDR', 'Tomadas e interruptores', 'Iluminação e sensores', 'Chuveiros e torneiras elétricas', 'Passagem e troca de cabos', 'Diagnóstico de falhas elétricas', 'Instalação de carregador para veículo elétrico', 'Instalação de painéis solares'],
  'Encanador': ['Reparo de vazamentos', 'Torneiras, registros e misturadores', 'Sifões e válvulas', 'Descargas e caixas acopladas', 'Tubulações hidráulicas', 'Desentupimento', 'Instalação de louças e metais'],
  'Pedreiro': ['Pequenos reparos de alvenaria', 'Construção e fechamento de paredes', 'Reboco, chapisco e emboço', 'Assentamento de pisos e revestimentos', 'Rejunte e recuperação de revestimentos', 'Impermeabilização', 'Reformas de banheiro e cozinha', 'Demolição e retirada de revestimentos'],
  'Pintor': ['Pintura interna', 'Pintura externa e fachadas', 'Pintura de portas, janelas e grades', 'Preparação de paredes e correções', 'Textura e efeitos decorativos', 'Verniz e esmalte', 'Impermeabilização e pintura de telhados'],
  'Marceneiro e montador de móveis': ['Montagem de móveis prontos', 'Desmontagem e remontagem', 'Instalação e fixação de móveis na parede', 'Montagem de cozinhas e gabinetes', 'Fabricação de móveis simples em MDF', 'Instalação de prateleiras e nichos', 'Ajustes e pequenos reparos em móveis'],
  'Mudanças e carretos': ['Carretos e pequenas entregas', 'Mudanças residenciais pequenas', 'Transporte de móveis e eletrodomésticos', 'Desmontagem e montagem para mudança', 'Embalagem e proteção de itens', 'Carga e descarga', 'Mudanças comerciais'],
  'Marido de aluguel': ['Instalação de suportes, quadros e cortinas', 'Montagem de itens e acessórios domésticos', 'Pequenos reparos em portas e fechaduras', 'Instalação de prateleiras e organizadores', 'Fixação de acessórios de banheiro', 'Pequenos reparos residenciais', 'Troca de chuveiro e torneira simples'],
};
function getRequestServiceOptionIds(category, selections) {
  const selected = selections || [];
  const has = label => selected.includes(label);
  if (category === 'Ar-condicionado') {
    const ids = new Set();
    if (has('Serviço: Remoção')) ids.add(9);
    if (has('Serviço: Manutenção')) { ids.add(11); ids.add(12); }
    if (has('Serviço: Higienização')) ids.add(13);
    if (has('Serviço: Instalação')) ids.add(64);
    // Equipamento é uma seleção independente do tipo de serviço.
    // Assim, Remoção + Multi Split não vira indevidamente uma instalação.
    if (has('Equipamento: Split')) ids.add(17);
    if (has('Equipamento: Não sei / Não tenho certeza')) { ids.add(14); ids.add(15); ids.add(16); ids.add(17); }
    if (has('Equipamento: Multi Split')) ids.add(16);
    if (has('Equipamento: Cassete e Piso-Teto')) ids.add(15);
    if (has('Equipamento: Ar-condicionado de janela')) ids.add(14);
    return [...ids];
  }
  const maps = {
    'Eletricista': [['Instalação elétrica residencial',8],['Quadro de distribuição e disjuntores',7],['DPS e DR / IDR',6],['Tomadas e interruptores',5],['Iluminação e sensores',4],['Chuveiros e torneiras elétricas',3],['Passagem e troca de cabos',2],['Diagnóstico de falhas elétricas',1],['Instalação de carregador para veículo elétrico',62],['Instalação de painéis solares',63]],
    'Encanador': [['Reparo de vazamentos',24],['Torneiras, registros e misturadores',23],['Sifões e válvulas',22],['Descargas e caixas acopladas',21],['Tubulações hidráulicas',20],['Desentupimento',19],['Instalação de louças e metais',18]],
    'Pedreiro': [['Pequenos reparos de alvenaria',46],['Construção e fechamento de paredes',45],['Reboco, chapisco e emboço',44],['Assentamento de pisos e revestimentos',43],['Rejunte e recuperação de revestimentos',42],['Impermeabilização',41],['Reformas de banheiro e cozinha',40],['Demolição e retirada de revestimentos',39]],
    'Pintor': [['Pintura interna',31],['Pintura externa e fachadas',30],['Pintura de portas, janelas e grades',29],['Preparação de paredes e correções',28],['Textura e efeitos decorativos',27],['Verniz e esmalte',26],['Impermeabilização e pintura de telhados',25]],
    'Marceneiro e montador de móveis': [['Montagem de móveis prontos',38],['Desmontagem e remontagem',37],['Instalação e fixação de móveis na parede',36],['Montagem de cozinhas e gabinetes',35],['Fabricação de móveis simples em MDF',34],['Instalação de prateleiras e nichos',33],['Ajustes e pequenos reparos em móveis',32]],
    'Mudanças e carretos': [['Carretos e pequenas entregas',53],['Mudanças residenciais pequenas',52],['Transporte de móveis e eletrodomésticos',51],['Desmontagem e montagem para mudança',50],['Embalagem e proteção de itens',49],['Carga e descarga',48],['Mudanças comerciais',47]],
    'Marido de aluguel': [['Instalação de suportes, quadros e cortinas',60],['Montagem de itens e acessórios domésticos',59],['Pequenos reparos em portas e fechaduras',58],['Instalação de prateleiras e organizadores',57],['Fixação de acessórios de banheiro',56],['Pequenos reparos residenciais',55],['Troca de chuveiro e torneira simples',54]],
  };
  return [...new Set((maps[category] || []).filter(([label]) => has(label)).map(([,id]) => id))];
}
function getRequestServiceSelectionLabels(category, ids) {
  const selected = new Set((ids || []).map(Number));
  if (category === 'Ar-condicionado') {
    const values = [];
    if (selected.has(9)) values.push('Serviço: Remoção');
    if (selected.has(11) || selected.has(12)) values.push('Serviço: Manutenção');
    if (selected.has(13)) values.push('Serviço: Higienização');
    if (selected.has(10)) values.push('Serviço: Carga de fluido e detecção de vazamentos');
    if (selected.has(64)) values.push('Serviço: Instalação');
    // Os quatro IDs juntos representam a escolha "Não sei / Não tenho certeza".
    // Não devem ser exibidos novamente como quatro equipamentos selecionados.
    if ([14,15,16,17].every(id => selected.has(id))) {
      values.push('Equipamento: Não sei / Não tenho certeza');
      return values;
    }
    if (selected.has(17)) values.push('Equipamento: Split');
    if (selected.has(16)) values.push('Equipamento: Multi Split');
    if (selected.has(15)) values.push('Equipamento: Cassete e Piso-Teto');
    if (selected.has(14)) values.push('Equipamento: Ar-condicionado de janela');
    return values;
  }
  const maps = {
    'Eletricista': [['Instalação elétrica residencial',8],['Quadro de distribuição e disjuntores',7],['DPS e DR / IDR',6],['Tomadas e interruptores',5],['Iluminação e sensores',4],['Chuveiros e torneiras elétricas',3],['Passagem e troca de cabos',2],['Diagnóstico de falhas elétricas',1],['Instalação de carregador para veículo elétrico',62],['Instalação de painéis solares',63]],
    'Encanador': [['Reparo de vazamentos',24],['Torneiras, registros e misturadores',23],['Sifões e válvulas',22],['Descargas e caixas acopladas',21],['Tubulações hidráulicas',20],['Desentupimento',19],['Instalação de louças e metais',18]],
    'Pedreiro': [['Pequenos reparos de alvenaria',46],['Construção e fechamento de paredes',45],['Reboco, chapisco e emboço',44],['Assentamento de pisos e revestimentos',43],['Rejunte e recuperação de revestimentos',42],['Impermeabilização',41],['Reformas de banheiro e cozinha',40],['Demolição e retirada de revestimentos',39]],
    'Pintor': [['Pintura interna',31],['Pintura externa e fachadas',30],['Pintura de portas, janelas e grades',29],['Preparação de paredes e correções',28],['Textura e efeitos decorativos',27],['Verniz e esmalte',26],['Impermeabilização e pintura de telhados',25]],
    'Marceneiro e montador de móveis': [['Montagem de móveis prontos',38],['Desmontagem e remontagem',37],['Instalação e fixação de móveis na parede',36],['Montagem de cozinhas e gabinetes',35],['Fabricação de móveis simples em MDF',34],['Instalação de prateleiras e nichos',33],['Ajustes e pequenos reparos em móveis',32]],
    'Mudanças e carretos': [['Carretos e pequenas entregas',53],['Mudanças residenciais pequenas',52],['Transporte de móveis e eletrodomésticos',51],['Desmontagem e montagem para mudança',50],['Embalagem e proteção de itens',49],['Carga e descarga',48],['Mudanças comerciais',47]],
    'Marido de aluguel': [['Instalação de suportes, quadros e cortinas',60],['Montagem de itens e acessórios domésticos',59],['Pequenos reparos em portas e fechaduras',58],['Instalação de prateleiras e organizadores',57],['Fixação de acessórios de banheiro',56],['Pequenos reparos residenciais',55],['Troca de chuveiro e torneira simples',54]],
  };
  return (maps[category] || []).filter(([,id]) => selected.has(id)).map(([label]) => label);
}
function ServiceOptionsPicker({ category, value = [], onChange, idPrefix = 'service', showUnknownEquipment = false, showAirConditionerQuestion = true }) {
  const [otherText, setOtherText] = useState('');
  const catalog = SERVICE_CATALOG[category] || [];
  const toggle = item => onChange(value.some(v => v === item || v.startsWith(item + ':')) ? value.filter(v => v !== item && !v.startsWith(item + ':')) : [...value, item]);
  if (category === 'Ar-condicionado') {
    const services = catalog.services || [];
    const machines = catalog.machines || [];
    const selectedServices = services.filter(item => value.includes('Serviço: ' + item));
    const selectedMachines = machines.filter(item => value.includes('Equipamento: ' + item) || value.some(v => v.startsWith('Equipamento: ' + item + ':')));
    const toggleService = item => onChange(value.includes('Serviço: ' + item)
      ? value.filter(v => v !== 'Serviço: ' + item)
      : [...value, 'Serviço: ' + item]);
    const unknownMachine = 'Equipamento: Não sei / Não tenho certeza';
    const toggleMachine = item => onChange(value.some(v => v === 'Equipamento: ' + item || v.startsWith('Equipamento: ' + item + ':'))
      ? value.filter(v => v !== 'Equipamento: ' + item && !v.startsWith('Equipamento: ' + item + ':'))
      : [...value.filter(v => v !== unknownMachine), 'Equipamento: ' + item]);
    const toggleUnknownMachine = () => onChange(value.includes(unknownMachine)
      ? value.filter(v => v !== unknownMachine)
      : [...value.filter(v => !v.startsWith('Equipamento: ')), unknownMachine]);
    const hasAirConditioner = value.includes('Aparelho: Sim') ? 'Sim' : value.includes('Aparelho: Não') ? 'Não' : '';
    const setAirConditioner = answer => onChange([...value.filter(item => item !== 'Aparelho: Sim' && item !== 'Aparelho: Não'), 'Aparelho: ' + answer]);
    return <div className="service-options-picker air-conditioning-picker">
      {showAirConditionerQuestion && <fieldset className="service-option-group">
        <legend>Você já tem o aparelho de ar-condicionado?</legend>
        <div className="service-option-grid air-conditioner-answer-grid">
          {['Sim', 'Não'].map(answer => <label className="service-option-check air-conditioner-answer" key={answer}><input type="radio" name={idPrefix+'-has-air-conditioner'} value={answer} required checked={hasAirConditioner === answer} onChange={() => setAirConditioner(answer)}/><span>{answer}</span></label>)}
        </div>
      </fieldset>}
      <fieldset className="service-option-group">
        <legend>O que você precisa?</legend>
        <div className="service-option-grid">{services.map((item,index) => <label className="service-option-check" key={item}><input id={idPrefix+'-task-'+index} type="checkbox" checked={value.includes('Serviço: ' + item)} onChange={() => toggleService(item)}/><span>{item}</span></label>)}</div>
      </fieldset>
      <fieldset className="service-option-group">
        <legend>Qual o tipo de equipamento?</legend>
        <div className="service-option-grid">{machines.map((item,index) => <label className="service-option-check" key={item}><input id={idPrefix+'-machine-'+index} type="checkbox" checked={selectedMachines.includes(item)} onChange={() => toggleMachine(item)}/><span>{item}</span></label>)}{showUnknownEquipment && <label className="service-option-check" key="unknown-machine"><input id={idPrefix+'-machine-unknown'} type="checkbox" checked={value.includes(unknownMachine)} onChange={toggleUnknownMachine}/><span>Não sei / Não tenho certeza</span></label>}</div>
      </fieldset>
    </div>;
  }
  return <div className="service-options-picker">
    <div className="service-option-grid">{catalog.map((item,index) => <label className="service-option-check" key={item}><input id={idPrefix+'-'+index} type="checkbox" checked={value.includes(item) || value.some(v => v.startsWith(item+':'))} onChange={() => toggle(item)}/><span>{item}</span></label>)}</div>
  </div>;
}
function Icon({ name, size = 22, strokeWidth = 1.7 }) {
  const paths = {
    house: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
    'user-round': <><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
    wrench: <><path d="M14.7 6.3a5 5 0 0 0-6.9 6.9l-4.5 4.5a2.1 2.1 0 0 0 3 3l4.5-4.5a5 5 0 0 0 6.9-6.9l-3 3-3-3 3-3Z"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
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
  let digits = value.replace(/\D/g, '')
  // Remove o código do Brasil quando o autofill inclui +55.
  if (digits.startsWith('55') && digits.length > 11) digits = digits.slice(2)
  digits = digits.slice(0, 11)
  if (digits.length <= 2) return digits ? `(${digits}` : ''
  const local = digits.slice(2)
  if (!local) return `(${digits.slice(0, 2)})`
  if (local[0] === '9') {
    if (local.length <= 5) return `(${digits.slice(0, 2)}) ${local}`
    return `(${digits.slice(0, 2)}) ${local.slice(0, 5)}-${local.slice(5)}`
  }
  if (local.length <= 4) return `(${digits.slice(0, 2)}) ${local}`
  return `(${digits.slice(0, 2)}) ${local.slice(0, 4)}-${local.slice(4)}`
}

function getPhoneDigits(value) {
  let digits = (value || '').replace(/\D/g, '')
  if (digits.startsWith('55') && digits.length > 11) digits = digits.slice(2)
  return digits
}

const BRAZIL_AREA_CODES = [
  '11','12','13','14','15','16','17','18','19','21','22','24','27','28',
  '31','32','33','34','35','37','38','41','42','43','44','45','46',
  '47','48','49','51','53','54','55','61','62','63','64','65','66','67',
  '68','69','71','73','74','75','77','79','81','82','83','84','85','86',
  '87','88','89','91','92','93','94','95','96','97','98','99',
]
const BRAZIL_PHONE_RULES = BRAZIL_AREA_CODES.flatMap(ddd => [
  { ddd, number_type: 'mobile', subscriber_length: 9, first_digit_from: 9, first_digit_to: 9 },
  { ddd, number_type: 'landline', subscriber_length: 8, first_digit_from: 2, first_digit_to: 5 },
])

function getBrazilianPhoneError(value, validAreaCodes, phoneNumberRules, requireComplete = false) {
  const digits = getPhoneDigits(value)
  if (!digits) return ''
  if (digits.length < 2) return ''
  const ddd = digits.slice(0, 2)
  if (!validAreaCodes.includes(ddd)) return 'DDD inválido. Por favor, informe somente DDDs válidos do Brasil.'
  const local = digits.slice(2)
  if (!local) return ''
  // No Brasil, celular válido tem 9 dígitos e começa por 9.
  // Telefone fixo tem 8 dígitos e começa de 2 a 5. Não aceite 6, 7 ou 8.
  const firstDigit = local[0]
  if (firstDigit === '9') {
    if (local.length > 9) return 'Celular inválido. Informe 9 dígitos começando por 9.'
    if (requireComplete && local.length !== 9) return 'Celular incompleto. Informe os 9 dígitos começando por 9.'
  } else if (/^[2-5]$/.test(firstDigit)) {
    if (local.length > 8) return 'Telefone fixo inválido. Informe 8 dígitos começando de 2 a 5.'
    if (requireComplete && local.length !== 8) return 'Telefone fixo incompleto. Informe os 8 dígitos começando de 2 a 5.'
  } else {
    return 'Número inválido. Celular deve começar por 9; telefone fixo deve começar de 2 a 5.'
  }
  const rule = phoneNumberRules.find(item => {
    const ruleDdd = String(item.ddd ?? '').replace(/\D/g, '').slice(-2).padStart(2, '0')
    return ruleDdd === ddd &&
      Number(item.first_digit_from) <= Number(firstDigit) &&
      Number(item.first_digit_to) >= Number(firstDigit)
  })
  if (!rule) return 'Número inválido. Confira o DDD e o início do telefone.'
  return ''
}

function getRequestPhotoMimeType(file) {
  const mime = (file?.type || '').toLowerCase()
  if (['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(mime)) return mime
  const extension = (file?.name || '').split('.').pop()?.toLowerCase()
  return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' })[extension] || ''
}

async function compressRequestPhotoForModeration(file) {
  try {
    if (/\\.moderated\\.jpg$/i.test(String(file?.name || ''))) return file
    if (typeof createImageBitmap !== 'function') return file
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) { bitmap.close?.(); return file }
    context.fillStyle = '#fff'
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    const toJpeg = quality => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    let blob = await toJpeg(0.76)
    if (!blob) return file
    if (blob.size > 5 * 1024 * 1024) blob = await toJpeg(0.55)
    if (!blob || blob.size > 5 * 1024 * 1024) return file
    const baseName = String(file.name || 'foto-servico').replace(/\\.[^.]+$/, '') || 'foto-servico'
    return new File([blob], baseName + '.moderated.jpg', {
      type: 'image/jpeg',
      lastModified: file.lastModified || Date.now(),
    })
  } catch (error) {
    console.warn('Não foi possível reduzir a foto no navegador; ela ficará para revisão humana.', error)
    return file
  }
}

function openRequestPhotoDb() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open('servico-certo-local', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('request-photos')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function savePendingRequestPhotos(key, files) {
  const db = await openRequestPhotoDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction('request-photos', 'readwrite')
    tx.objectStore('request-photos').put(files, key)
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

async function loadPendingRequestPhotos(key) {
  const db = await openRequestPhotoDb()
  const files = await new Promise((resolve, reject) => {
    const request = db.transaction('request-photos', 'readonly').objectStore('request-photos').get(key)
    request.onsuccess = () => resolve(request.result || [])
    request.onerror = () => reject(request.error)
  })
  db.close()
  return files
}

async function deletePendingRequestPhotos(key) {
  const db = await openRequestPhotoDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction('request-photos', 'readwrite')
    tx.objectStore('request-photos').delete(key)
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}



function ClientAccountSettings({ onBack, onContinue, activateClientRole = false }) {
  const [details, setDetails] = useState(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [city, setCity] = useState('São Paulo');
  const [state, setState] = useState('SP');
  const [street, setStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressComplement, setAddressComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [cepError, setCepError] = useState('');
  const [cepVerified, setCepVerified] = useState(false);
  const [savedSuccessfully, setSavedSuccessfully] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabase.rpc('client_get_own_details');
        if (error) throw error;
        const item = Array.isArray(data) ? data[0] : data;
        if (!active) return;
        setDetails(item || null);
        setFullName(item?.full_name || '');
        setPhone(item?.phone || '');
        setEmail(item?.email || '');
        setPostalCode(item?.postal_code || '');
        setCepVerified(Boolean(item?.postal_code));
        setCity(item?.city || 'São Paulo');
        setState(item?.state || 'SP');
        setStreet(item?.street || '');
        setAddressNumber(item?.address_number || '');
        setAddressComplement(item?.address_complement || '');
        setNeighborhood(item?.neighborhood || '');
      } catch (error) {
        if (active) setNotice(error.message || 'Não foi possível carregar seus dados.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  async function lookupCep() {
    const digits = postalCode.replace(/\D/g, '');
    if (digits.length !== 8) { setCepError('Digite um CEP com 8 números.'); return; }
    setCepError('');
    try {
      const response = await fetch('https://viacep.com.br/ws/' + digits + '/json/');
      if (!response.ok) throw new Error('Não foi possível consultar o CEP agora.');
      const cepData = await response.json();
      if (cepData.erro) throw new Error('CEP não encontrado. Confira os números.');
      if (String(cepData.localidade || '').localeCompare('São Paulo', 'pt-BR', { sensitivity: 'base' }) !== 0 || String(cepData.uf || '').toUpperCase() !== 'SP') {
        throw new Error('O Serviço Certo atende, nesta fase, somente a cidade de São Paulo (capital).');
      }
      await cacheCepCoordinates(digits)
      setCity('São Paulo');
      setState('SP');
      setStreet(cepData.logradouro || street);
      setNeighborhood(cepData.bairro || neighborhood);
      setCepVerified(true);
      setNotice('CEP validado. Confira o endereço e complete o número.');
    } catch (error) {
      setCepVerified(false);
      setCepError(error.message || 'Não foi possível validar o CEP.');
    }
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      if (!cepVerified) throw new Error('Consulte e valide o CEP antes de salvar o endereço.');
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session?.user) throw new Error('Sua sessão expirou. Entre novamente.');
      const { error } = await supabase.rpc('client_update_own_details', {
        p_full_name: fullName.trim(),
        p_phone: phone.trim(),
        p_postal_code: postalCode.replace(/\D/g, ''),
        p_city: city,
        p_state: state,
        p_street: street.trim(),
        p_address_number: addressNumber.trim(),
        p_address_complement: addressComplement.trim() || null,
        p_neighborhood: neighborhood.trim() || null,
      });
      if (error) throw error;
      if (activateClientRole) {
        const { error: roleError } = await supabase.from('profiles').update({ account_type: 'both', is_active: true }).eq('id', sessionData.session.user.id);
        if (roleError) throw new Error('Seus dados foram salvos, mas não foi possível ativar a área do cliente: ' + roleError.message);
      }
      let emailNotice = '';
      if (email.trim().toLowerCase() !== (sessionData.session.user.email || details?.email || '').toLowerCase()) {
        const { error: emailError } = await supabase.auth.updateUser({ email: email.trim() });
        if (emailError) throw new Error('Seus dados foram salvos, mas não foi possível solicitar a alteração do e-mail: ' + emailError.message);
        emailNotice = ' Enviamos uma confirmação para o novo e-mail. Ele só será alterado após a confirmação.';
      }
      setDetails(current => ({ ...current, full_name: fullName.trim(), phone: phone.trim(), postal_code: postalCode.replace(/\D/g, ''), city, state, street: street.trim(), address_number: addressNumber.trim(), address_complement: addressComplement.trim(), neighborhood: neighborhood.trim() }));
      setSavedSuccessfully(true);
      setNotice('Seus dados foram atualizados.' + emailNotice);
    } catch (error) {
      setNotice(error.message || 'Não foi possível salvar seus dados.');
    } finally {
      setSaving(false);
    }
  }

  return <section style={{maxWidth:760,margin:'0 auto',padding:'40px 20px 100px',minHeight:'65vh'}}>
    <button className="auth-cancel" type="button" onClick={() => { clearClientRequestDraft(); onBack?.(); }}>← Voltar aos meus pedidos</button>
    <span className="section-kicker" style={{display:'block',marginTop:22}}>PORTAL DO CLIENTE</span>
    <h1 style={{fontSize:'clamp(2rem,5vw,3rem)',margin:'8px 0'}}>Meus dados</h1>
    <p style={{color:'#64748b'}}>Mantenha seu contato e endereço atualizados. Seu endereço completo fica privado e não é exibido aos profissionais.</p>
    {loading ? <p role="status">Carregando seus dados...</p> : <form className="request-form" onSubmit={save}>
      <label>Nome completo<input value={fullName} onChange={e=>setFullName(e.target.value)} autoComplete="name" required/></label>
      <label>Celular / WhatsApp<input value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" inputMode="tel" required/></label>
      <label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/></label>
      <div style={{borderTop:'1px solid #e2e8f0',paddingTop:18,marginTop:8}}>
        <h2 style={{fontSize:19,margin:'0 0 6px'}}>Endereço</h2>
        <p style={{fontSize:13,color:'#64748b',margin:'0 0 14px'}}>Informe seu CEP para preencher o endereço automaticamente.</p>
      </div>
      <label>CEP<input value={postalCode} onChange={e=>{setPostalCode(e.target.value.replace(/\D/g,'').slice(0,8).replace(/(\d{5})(\d)/,'$1-$2'));setCepVerified(false);setCepError('')}} placeholder="00000-000" inputMode="numeric" maxLength={9} onBlur={()=>{if(postalCode.replace(/\D/g,'').length===8) lookupCep()}} required/></label>
      <button type="button" className="auth-cancel" onClick={lookupCep}>Consultar CEP</button>
      {cepError && <small role="alert" style={{color:'#b91c1c'}}>{cepError}</small>}
      <label>Rua / avenida<input value={street} onChange={e=>setStreet(e.target.value)} autoComplete="street-address" required/></label>
      <div className="request-two-cols">
        <label>Número<input value={addressNumber} onChange={e=>setAddressNumber(e.target.value)} required/></label>
        <label>Complemento (opcional)<input value={addressComplement} onChange={e=>setAddressComplement(e.target.value)}/></label>
      </div>
      <label>Bairro<input value={neighborhood} onChange={e=>setNeighborhood(e.target.value)}/></label>
      {notice && <div className="request-notice" role="status">{notice}</div>}
      <button className="request-submit" type="submit" disabled={saving}>{saving?'Salvando...':'Salvar meus dados'}</button>
      {savedSuccessfully && onContinue && <button type="button" className="access-primary" style={{width:'100%',marginTop:10}} onClick={onContinue}>Continuar para escolher um serviço</button>}
    </form>}
  </section>;
}


const CLIENT_AUTH_REQUEST_DRAFT_KEY = 'servico-certo-client-auth-request-draft';
const REQUEST_MODAL_DRAFT_KEY = 'servico-certo-request-modal-draft';
const REQUEST_MODAL_PHOTOS_KEY = 'servico-certo-request-modal-photos';
const CLIENT_AUTH_REQUEST_PHOTO_DB = 'servico-certo-client-request-drafts';

function openClientRequestPhotoDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('Armazenamento local indisponível.'));
    const request = window.indexedDB.open(CLIENT_AUTH_REQUEST_PHOTO_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('drafts')) request.result.createObjectStore('drafts');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Não foi possível abrir o rascunho local.'));
  });
}

async function saveClientRequestPhotoDraft(photos) {
  const db = await openClientRequestPhotoDb();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction('drafts', 'readwrite');
    transaction.objectStore('drafts').put(photos, 'client-auth-request-photos');
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Não foi possível salvar as fotos.'));
    transaction.onabort = () => reject(transaction.error || new Error('O salvamento das fotos foi interrompido.'));
  });
  db.close();
}

async function loadClientRequestPhotoDraft() {
  const db = await openClientRequestPhotoDb();
  const photos = await new Promise((resolve, reject) => {
    const request = db.transaction('drafts', 'readonly').objectStore('drafts').get('client-auth-request-photos');
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error('Não foi possível recuperar as fotos.'));
  });
  db.close();
  return Array.isArray(photos) ? photos : [];
}

async function clearClientRequestDraft() {
  window.localStorage.removeItem(CLIENT_AUTH_REQUEST_DRAFT_KEY);
  try {
    const db = await openClientRequestPhotoDb();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction('drafts', 'readwrite');
      transaction.objectStore('drafts').delete('client-auth-request-photos');
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error('Não foi possível limpar as fotos salvas.'));
      transaction.onabort = () => reject(transaction.error || new Error('A limpeza das fotos foi interrompida.'));
    });
    db.close();
  } catch (error) {
    console.warn('Não foi possível limpar o armazenamento local das fotos:', error);
  }
}

function ClientRequestForm({ services, onBack, onEditDetails, onDone }) {
  const [details, setDetails] = useState(null);
  const [categoryId, setCategoryId] = useState('');
  const [category, setCategory] = useState('');
  const [selectedServices, setSelectedServices] = useState([]);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [draftHydrated, setDraftHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    async function restoreDraft() {
      try {
        const raw = window.localStorage.getItem(CLIENT_AUTH_REQUEST_DRAFT_KEY);
        if (raw) {
          const draft = JSON.parse(raw);
          if (active) {
            setCategoryId(draft.categoryId || '');
            setCategory(draft.category || '');
            setSelectedServices(Array.isArray(draft.selectedServices) ? draft.selectedServices : []);
            setDescription(draft.description || '');
          }
        }
        const savedPhotos = await loadClientRequestPhotoDraft();
        if (active) setPhotos(savedPhotos);
      } catch (error) {
        console.warn('Não foi possível recuperar o rascunho da solicitação:', error);
        if (active) setNotice('Não foi possível recuperar todas as fotos salvas neste aparelho. Confira os anexos antes de enviar.');
      } finally {
        if (active) setDraftHydrated(true);
      }
    }
    restoreDraft();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!draftHydrated) return;
    try {
      window.localStorage.setItem(CLIENT_AUTH_REQUEST_DRAFT_KEY, JSON.stringify({
        categoryId, category, selectedServices, description, updatedAt: Date.now(),
      }));
    } catch (error) {
      console.warn('Não foi possível salvar os dados do rascunho local:', error);
    }
  }, [draftHydrated, categoryId, category, selectedServices, description]);

  useEffect(() => {
    if (!draftHydrated) return;
    saveClientRequestPhotoDraft(photos).catch(error => {
      console.warn('Não foi possível salvar as fotos do rascunho local:', error);
      setNotice('Não foi possível guardar as fotos neste aparelho. Mantenha esta página aberta até o envio.');
    });
  }, [draftHydrated, photos]);

  useEffect(() => {
    let active = true;
    supabase.rpc('client_get_own_details').then(({data,error}) => {
      if (!active) return;
      if (error) setNotice(error.message || 'Não foi possível carregar seu cadastro.');
      else setDetails(Array.isArray(data) ? data[0] : data);
      setLoadingDetails(false);
    });
    return () => { active = false; };
  }, []);

  const availableServices = (services || []).filter(item => item.active && item.dbAvailable);

  function selectCategory(value) {
    const selected = availableServices.find(item => String(item.id) === String(value));
    setCategoryId(value);
    setCategory(selected?.name || '');
    setSelectedServices([]);
  }

  function removeSelectedPhoto(index) {
    setPhotos(current => current.filter((_, photoIndex) => photoIndex !== index));
  }

  async function selectPhotos(event) {
    const chosen = Array.from(event.target.files || []);
    if (chosen.length + photos.length > 5) { setNotice('Você pode anexar no máximo 5 fotos.'); event.target.value=''; return; }
    const invalid = chosen.find(file => !getRequestPhotoMimeType(file) || file.size > 5*1024*1024);
    if (invalid) { setNotice('Cada foto deve ser JPG, PNG, WebP ou HEIC/HEIF de até 5 MB.'); event.target.value=''; return; }
    const nextPhotos = [...photos, ...chosen];
    try {
      await saveClientRequestPhotoDraft(nextPhotos);
      setPhotos(nextPhotos);
      setNotice('');
    } catch (error) {
      console.warn('Não foi possível persistir a foto selecionada:', error);
      setPhotos(nextPhotos);
      setNotice('A foto foi selecionada, mas não conseguimos guardá-la para uma possível retomada. Mantenha esta página aberta até enviar.');
    }
    event.target.value='';
  }

  async function submit(event) {
    event.preventDefault();
    setNotice('');
    if (!categoryId || !category) { setNotice('Selecione a profissão ou especialidade.'); return; }
    if (description.trim().split(/\s+/).filter(Boolean).length < 2) { setNotice('Conte brevemente o que precisa ser feito, com pelo menos duas palavras.'); return; }
    const optionIds = getRequestServiceOptionIds(category, selectedServices);
    const hasAirConditioner = category === 'Ar-condicionado' ? (selectedServices.includes('Aparelho: Sim') ? true : selectedServices.includes('Aparelho: Não') ? false : null) : null;
    if (!optionIds.length) { setNotice('Selecione ao menos um tipo de serviço específico.'); return; }
    setBusy(true);
    const submissionKey = window.crypto?.randomUUID ? window.crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2);
    const uploadedPaths = [];
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData.session?.user;
      if (!user?.id || !user.email) throw new Error('Sua sessão expirou. Entre novamente para continuar.');
      const { data: currentData, error: currentError } = await supabase.rpc('client_get_own_details');
      if (currentError) throw currentError;
      const current = Array.isArray(currentData) ? currentData[0] : currentData;
      if (!current?.full_name || !current?.phone || !current?.postal_code || !current?.street || !current?.address_number) throw new Error('Seu cadastro está sem telefone ou endereço completo. Atualize essas informações em “Meus dados” e tente novamente.');
      const title = category + ' — ' + (current.neighborhood || 'São Paulo');
      await cacheCepCoordinates(current.postal_code);
      const { error: intakeError } = await supabase.rpc('create_pending_service_request', {
        p_submission_key: submissionKey,
        p_category_id: Number(categoryId),
        p_neighborhood_id: null,
        p_postal_code: current.postal_code,
        p_city: current.city || 'São Paulo',
        p_state: current.state || 'SP',
        p_title: title,
        p_description: description.trim(),
        p_client_name: current.full_name,
        p_client_email: user.email,
        p_client_phone: current.phone,
        p_service_option_ids: optionIds,
        p_street: current.street,
        p_address_number: current.address_number,
        p_address_complement: current.address_complement || '',
        p_address_neighborhood: current.neighborhood || '',
        p_has_air_conditioner: hasAirConditioner,
      });
      if (intakeError) throw intakeError;
      for (let index=0; index<photos.length; index+=1) {
        const file = await compressRequestPhotoForModeration(photos[index]);
        const mime = getRequestPhotoMimeType(file);
        const safeName = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]/g,'-').slice(-80);
        const path = user.id + '/' + submissionKey + '/' + index + '-' + safeName;
        const { error: uploadError } = await supabase.storage.from('service-request-photos').upload(path,file,{upsert:true,contentType:mime});
        if (uploadError) throw new Error('Não foi possível anexar ' + file.name + ': ' + uploadError.message);
        uploadedPaths.push(path);
      }
      const { data: requestId, error: createError } = await supabase.rpc('create_service_request', {
        p_submission_key: submissionKey,
        p_category_id: Number(categoryId),
        p_neighborhood_id: null,
        p_title: title,
        p_description: description.trim(),
        p_client_name: current.full_name,
        p_client_phone: current.phone,
        p_photo_paths: uploadedPaths,
        p_service_option_ids: optionIds,
      });
      if (createError) throw createError;
      if (!requestId) throw new Error('O banco não confirmou a gravação do pedido.');
      // Aguarda a Edge Function terminar antes de navegar para fora do formulário.
      // Sem o await, a troca de tela pode cancelar a requisição e deixar ai_status=not_started.
      try {
        const { data: moderationData, error: aiModerationError } = await supabase.functions.invoke('moderate-service-request', {
          body: { request_id: requestId, mode: 'request' },
        });
        if (aiModerationError || moderationData?.error) {
          console.warn('A análise automática não concluiu; o pedido permanece privado para revisão humana:', aiModerationError || moderationData.error);
        }
      } catch (aiModerationError) {
        console.warn('Falha ao concluir a análise automática; o pedido permanece privado para revisão humana:', aiModerationError);
      }
      await clearClientRequestDraft();
      onDone?.(requestId);
    } catch (error) {
      if (uploadedPaths.length) {
        await supabase.storage.from('service-request-photos').remove(uploadedPaths).catch(()=>{});
      }
      setNotice(error.message || 'Não foi possível enviar sua solicitação.');
    } finally {
      setBusy(false);
    }
  }

  return <section style={{maxWidth:820,margin:'0 auto',padding:'40px 20px 100px',minHeight:'65vh'}}>
    <button className="auth-cancel" type="button" onClick={onBack}>← Voltar aos meus pedidos</button>
    <span className="section-kicker" style={{display:'block',marginTop:22}}>PORTAL DO CLIENTE</span>
    <h1 style={{fontSize:'clamp(2rem,5vw,3rem)',margin:'8px 0'}}>Solicitar serviço</h1>
    <p style={{color:'#64748b'}}>Escolha a especialidade, indique o tipo de serviço e conte o que precisa. Seus dados de contato serão usados a partir do cadastro.</p>
    {loadingDetails ? <p role="status">Carregando seu cadastro...</p> : <form className="request-form" onSubmit={submit}>
      <label>Profissão / especialidade<select value={categoryId} onChange={e=>selectCategory(e.target.value)} required><option value="">Selecione uma categoria</option>{availableServices.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {category && <div className="category-service-catalog"><h4>Tipo de serviço</h4><p>Selecione o que você precisa.</p><ServiceOptionsPicker category={category} value={selectedServices} onChange={setSelectedServices} idPrefix="client-auth-service" showUnknownEquipment/></div>}
      <label>Breve relato do serviço<textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Conte brevemente o que precisa ser feito" rows="4" maxLength="1200" required minLength={3}/></label>
      <div className="request-upload">
        <b>Fotos do serviço <small>(opcional)</small></b>
        <small>Até 5 imagens, com no máximo 5 MB cada. JPG, PNG, WebP e HEIC/HEIF.</small>
        <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:10}}>
          <button type="button" onClick={()=>document.getElementById('client-auth-request-camera')?.click()}>Tirar foto</button>
          <button type="button" onClick={()=>document.getElementById('client-auth-request-photos')?.click()}>Escolher da galeria</button>
        </div>
        <input id="client-auth-request-camera" type="file" accept="image/*" capture="environment" style={{display:'none'}} onChange={selectPhotos}/>
        <input id="client-auth-request-photos" type="file" accept="image/*" multiple style={{display:'none'}} onChange={selectPhotos}/>
        {photos.length>0 && <div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:12}}>
          {photos.map((file,index) => <div key={file.name + file.lastModified + index} style={{position:'relative',width:104}}>
            <img src={URL.createObjectURL(file)} alt={'Foto selecionada '+(index+1)} style={{width:104,height:104,objectFit:'cover',borderRadius:10,border:'1px solid #e2e8f0'}}/>
            <button type="button" onClick={()=>removeSelectedPhoto(index)} aria-label={'Remover foto '+(index+1)} title="Remover foto" style={{position:'absolute',top:-8,right:-8,width:26,height:26,borderRadius:'50%',border:0,background:'#dc2626',color:'#fff',fontWeight:800,cursor:'pointer'}}>×</button>
          </div>)}
        </div>}
      </div>
      {notice && <div className="request-notice" role="status">{notice}</div>}
      <button className="request-submit" type="submit" disabled={busy}>{busy?'Enviando solicitação...':'Enviar solicitação'}</button>
    </form>}
  </section>;
}

function ClientRequestsPortal({ onNewRequest, onEditDetails, onSwitchAccount, onAdminProfessionalSetup, onSignOut, showProfessionalTab = false, sentConfirmation = false, onDismissSentConfirmation }) {
  const [hasProfessionalProfile, setHasProfessionalProfile] = useState(false)
  useEffect(() => {
    let active = true
    async function checkProfessionalProfile() {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser()
        if (authError) throw authError
        const userId = authData?.user?.id
        if (!userId) return
        const { data, error } = await supabase.from('professional_private_profiles')
          .select('user_id').eq('user_id', userId).maybeSingle()
        if (error) throw error
        if (active) setHasProfessionalProfile(Boolean(data?.user_id))
      } catch (error) {
        console.warn('Não foi possível verificar o cadastro profissional vinculado:', error)
        if (active) setHasProfessionalProfile(false)
      }
    }
    checkProfessionalProfile()
    return () => { active = false }
  }, [])

  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [photoToRemove, setPhotoToRemove] = useState(null)
  const [photoErrorDialog, setPhotoErrorDialog] = useState('')
  const [editingRequestId, setEditingRequestId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editSelectedServices, setEditSelectedServices] = useState([])
  const [requestActionBusy, setRequestActionBusy] = useState(false)
  const [requestActionError, setRequestActionError] = useState('')
  const [activeArea, setActiveArea] = useState('client')
  const [expandedRequestId, setExpandedRequestId] = useState(null)
  const photoPickerRequestId = useRef(null)
  const photoUploadInProgress = useRef(false)

  async function loadRequests() {
    setLoading(true)
    setError('')
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      if (!sessionData.session?.user) throw new Error('Entre na sua conta para consultar seus pedidos.')
      const { data, error: requestsError } = await supabase.rpc('client_list_own_service_requests')
      if (requestsError) throw requestsError
      const requestsWithPhotos = await Promise.all((data || []).map(async request => {
        const [
          { data: serviceOptionIds, error: optionsError },
          { data: unlockedProfessionals, error: unlocksError },
          { data: applianceStatus, error: applianceError },
        ] = await Promise.all([
          supabase.rpc('client_get_own_request_service_option_ids', { p_request_id: request.id }),
          supabase.rpc('client_list_own_request_unlocks', { p_request_id: request.id }),
          supabase.rpc('client_get_own_request_appliance_status', { p_request_id: request.id }),
        ])
        if (optionsError) throw optionsError
        if (unlocksError) throw unlocksError
        if (applianceError) throw applianceError
        const shared = {
          ...request,
          has_air_conditioner: applianceStatus,
          serviceOptionNames: getRequestServiceSelectionLabels(request.category_name, serviceOptionIds || []),
          unlockedProfessionals: unlockedProfessionals || [],
        }
        const paths = Array.isArray(request.photo_paths) ? request.photo_paths : []
        if (!paths.length) return { ...shared, photoItems: [], photoError: '' }
        const [{ data: pendingPhotoPaths, error: pendingPhotoError }, { data: signedFiles, error: signedError }] = await Promise.all([
          supabase.rpc('client_list_own_pending_request_photo_paths', { p_request_id: request.id }),
          supabase.storage.from('service-request-photos').createSignedUrls(paths, 3600),
        ])
        if (pendingPhotoError) throw pendingPhotoError
        if (signedError) return { ...shared, photoItems: [], photoError: 'Não foi possível carregar as fotos deste pedido.' }
        const pendingSet = new Set(pendingPhotoPaths || [])
        return { ...shared, photoItems: (signedFiles || []).map((file, index) => file.signedUrl ? ({ path: paths[index], url: file.signedUrl, moderationStatus: pendingSet.has(paths[index]) ? 'pending_review' : 'approved' }) : null).filter(Boolean) }
      }))
      setRequests(requestsWithPhotos)
    } catch (err) {
      setError(err.message || 'Não foi possível carregar seus pedidos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadRequests() }, [])

  useEffect(() => {
    let pickerReturnTimer
    const refreshWhenVisible = () => {
      if (document.visibilityState !== 'visible') return
      // O seletor de arquivos tira o foco da página. Não recarregue a lista
      // nesse retorno: isso desmonta o cartão e cancela a seleção da foto.
      if (photoPickerRequestId.current) {
        window.clearTimeout(pickerReturnTimer)
        const pickerId = photoPickerRequestId.current
        pickerReturnTimer = window.setTimeout(() => {
          if (photoPickerRequestId.current === pickerId && !photoUploadInProgress.current) {
            photoPickerRequestId.current = null
            loadRequests()
          }
        }, 1200)
        return
      }
      loadRequests()
    }
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      window.clearTimeout(pickerReturnTimer)
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])

  async function removeRequestPhoto(request, photo) {
    setPhotoToRemove(null)
    setRequests(current => current.map(item => item.id === request.id ? { ...item, photoRemoving: photo.path } : item))
    try {
      const { data, error: updateError } = await supabase.rpc('client_remove_own_request_photo', {
        p_request_id: request.id,
        p_photo_path: photo.path,
      })
      if (updateError) throw updateError
      if (data !== true) throw new Error('A foto não pôde ser removida. Verifique se o pedido ainda está em análise.')
      const { error: storageError } = await supabase.storage.from('service-request-photos').remove([photo.path])
      if (storageError) console.warn('A referência foi removida do pedido, mas o arquivo poderá exigir limpeza administrativa:', storageError.message)
      setRequests(current => current.map(item => item.id === request.id
        ? { ...item, photoItems: (item.photoItems || []).filter(entry => entry.path !== photo.path), photoRemoving: null }
        : item))
    } catch (error) {
      setRequests(current => current.map(item => item.id === request.id ? { ...item, photoRemoving: null } : item))
      window.alert(error.message || 'Não foi possível remover a foto.')
    }
  }

  async function startEditingRequest(request) {
    setRequestActionError('')
    setEditingRequestId(request.id)
    setEditDescription(request.description || '')
    setEditSelectedServices([])
    try {
      const [
        { data: optionIds, error: optionsError },
        { data: applianceStatus, error: applianceError },
      ] = await Promise.all([
        supabase.rpc('client_get_own_request_service_option_ids', { p_request_id: request.id }),
        supabase.rpc('client_get_own_request_appliance_status', { p_request_id: request.id }),
      ])
      if (optionsError) throw optionsError
      if (applianceError) throw applianceError
      const savedApplianceStatus = applianceStatus === true ? 'Aparelho: Sim'
        : applianceStatus === false ? 'Aparelho: Não' : null
      setEditSelectedServices([
        ...(savedApplianceStatus ? [savedApplianceStatus] : []),
        ...getRequestServiceSelectionLabels(request.category_name, optionIds || []),
      ])
      setRequests(current => current.map(item => item.id === request.id
        ? { ...item, has_air_conditioner: applianceStatus }
        : item))
    } catch (err) {
      setRequestActionError(err.message || 'Não foi possível carregar os serviços deste pedido.')
    }
  }

  async function saveRequestEdits(request) {
    setRequestActionBusy(true)
    try {
      const optionIds = getRequestServiceOptionIds(request.category_name, editSelectedServices)
      if (!optionIds.length) throw new Error('Selecione ao menos um tipo de serviço.')
      const editedDescription = editDescription.trim()
      const hasAirConditioner = request.category_name === 'Ar-condicionado'
        ? (editSelectedServices.includes('Aparelho: Sim') ? true : editSelectedServices.includes('Aparelho: Não') ? false : null)
        : null
      const { data, error: updateError } = await supabase.rpc('client_update_own_service_request', {
        p_request_id: request.id, p_description: editedDescription || 'Sem descrição adicional.', p_service_option_ids: optionIds, p_has_air_conditioner: hasAirConditioner,
      })
      if (updateError) throw updateError
      if (data !== true) throw new Error('Não foi possível editar esta solicitação. Talvez ela já esteja em atendimento.')

      // Qualquer salvamento de edição exige reanálise integral, inclusive quando
      // só os serviços/opções foram alterados ou nenhuma diferença textual ocorreu.
      const { data: moderationData, error: moderationError } = await supabase.functions.invoke('moderate-service-request', {
        body: { request_id: request.id, mode: 'request' },
      })
      if (moderationError || moderationData?.error) {
        console.warn('As alterações foram salvas, mas a nova moderação não concluiu:', moderationError || moderationData.error)
        await loadRequests()
        setEditingRequestId(null)
        window.alert('As alterações foram salvas, mas não foi possível concluir a nova análise automática agora. O pedido permanece fora da distribuição até a análise ser concluída.')
        return
      }
      setEditingRequestId(null)
      await loadRequests()
    } catch (err) {
      window.alert(err.message || 'Não foi possível salvar as alterações.')
    } finally {
      setRequestActionBusy(false)
    }
  }

  async function toggleRequestActive(request) {
    if (requestActionBusy) return
    setRequestActionError('')
    setRequestActionBusy(true)
    try {
      const isActive = request.status !== 'client_inactive'
      const rpcName = isActive ? 'client_deactivate_own_service_request' : 'client_reactivate_own_service_request'
      const { data, error: actionError } = await supabase.rpc(rpcName, { p_request_id: request.id })
      if (actionError) throw actionError
      if (data !== true) throw new Error(isActive
        ? 'Esta solicitação não pode ser desativada agora.'
        : 'Não foi possível solicitar a reativação.')
      await loadRequests()
    } catch (err) {
      setRequestActionError(err.message || 'Não foi possível atualizar a solicitação.')
    } finally {
      setRequestActionBusy(false)
    }
  }

  async function addRequestPhotos(request, event) {
    const selected = Array.from(event.target.files || [])
    event.target.value = ''
    if (!selected.length) return
    photoPickerRequestId.current = request.id
    photoUploadInProgress.current = true
    const current = requests.find(item => item.id === request.id) || request
    const existing = current.photoItems || []
    const remaining = 5 - existing.length
    if (selected.length > remaining) {
      setPhotoErrorDialog(remaining > 0 ? 'Você pode adicionar mais ' + remaining + ' foto(s). O limite é de 5 por pedido.' : 'Este pedido já atingiu o limite de 5 fotos.')
      photoUploadInProgress.current = false
      photoPickerRequestId.current = null
      return
    }
    const allowed = ['image/jpeg','image/png','image/webp','image/heic','image/heif']
    for (const file of selected) {
      if (!allowed.includes((file.type || '').toLowerCase()) && !/\\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
        setPhotoErrorDialog('Use imagens JPG, PNG, WebP ou HEIC/HEIF.')
        photoUploadInProgress.current = false
        photoPickerRequestId.current = null
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        setPhotoErrorDialog('Cada foto pode ter no máximo 5 MB.')
        photoUploadInProgress.current = false
        photoPickerRequestId.current = null
        return
      }
    }
    const uploadPreviews = selected.map(file => ({ url: URL.createObjectURL(file), name: file.name }))
    setPhotoErrorDialog('')
    setRequests(items => items.map(item => item.id === request.id ? { ...item, photoUploading: true, photoUploadPreview: uploadPreviews } : item))
    const uploaded = []
    const registered = []
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !sessionData.session?.user) throw sessionError || new Error('Sua sessão expirou. Entre novamente para adicionar fotos.')
      const user = sessionData.session.user
      for (const originalFile of selected) {
        const file = await compressRequestPhotoForModeration(originalFile)
        const safeName = file.name.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '-').slice(-70) || 'foto.jpg'
        const unique = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)
        const path = user.id + '/pedido-' + request.id + '/' + unique + '-' + safeName
        const contentType = file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : file.name.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg')
        const { error: uploadError } = await supabase.storage.from('service-request-photos').upload(path, file, { upsert: false, contentType })
        if (uploadError) throw uploadError
        uploaded.push(path)
        // Obtenha a URL de exibição antes de registrar a foto no banco.
        // Se a URL falhar, o arquivo ainda é órfão e será removido no catch.
        const { data: signed, error: signedError } = await supabase.storage.from('service-request-photos').createSignedUrl(path, 3600)
        if (signedError || !signed?.signedUrl) throw signedError || new Error('Não foi possível preparar a visualização da foto. O arquivo será descartado e nada será registrado.')

        const { data: added, error: addError } = await supabase.rpc('client_add_own_request_photo', {
          p_request_id: request.id,
          p_photo_path: path,
        })
        if (addError) throw addError
        if (added !== true) throw new Error('Não foi possível incluir a foto. Confira se a solicitação permite novos anexos e se há espaço entre as 5 fotos permitidas.')
        registered.push(path)
        setRequests(items => items.map(item => item.id === request.id
          ? { ...item, photoItems: [...(item.photoItems || []), { path, url: signed.signedUrl, moderationStatus: 'pending_review' }] }
          : item))
      }
      // Foto nova altera o conjunto do pedido. Mostra imediatamente "Em análise"
      // e reanalisa descrição, serviços e todas as imagens em uma única decisão.
      setRequests(items => items.map(item => item.id === request.id
        ? { ...item, status: 'pending_review', ai_status: 'review_required' }
        : item))
      const { data: moderationData, error: aiModerationError } = await supabase.functions.invoke('moderate-service-request', {
        body: { request_id: request.id, mode: 'request' },
      })
      if (aiModerationError || moderationData?.error) {
        console.warn('A reanálise conjunta não concluiu; o pedido permanece fora da distribuição:', aiModerationError || moderationData.error)
      }
      await loadRequests()
      setPhotoErrorDialog('success')
    } catch (error) {
      const orphaned = uploaded.filter(path => !registered.includes(path))
      if (orphaned.length) {
        const { error: cleanupError } = await supabase.storage.from('service-request-photos').remove(orphaned)
        if (cleanupError) console.warn('Não foi possível limpar arquivos sem registro:', cleanupError.message)
      }
      console.error('Falha ao adicionar fotos à solicitação:', error)
      const detail = error?.message || 'Erro inesperado durante o envio.'
      setPhotoErrorDialog('Não foi possível concluir o envio. ' + detail + ' O editor continuará aberto para você conferir e tentar novamente.')
    } finally {
      photoUploadInProgress.current = false
      photoPickerRequestId.current = null
      uploadPreviews.forEach(preview => URL.revokeObjectURL(preview.url))
      setRequests(items => items.map(item => item.id === request.id ? { ...item, photoUploading: false, photoUploadPreview: [] } : item))
    }
  }

  const statusLabels = {
    pending_review: 'Em análise',
    needs_changes: 'Ajustes solicitados',
    open: 'Procurando profissional',
    in_progress: 'Em andamento',
    completed: 'Concluído',
    cancelled: 'Cancelado',
    client_inactive: 'Desativado pelo cliente',
    rejected: 'Não aprovado',
    archived: 'Arquivado',
    reserved: 'Em atendimento'
  }
  const getRequestStatusPresentation = request => {
    if (request.status === 'open' && (request.unlockedProfessionals || []).length > 0) {
      return { label: 'Profissional encontrado', background: '#dcfce7', color: '#216342' }
    }
    if (request.status === 'open') {
      return { label: 'Procurando profissional', background: '#eaf2ff', color: '#2455a6' }
    }
    if (request.status === 'pending_review') {
      return { label: 'Em análise', background: '#fff7e6', color: '#8a5a00' }
    }
    if (request.status === 'needs_changes') {
      return { label: 'Ajustes solicitados', background: '#fff7ed', color: '#9a3412' }
    }
    return { label: statusLabels[request.status] || 'Em acompanhamento', background: '#f1f5f9', color: '#475569' }
  }

  const orderedRequests = [...requests].sort((left, right) => {
    const leftInactive = left.status === 'client_inactive', rightInactive = right.status === 'client_inactive'
    if (leftInactive !== rightInactive) return leftInactive ? 1 : -1
    return new Date(right.created_at || 0) - new Date(left.created_at || 0)
  })
  const visibleRequests = orderedRequests.filter(request => request.status !== 'client_inactive')
  const inactiveRequests = orderedRequests.filter(request => request.status === 'client_inactive')

  return (
    <section className={"client-portal-shell " + (activeArea === "professional" ? "professional-area" : "")} style={{maxWidth:1040,margin:'0 auto',padding:'24px 20px 100px',minHeight:'65vh'}}>
      <style>{'.client-portal-shell .portal-area-switcher{display:flex;gap:0;border-bottom:1px solid #e2e8f0;margin:-24px -20px 26px;padding:0 20px}.client-portal-shell .portal-area-tab{flex:1;justify-content:center;min-height:56px;border:0;border-bottom:4px solid transparent;border-radius:0;background:transparent;color:#526171;font-size:15px}.client-portal-shell .portal-area-tab.is-current{border-bottom-color:#c65316;color:#a94716;font-weight:750}.client-portal-shell .portal-area-tab small,.client-portal-shell .portal-area-icon{display:none}.client-portal-shell .client-portal-heading{display:flex;flex-direction:column;gap:16px;margin-bottom:22px}.client-portal-shell .client-portal-heading h1{margin:0;color:#16324f;font-size:clamp(27px,5vw,36px)}.client-portal-shell .client-portal-actions{width:100%}.client-portal-shell .client-portal-actions .access-primary{width:100%;min-height:58px;border-radius:18px;background:#c65316;font-size:18px;font-weight:800}.client-portal-shell .client-request-card summary::-webkit-details-marker,.client-portal-shell .client-inactive-group summary::-webkit-details-marker{display:none}.client-portal-shell .client-request-card[open]>.client-request-summary{border-bottom:1px solid #edf0f2}@media(min-width:700px){.client-portal-shell .portal-area-switcher{margin-top:0}.client-portal-shell .client-portal-heading{flex-direction:row;align-items:center;justify-content:space-between}.client-portal-shell .client-portal-actions{width:auto}.client-portal-shell .client-portal-actions .access-primary{width:auto;min-width:220px}}'} </style>
      {sentConfirmation && <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onDismissSentConfirmation?.() }} style={{position:'fixed',inset:0,zIndex:12000,display:'grid',placeItems:'center',padding:20,background:'rgba(15,23,42,.5)'}}><section role="dialog" aria-modal="true" aria-labelledby="request-sent-title" style={{width:'min(100%,380px)',padding:24,borderRadius:18,background:'#fff',boxShadow:'0 20px 60px rgba(15,23,42,.25)',textAlign:'center'}}><div aria-hidden="true" style={{width:52,height:52,margin:'0 auto 14px',borderRadius:'50%',display:'grid',placeItems:'center',background:'#e8f7ee',color:'#176b48',fontSize:28,fontWeight:800}}>✓</div><h2 id="request-sent-title" style={{margin:'0 0 8px',color:'#16324f'}}>Solicitação enviada!</h2><p style={{margin:'0 0 20px',color:'#526171',lineHeight:1.5}}>Sua solicitação foi recebida e está aguardando análise. Você pode acompanhá-la em Meus pedidos.</p><button type="button" className="access-primary" onClick={onDismissSentConfirmation} style={{minWidth:120,minHeight:44}}>OK</button></section></div>}
      <div className="portal-area-switcher" aria-label="Alternar área">
        <button type="button" className={"portal-area-tab " + (activeArea === "client" ? "is-current" : "")} onClick={() => setActiveArea("client")} aria-current={activeArea === "client" ? "page" : undefined}>
          <span className="portal-area-copy"><strong>Área do cliente</strong></span>
        </button>
        {(hasProfessionalProfile || showProfessionalTab) && <button type="button" className={"portal-area-tab " + (activeArea === "professional" ? "is-current" : "")} onClick={onSwitchAccount} aria-current={activeArea === "professional" ? "page" : undefined}>
          <span className="portal-area-copy"><strong>Área profissional</strong></span>
        </button>}
      </div>
      {activeArea === "professional" ? <div className="auth-message portal-area-prompt" role="status"><strong>Complete seu cadastro profissional</strong><p>Use o mesmo login. Seu endereço já cadastrado será reaproveitado; faltam os dados privados e a seleção dos serviços que você atende.</p><button className="access-primary" onClick={showProfessionalTab && !hasProfessionalProfile && onAdminProfessionalSetup ? onAdminProfessionalSetup : onSwitchAccount}>{showProfessionalTab && !hasProfessionalProfile ? "Completar cadastro profissional" : "Cadastrar como profissional"}</button></div> : <>
      <div className="client-portal-heading">
        <div className="client-portal-actions"><button className="access-primary" onClick={onNewRequest} style={{width:"100%",minHeight:58,borderRadius:18,background:"#c65316",fontSize:18,fontWeight:800}}>Solicitar serviço</button></div>
        <div><h1>Meus pedidos</h1></div>
      </div>
      {loading ? <p role="status">Carregando seus pedidos...</p> : error ? <div className="auth-message error" role="alert">{error}<button className="auth-cancel" onClick={loadRequests}>Tentar novamente</button></div> : requests.length === 0 ? (
        <div style={{padding:28,border:'1px solid #e2e8f0',borderRadius:16,background:'#fff'}}>
          <h2 style={{marginTop:0}}>Você ainda não tem pedidos.</h2>
          <p style={{color:'#64748b'}}>Quando fizer uma solicitação, ela aparecerá aqui para você acompanhar.</p>
          <button className="access-primary" onClick={onNewRequest}>Encontrar um serviço</button>
        </div>
      ) : (
        <div style={{display:'grid',gap:14}}>
                    {visibleRequests.length>0 && <div style={{display:"grid",gap:12}}>{visibleRequests.map(request => (
            <details key={request.id} className="client-request-card" open={expandedRequestId === request.id} style={{border:"1px solid #dfe3e6",borderRadius:16,background:"#fff",overflow:"hidden"}}>
              <summary className="client-request-summary" onClick={event => {event.preventDefault();setExpandedRequestId(current => current === request.id ? null : request.id)}} style={{listStyle:"none",cursor:"pointer",padding:"16px 18px",display:"grid",gap:8}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}><strong style={{fontSize:18,color:"#16324f"}}>{request.category_name || "Solicitação"}</strong><span className="request-status-pill" style={{flexShrink:0,background:getRequestStatusPresentation(request).background,color:getRequestStatusPresentation(request).color}}>{getRequestStatusPresentation(request).label}</span></div>
                <span style={{fontSize:13,color:"#64748b"}}>Pedido #{request.id}{request.created_at ? " · Enviada em "+new Date(request.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : ""}</span>
                {request.serviceOptionNames?.length>0 && <strong style={{fontSize:14,color:"#16324f"}}>{request.serviceOptionNames.join(" · ")}</strong>}
                {request.description && <span style={{fontSize:14,color:"#526171",lineHeight:1.45,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{request.description}</span>}
                <span style={{display:"inline-flex",alignItems:"center",justifyContent:"center",justifySelf:"start",marginTop:4,minHeight:36,padding:"0 15px",borderRadius:9,background:"#f97316",color:"#fff",fontSize:13,fontWeight:750,boxShadow:"0 3px 8px rgba(249,115,22,.22)"}}>{expandedRequestId === request.id ? "Recolher detalhes  ⌃" : "Ver detalhes  ⌄"}</span>
              </summary>
              {request.status === 'needs_changes' && <div role="alert" style={{margin:'0 18px 12px',padding:'12px 14px',border:'1px solid #f3b4a0',borderRadius:10,background:'#fff4ef',color:'#9a3412',fontSize:14,lineHeight:1.45}}>
                <strong>Revise sua solicitação.</strong> O relato não corresponde ao serviço selecionado. Confira a categoria ou a descrição.
              </div>}
              <div style={{padding:"0 18px 18px"}}>
              {editingRequestId !== request.id && ['pending_review','needs_changes','open'].includes(request.status) && <div style={{display:'flex',justifyContent:'flex-end',margin:'0 0 8px'}}><button type="button" className="request-edit-button" onClick={() => startEditingRequest(request)}>Editar</button></div>}
              {editingRequestId === request.id ? <div style={{display:'grid',gap:10,margin:'12px 0'}}>
                <div style={{display:'grid',gap:7}}>
                  <ServiceOptionsPicker category={request.category_name} value={editSelectedServices} onChange={setEditSelectedServices} idPrefix={'edit-request-'+request.id} showUnknownEquipment/>
                </div>
                <label style={{display:'grid',gap:5,fontSize:13,fontWeight:600,color:'#334155'}}>Descrição do serviço
                  <textarea value={editDescription} onChange={event => setEditDescription(event.target.value)} maxLength={2000} rows={4} style={{width:'100%',padding:12,border:'1px solid #cbd5e1',borderRadius:9,fontSize:15,resize:'vertical'}}/>
                </label>
                {!['rejected','archived','cancelled'].includes(request.status) && <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',margin:'2px 0 4px'}}>
                  <button type="button" onClick={() => { photoPickerRequestId.current = request.id; document.getElementById('client-request-files-'+request.id)?.click() }} disabled={request.photoUploading || (request.photoItems?.length || 0) >= 5} style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:8,minWidth:148,minHeight:request.photoUploading ? 112 : 42,padding:request.photoUploading ? '10px 12px' : '8px 13px',border:request.photoUploading ? '1px solid #f2b18f' : '1px solid #e96b32',borderRadius:10,background:request.photoUploading ? '#fff7f2' : '#fff',color:'#252a2b',fontWeight:700,fontSize:13,cursor:'pointer',opacity:(request.photoItems?.length || 0) >= 5 ? .55 : 1}}>
                    {request.photoUploading ? <>
                      <span style={{fontSize:12,color:'#cf5723'}}>Enviando foto(s)…</span>
                      <span style={{display:'flex',gap:5,alignItems:'center',justifyContent:'center'}}>
                        {(request.photoUploadPreview || []).slice(0,3).map((preview,index)=><img key={preview.url} src={preview.url} alt={'Foto em envio '+(index+1)} style={{width:34,height:34,objectFit:'cover',borderRadius:6,border:'1px solid #f2b18f'}}/>)}
                      </span>
                      <span aria-hidden="true" style={{display:'block',width:'100%',height:5,overflow:'hidden',borderRadius:8,background:'#f5d8c9'}}>
                        <span className="photo-upload-progress-indicator" style={{display:'block',height:'100%',width:'38%',borderRadius:8,background:'#e96b32'}}/>
                      </span>
                      <span style={{fontSize:11,color:'#80513b',fontWeight:500}}>Aguarde o envio terminar</span>
                    </> : <><span aria-hidden="true" style={{fontSize:18,lineHeight:1,color:'#e96b32'}}>＋</span>Adicionar fotos</>}
                  </button>
                  <small style={{color:'#64748b'}}>{(request.photoItems?.length || 0) + ' de 5 fotos'}</small>
                  <input id={'client-request-files-'+request.id} type="file" accept="image/*" multiple style={{display:'none'}} onChange={event => addRequestPhotos(request,event)}/>
                </div>}
                {photoErrorDialog && <div role="status" style={{display:'flex',alignItems:'flex-start',gap:10,padding:'12px 14px',margin:'8px 0',border:'1px solid '+(photoErrorDialog === 'success'?'#b7dfc4':'#f1c5b4'),borderRadius:12,background:photoErrorDialog === 'success'?'#f1fbf4':'#fff7f2',color:photoErrorDialog === 'success'?'#285c3b':'#713b2b',fontSize:13,lineHeight:1.5}}>
                  <span aria-hidden="true" style={{fontSize:18,color:photoErrorDialog === 'success'?'#26834a':'#d65f32'}}>{photoErrorDialog === 'success'?'✓':'ⓘ'}</span>
                  <div style={{flex:1}}><strong style={{display:'block',marginBottom:photoErrorDialog === 'success'?0:3,color:photoErrorDialog === 'success'?'#28633e':'#a84625'}}>{photoErrorDialog === 'success'?'Foto enviada':'Não foi possível concluir'}</strong>{photoErrorDialog !== 'success' && photoErrorDialog}</div>
                  <button type="button" onClick={()=>setPhotoErrorDialog('')} aria-label="Fechar aviso" style={{border:0,background:'transparent',color:photoErrorDialog === 'success'?'#28633e':'#a84625',fontSize:20,lineHeight:1}}>×</button>
                </div>}
                {request.photoItems?.length > 0 && <div aria-label="Fotos da solicitação" style={{display:'flex',gap:12,flexWrap:'wrap',margin:'4px 0 12px'}}>
                  {request.photoItems.map((photo,index) => <div key={photo.path} style={{position:'relative',width:104,height:104}}>
                    <a href={photo.url} target="_blank" rel="noreferrer" aria-label={'Abrir foto '+(index+1)}><img src={photo.url} alt={'Foto anexada ao pedido '+request.id} loading="lazy" style={{width:104,height:104,objectFit:'cover',borderRadius:10,border:'1px solid #e2e8f0'}}/></a>
                    {photo.moderationStatus === 'pending_review' && <span style={{position:'absolute',left:4,right:4,bottom:4,padding:'3px 4px',borderRadius:6,background:'rgba(255,247,237,.96)',color:'#9a3412',fontSize:10,fontWeight:700,textAlign:'center'}}>Em análise</span>}
                    {['pending_review','needs_changes'].includes(request.status) && <button type="button" onClick={() => setPhotoToRemove({ request, photo })} disabled={request.photoRemoving === photo.path || request.photoUploading} aria-label={'Remover foto '+(index+1)} title="Remover foto" style={{position:'absolute',top:-8,right:-8,width:28,height:28,borderRadius:'50%',border:'2px solid #fff',background:'#dc2626',color:'#fff',fontSize:20,fontWeight:700,lineHeight:1,cursor:'pointer',opacity:request.photoRemoving === photo.path ? .55 : 1}}>{request.photoRemoving === photo.path ? '…' : '×'}</button>}
                    {photoToRemove?.request.id === request.id && photoToRemove?.photo.path === photo.path && <div role="dialog" aria-label="Confirmar remoção da foto" style={{position:'absolute',zIndex:30,top:'calc(100% + 8px)',left:0,width:280,maxWidth:'min(280px, calc(100vw - 56px))',boxSizing:'border-box',display:'grid',gap:9,padding:'11px 12px',border:'1px solid #cbd5e1',borderRadius:12,background:'#fff',boxShadow:'0 10px 28px rgba(15,23,42,.20)'}}>
                      <span style={{fontSize:13,color:'#334155',fontWeight:650}}>Deseja remover a foto?</span>
                      <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
                        <button type="button" onClick={() => setPhotoToRemove(null)} className="auth-cancel" style={{padding:'7px 11px'}}>Cancelar</button>
                        <button type="button" onClick={() => removeRequestPhoto(photoToRemove.request,photoToRemove.photo)} disabled={request.photoRemoving === photo.path} style={{padding:'7px 11px',border:0,borderRadius:9,background:'#dc2626',color:'#fff',fontWeight:700,cursor:'pointer'}}>Remover</button>
                      </div>
                    </div>}
                  </div>)}
                </div>}
                <small style={{color:'#64748b'}}>Qualquer alteração na solicitação — serviços, descrição, aparelho ou fotos — passa por uma nova análise completa antes de voltar a aparecer para profissionais.</small>
                <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                  <button type="button" className="access-primary" onClick={() => saveRequestEdits(request)} disabled={requestActionBusy}>{requestActionBusy ? 'Salvando...' : 'Salvar alterações'}</button>
                  <button type="button" className="auth-cancel" onClick={() => setEditingRequestId(null)} disabled={requestActionBusy}>Cancelar</button>
                </div>
              </div> : null}
              {request.status === 'client_inactive' && <p style={{margin:'12px 0',fontSize:13,color:'#64748b'}}>Solicitação desativada. Ela não aparece para novos profissionais. Ao ativar, será enviada novamente para análise antes de voltar à distribuição.</p>}
              {editingRequestId !== request.id && request.photoItems?.length > 0 && <div style={{display:'flex',gap:12,flexWrap:'wrap',margin:'12px 0'}}>
                {request.photoItems.map((photo,index) => <div key={photo.path} style={{position:'relative',width:104,height:104}}>
                  <a href={photo.url} target="_blank" rel="noreferrer" aria-label={'Abrir foto '+(index+1)}><img src={photo.url} alt={'Foto anexada ao pedido '+request.id} loading="lazy" style={{width:104,height:104,objectFit:'cover',borderRadius:10,border:'1px solid #e2e8f0'}}/></a>
                  {photo.moderationStatus === 'pending_review' && <span style={{position:'absolute',left:4,right:4,bottom:4,padding:'3px 4px',borderRadius:6,background:'rgba(255,247,237,.96)',color:'#9a3412',fontSize:10,fontWeight:700,textAlign:'center'}}>Em análise</span>}
                </div>)}
              </div>}
              {editingRequestId !== request.id && ['pending_review','needs_changes'].includes(request.status) && <>
                <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',margin:'14px 0'}}>
                  <button type="button" onClick={() => { photoPickerRequestId.current = request.id; document.getElementById('client-request-files-'+request.id)?.click() }} disabled={request.photoUploading || (request.photoItems?.length || 0) >= 5} style={{width:116,minHeight:92,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:7,border:'1.5px dashed #e96b32',borderRadius:12,background:'#fff7f2',color:'#252a2b',fontWeight:700,fontSize:13,cursor:'pointer',transition:'background .18s,border-color .18s',opacity:(request.photoItems?.length || 0) >= 5 ? .55 : 1}}>
                    <span aria-hidden="true" style={{fontSize:26,lineHeight:1,color:'#e96b32'}}>＋</span>
                    <span>Acrescentar fotos</span>
                  </button>
                  <small style={{color:'#64748b'}}>{(request.photoItems?.length || 0) + ' de 5 fotos'}</small>
                </div>
                <input id={'client-request-files-'+request.id} type="file" accept="image/*" multiple style={{display:'none'}} onChange={event => addRequestPhotos(request,event)}/>
              </>}
              {request.photoError && <p style={{fontSize:13,color:'#b45309'}}>{request.photoError}</p>}

              {(request.unlockedProfessionals || []).length > 0 && <section aria-label="Profissionais que desbloquearam esta solicitação" style={{margin:'16px -9px 0',width:'calc(100% + 18px)',boxSizing:'border-box',padding:'14px 16px',border:'1px solid #e2e8f0',borderRadius:13,background:'#fff',boxShadow:'0 5px 16px rgba(15,23,42,.10)'}}>
                <h3 style={{margin:'0 0 3px',fontSize:13,fontWeight:700,lineHeight:1.45,color:'#216342'}}>{(request.unlockedProfessionals || []).length === 1 ? 'Profissional encontrado!' : 'Profissionais encontrados!'}</h3>
                <p style={{margin:'0 0 10px',fontSize:12,lineHeight:1.45,color:'#84909d'}}>Veja abaixo quem liberou os dados da sua solicitação e pode entrar em contato.</p>
                <div style={{display:'grid',gap:0}}>
                  {request.unlockedProfessionals.map((professional,index) => {
                    const phoneDigits = String(professional.professional_phone || '').replace(/\D/g,'')
                    const whatsappDigits = phoneDigits.startsWith('55') ? phoneDigits : '55' + phoneDigits
                    return <article key={professional.professional_id} style={{padding:index===0?'2px 0 0':'12px 0 0',marginTop:index===0?0:12,borderTop:index===0?'0':'1px solid #edf0f2'}}>
                      {professional.is_banned ? <><strong style={{display:'block',fontSize:14,lineHeight:1.45,fontWeight:700,color:'#b91c1c'}}>Profissional bloqueado pela plataforma</strong><span style={{display:'block',marginTop:3,fontSize:12,color:'#7b8794'}}>Este profissional não pode mais atender pela plataforma.</span></> : <><strong style={{display:'block',fontSize:14,lineHeight:1.45,fontWeight:700,color:'#334155'}}>{formatPortalDisplayName(professional.professional_name) || 'Profissional'} — {professional.profession || request.category_name}</strong>
                      <span style={{display:'block',marginTop:2,fontSize:12,color:'#7b8794'}}>Acesso liberado em {professional.unlocked_at ? new Date(professional.unlocked_at).toLocaleDateString('pt-BR') : 'data não disponível'}</span>
                      <div style={{display:'grid',gap:5,marginTop:8,fontSize:14,lineHeight:1.5,color:'#475569'}}>
                        <span>☎ {professional.professional_phone ? <a href={'tel:+' + (phoneDigits.startsWith('55') ? phoneDigits : '55' + phoneDigits)} style={{color:'inherit',fontSize:'inherit',fontWeight:400,textDecoration:'none'}}>{professional.professional_phone}</a> : 'Não informado'}</span>
                        <span>✉ {professional.professional_email ? <a href={'mailto:' + professional.professional_email} style={{color:'inherit',fontSize:'inherit',fontWeight:400,textDecoration:'none'}}>{professional.professional_email}</a> : 'Não informado'}</span>
                      </div>
                      {phoneDigits && <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:10}}>
                        <a href={'https://wa.me/' + whatsappDigits} target="_blank" rel="noreferrer" style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:42,border:0,borderRadius:9,background:'#15803d',color:'#fff',textDecoration:'none',fontWeight:700,fontSize:13}}>WhatsApp</a>
                        <a href={'tel:+' + (phoneDigits.startsWith('55') ? phoneDigits : '55' + phoneDigits)} style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:42,border:'1px solid #d97706',borderRadius:9,background:'#fff',color:'#a64b0b',textDecoration:'none',fontWeight:700,fontSize:13}}>Ligar</a>
                      </div>}
                      <ServiceReportForm requestId={request.id} reporterRole="client" reportedUserId={professional.professional_id} reportedName={professional.professional_name || "Profissional"} />
                      </>}
                    </article>
                  })}
                </div>
              </section>}
              {['pending_review','needs_changes','open','client_inactive'].includes(request.status) && editingRequestId !== request.id && <div style={{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:10,marginTop:18,paddingTop:14,borderTop:'1px solid #e2e8f0'}}>
                <span style={{fontSize:13,fontWeight:650,color:request.status==='client_inactive'?'#64748b':'#b91c1c'}}>{request.status==='client_inactive'?'Ativar solicitação':'Desativar solicitação'}</span>
                <button type="button" role="switch" aria-checked={request.status!=='client_inactive'} aria-label={request.status==='client_inactive'?'Ativar solicitação':'Desativar solicitação'} title={request.status==='client_inactive'?'Ativar solicitação':'Desativar solicitação'} onClick={() => toggleRequestActive(request)} disabled={requestActionBusy} style={{position:'relative',width:52,height:30,padding:0,border:0,borderRadius:99,background:request.status==='client_inactive'?'#9ca3af':'#16a34a',cursor:requestActionBusy?'wait':'pointer',transition:'background .2s',opacity:requestActionBusy?.65:1,flexShrink:0}}>
                  <span style={{position:'absolute',top:3,left:request.status==='client_inactive'?3:25,width:24,height:24,borderRadius:'50%',background:'#fff',boxShadow:'0 1px 3px rgba(0,0,0,.25)',transition:'left .2s'}}/>
                </button>
              </div>}
              {requestActionError && <p role="alert" style={{margin:'8px 0 0',fontSize:13,color:'#b91c1c',textAlign:'right'}}>{requestActionError}</p>}
            </div></details>
          ))}</div>}
          {inactiveRequests.length>0 && <details className="client-inactive-group" style={{border:"1px solid #dfe3e6",borderRadius:14,background:"#fff",overflow:"hidden"}}><summary style={{listStyle:"none",cursor:"pointer",padding:"15px 18px",fontWeight:750,color:"#526171"}}>Desativados ({inactiveRequests.length})　⌄</summary><div style={{display:"grid",gap:12,padding:"0 12px 12px"}}>{inactiveRequests.map(request => (
            <details key={request.id} style={{border:"1px solid #dfe3e6",borderRadius:16,background:"#fff",overflow:"hidden"}} onToggle={event => {if(event.currentTarget.open)setExpandedRequestId(request.id);else if(expandedRequestId===request.id)setExpandedRequestId(null)}}>
              <summary style={{listStyle:"none",cursor:"pointer",padding:"16px 18px",display:"grid",gap:8}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}><strong style={{fontSize:18,color:"#16324f"}}>{request.category_name || "Solicitação"}</strong><span className="request-status-pill" style={{flexShrink:0,background:getRequestStatusPresentation(request).background,color:getRequestStatusPresentation(request).color}}>{getRequestStatusPresentation(request).label}</span></div>
                <span style={{fontSize:13,color:"#64748b"}}>Pedido #{request.id}{request.created_at ? " · "+new Date(request.created_at).toLocaleDateString("pt-BR") : ""}</span>
                {request.serviceOptionNames?.length>0 && <strong style={{fontSize:14,color:"#16324f"}}>{request.serviceOptionNames.join(" · ")}</strong>}
                {request.description && <span style={{fontSize:14,color:"#526171",lineHeight:1.45,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{request.description}</span>}
                <span style={{display:"inline-flex",alignItems:"center",justifyContent:"center",justifySelf:"start",marginTop:4,minHeight:36,padding:"0 15px",borderRadius:9,background:"#f97316",color:"#fff",fontSize:13,fontWeight:750,boxShadow:"0 3px 8px rgba(249,115,22,.22)"}}>Ver detalhes  ⌄</span>
              </summary><div style={{padding:"0 18px 18px"}}>
              <div className="request-card-topline">
                <span className="section-kicker request-card-category">{request.category_name || 'Solicitação'}</span>
                <div className="request-card-status-actions">
                  <span className="request-status-pill" style={{background:getRequestStatusPresentation(request).background,color:getRequestStatusPresentation(request).color}}>{getRequestStatusPresentation(request).label}</span>
                  {['pending_review','needs_changes','open'].includes(request.status) && editingRequestId !== request.id && <button type="button" className="request-edit-button" onClick={() => startEditingRequest(request)}>✎ Editar solicitação</button>}
                </div>
              </div>
              {request.category_name === 'Ar-condicionado' && request.has_air_conditioner !== null && request.has_air_conditioner !== undefined && <div style={{fontSize:14,color:'#475569',fontWeight:600,marginTop:5,marginBottom:2}}>Já tem o aparelho: {request.has_air_conditioner ? 'Sim' : 'Não'}</div>}{request.serviceOptionNames?.length > 0 && <div style={{fontSize:14,color:'#475569',fontWeight:600,marginTop:5,marginBottom:2}}>{request.serviceOptionNames.join(' · ')}</div>}
              {editingRequestId === request.id ? <div style={{display:'grid',gap:10,margin:'12px 0'}}>
                <div style={{display:'grid',gap:7}}>
                  <strong style={{fontSize:14,color:'#334155'}}>Categoria principal: {request.category_name}</strong>
                  <span style={{fontSize:13,color:'#64748b'}}>A categoria principal não pode ser alterada. Escolha os serviços dentro desta categoria:</span>
                  <ServiceOptionsPicker category={request.category_name} value={editSelectedServices} onChange={setEditSelectedServices} idPrefix={'edit-request-'+request.id} showUnknownEquipment/>
                </div>
                <label style={{display:'grid',gap:5,fontSize:13,fontWeight:600,color:'#334155'}}>Descrição do serviço
                  <textarea value={editDescription} onChange={event => setEditDescription(event.target.value)} maxLength={2000} rows={4} style={{width:'100%',padding:12,border:'1px solid #cbd5e1',borderRadius:9,fontSize:15,resize:'vertical'}}/>
                </label>
                <small style={{color:'#64748b'}}>Qualquer alteração na solicitação — serviços, descrição, aparelho ou fotos — passa por uma nova análise completa antes de voltar a aparecer para profissionais.</small>
                <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                  <button type="button" className="access-primary" onClick={() => saveRequestEdits(request)} disabled={requestActionBusy}>{requestActionBusy ? 'Salvando...' : 'Salvar alterações'}</button>
                  <button type="button" className="auth-cancel" onClick={() => setEditingRequestId(null)} disabled={requestActionBusy}>Cancelar</button>
                </div>
              </div> : <>
                {request.description && !/^\s*\(?\s*#{1,6}\s*.+?\s*[—-]\s*.+?\s*\)?\s*$/u.test(request.description.trim()) && <p style={{color:'#475569',margin:'8px 0 14px'}}>{request.description}</p>}
              </>}
              {request.status === 'client_inactive' && <p style={{margin:'12px 0',fontSize:13,color:'#64748b'}}>Solicitação desativada. Ela não aparece para novos profissionais. Ao ativar, será enviada novamente para análise antes de voltar à distribuição.</p>}
              {request.photoItems?.length > 0 && <div style={{display:'flex',gap:12,flexWrap:'wrap',margin:'12px 0'}}>
                {request.photoItems.map((photo,index) => <div key={photo.path} style={{position:'relative',width:104,height:104}}>
                  <a href={photo.url} target="_blank" rel="noreferrer" aria-label={'Abrir foto '+(index+1)}><img src={photo.url} alt={'Foto anexada ao pedido '+request.id} loading="lazy" style={{width:104,height:104,objectFit:'cover',borderRadius:10,border:'1px solid #e2e8f0'}}/></a>
                  {['pending_review','needs_changes'].includes(request.status) && <button type="button" onClick={() => setPhotoToRemove({ request, photo })} disabled={request.photoRemoving === photo.path || request.photoUploading} aria-label={'Remover foto '+(index+1)} title="Remover foto" style={{position:'absolute',top:-8,right:-8,width:28,height:28,borderRadius:'50%',border:'2px solid #fff',background:'#dc2626',color:'#fff',fontSize:20,fontWeight:700,lineHeight:1,cursor:'pointer',opacity:request.photoRemoving === photo.path ? .55 : 1}}>{request.photoRemoving === photo.path ? '…' : '×'}</button>}
                </div>)}
              </div>}
              {photoToRemove?.request.id === request.id && <div role="dialog" aria-label="Confirmar remoção da foto" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',padding:'12px 14px',margin:'10px 0',border:'1px solid #e2e8f0',borderRadius:12,background:'#f8fafc'}}>
                <span style={{fontSize:14,color:'#334155',fontWeight:600}}>Deseja remover esta foto?</span>
                <div style={{display:'flex',gap:8}}>
                  <button type="button" onClick={() => setPhotoToRemove(null)} className="auth-cancel" style={{padding:'8px 14px'}}>Cancelar</button>
                  <button type="button" onClick={() => removeRequestPhoto(photoToRemove.request,photoToRemove.photo)} disabled={request.photoRemoving === photoToRemove.photo.path} style={{padding:'8px 14px',border:0,borderRadius:9,background:'#dc2626',color:'#fff',fontWeight:700,cursor:'pointer'}}>Remover</button>
                </div>
              </div>}
              {['pending_review','needs_changes'].includes(request.status) && <>
                <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',margin:'14px 0'}}>
                  <button type="button" onClick={() => { photoPickerRequestId.current = request.id; document.getElementById('client-request-files-'+request.id)?.click() }} disabled={request.photoUploading || (request.photoItems?.length || 0) >= 5} style={{width:116,minHeight:92,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:7,border:'1.5px dashed #94a3b8',borderRadius:12,background:'#f8fafc',color:'#334155',fontWeight:700,fontSize:13,cursor:'pointer',opacity:(request.photoItems?.length || 0) >= 5 ? .55 : 1}}>
                    <span aria-hidden="true" style={{fontSize:26,lineHeight:1,color:'#2563eb'}}>＋</span>
                    <span>Acrescentar fotos</span>
                  </button>
                  <small style={{color:'#64748b'}}>{(request.photoItems?.length || 0) + ' de 5 fotos'}</small>
                </div>
                <input id={'client-request-files-'+request.id} type="file" accept="image/*" multiple style={{display:'none'}} onChange={event => addRequestPhotos(request,event)}/>
              </>}
              {request.photoError && <p style={{fontSize:13,color:'#b45309'}}>{request.photoError}</p>}
              <div style={{display:'flex',gap:16,flexWrap:'wrap',fontSize:13,color:'#64748b'}}>
                <span>Protocolo #{request.id}</span>
                {request.neighborhood_name && <span>{request.neighborhood_name}</span>}
                <span>{request.created_at ? new Date(request.created_at).toLocaleDateString('pt-BR') : ''}</span>
              </div>
              {(request.unlockedProfessionals || []).length > 0 && <section aria-label="Profissionais que desbloquearam esta solicitação" style={{marginTop:16,padding:'13px 14px',border:'1px solid #e2e8f0',borderRadius:12,background:'#fff'}}>
                <h3 style={{margin:'0 0 3px',fontSize:13,fontWeight:700,lineHeight:1.45,color:'#216342'}}>{(request.unlockedProfessionals || []).length === 1 ? 'Profissional encontrado!' : 'Profissionais encontrados!'}</h3>
                <p style={{margin:'0 0 10px',fontSize:12,lineHeight:1.45,color:'#84909d'}}>Veja abaixo quem liberou os dados da sua solicitação e pode entrar em contato.</p>
                <div style={{display:'grid',gap:0}}>
                  {request.unlockedProfessionals.map((professional,index) => {
                    const phoneDigits = String(professional.professional_phone || '').replace(/\D/g,'')
                    const whatsappDigits = phoneDigits.startsWith('55') ? phoneDigits : '55' + phoneDigits
                    return <article key={professional.professional_id} style={{padding:index===0?'2px 0 0':'12px 0 0',marginTop:index===0?0:12,borderTop:index===0?'0':'1px solid #edf0f2'}}>
                      <strong style={{display:'block',fontSize:14,lineHeight:1.45,fontWeight:700,color:'#334155'}}>{formatPortalDisplayName(professional.professional_name) || 'Profissional'} — {professional.profession || request.category_name}</strong>
                      <span style={{display:'block',marginTop:2,fontSize:12,color:'#7b8794'}}>Acesso liberado em {professional.unlocked_at ? new Date(professional.unlocked_at).toLocaleDateString('pt-BR') : 'data não disponível'}</span>
                      <div style={{display:'grid',gap:5,marginTop:8,fontSize:14,lineHeight:1.5,color:'#475569'}}>
                        <span>☎ {professional.professional_phone ? <a href={'tel:+' + (phoneDigits.startsWith('55') ? phoneDigits : '55' + phoneDigits)} style={{color:'inherit',fontSize:'inherit',fontWeight:400,textDecoration:'none'}}>{professional.professional_phone}</a> : 'Não informado'}</span>
                        <span>✉ {professional.professional_email ? <a href={'mailto:' + professional.professional_email} style={{color:'inherit',fontSize:'inherit',fontWeight:400,textDecoration:'none'}}>{professional.professional_email}</a> : 'Não informado'}</span>
                      </div>
                      {phoneDigits && <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:10}}>
                        <a href={'https://wa.me/' + whatsappDigits} target="_blank" rel="noreferrer" style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:42,border:0,borderRadius:9,background:'#15803d',color:'#fff',textDecoration:'none',fontWeight:700,fontSize:13}}>WhatsApp</a>
                        <a href={'tel:+' + (phoneDigits.startsWith('55') ? phoneDigits : '55' + phoneDigits)} style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:42,border:'1px solid #d97706',borderRadius:9,background:'#fff',color:'#a64b0b',textDecoration:'none',fontWeight:700,fontSize:13}}>Ligar</a>
                      </div>}
                      <ServiceReportForm requestId={request.id} reporterRole="client" reportedUserId={professional.professional_id} reportedName={professional.professional_name || "Profissional"} />
                    </article>
                  })}
                </div>
              </section>}
              {['pending_review','needs_changes','open','client_inactive'].includes(request.status) && editingRequestId !== request.id && <div style={{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:10,marginTop:18,paddingTop:14,borderTop:'1px solid #e2e8f0'}}>
                <span style={{fontSize:13,fontWeight:650,color:request.status==='client_inactive'?'#64748b':'#b91c1c'}}>{request.status==='client_inactive'?'Ativar solicitação':'Desativar solicitação'}</span>
                <button type="button" role="switch" aria-checked={request.status!=='client_inactive'} aria-label={request.status==='client_inactive'?'Ativar solicitação':'Desativar solicitação'} title={request.status==='client_inactive'?'Ativar solicitação':'Desativar solicitação'} onClick={() => toggleRequestActive(request)} disabled={requestActionBusy} style={{position:'relative',width:52,height:30,padding:0,border:0,borderRadius:99,background:request.status==='client_inactive'?'#9ca3af':'#16a34a',cursor:requestActionBusy?'wait':'pointer',transition:'background .2s',opacity:requestActionBusy?.65:1,flexShrink:0}}>
                  <span style={{position:'absolute',top:3,left:request.status==='client_inactive'?3:25,width:24,height:24,borderRadius:'50%',background:'#fff',boxShadow:'0 1px 3px rgba(0,0,0,.25)',transition:'left .2s'}}/>
                </button>
              </div>}
              {requestActionError && <p role="alert" style={{margin:'8px 0 0',fontSize:13,color:'#b91c1c',textAlign:'right'}}>{requestActionError}</p>}
            </div></details>
          ))}</div></details>}
        </div>
      )}
      </>}
    </section>
  )
}


function ClientPortalDemo() {
 const [page,setPage]=useState('inicio')
 const [role,setRole]=useState('cliente')
 const [chosen,setChosen]=useState(1)
 const [visitDate,setVisitDate]=useState('2026-12-15')
 const [visitTime,setVisitTime]=useState('14:00')
 const [notice,setNotice]=useState('')
 const [finalPrice,setFinalPrice]=useState('220')
 const [paidAmount,setPaidAmount]=useState('100')
 const [reviewText,setReviewText]=useState('')
 const [reviewStars,setReviewStars]=useState('5')
 const [clientFeedbackStars,setClientFeedbackStars]=useState('5')
 const [clientFeedbackText,setClientFeedbackText]=useState('')
 const skipPortalHistoryRef=useRef(false)
 const lastPortalPageRef=useRef(null)
 useEffect(()=>{
  lastPortalPageRef.current=page
  const initial={...(window.history.state||{}),__scPortalPage:page}
  window.history.replaceState(initial,'',window.location.href)
  const handlePortalPop=event=>{
   if(typeof event.state?.__scPortalPage==='string'){
    const nextPage=event.state.__scPortalPage
    if(lastPortalPageRef.current!==nextPage)skipPortalHistoryRef.current=true
    lastPortalPageRef.current=nextPage
    setPage(nextPage)
    setNotice('')
    window.scrollTo(0,0)
   }
  }
  window.addEventListener('popstate',handlePortalPop)
  return ()=>window.removeEventListener('popstate',handlePortalPop)
 },[])
 useEffect(()=>{
  if(skipPortalHistoryRef.current){skipPortalHistoryRef.current=false;return}
  if(lastPortalPageRef.current===page)return
  lastPortalPageRef.current=page
  const state={...(window.history.state||{}),__scPortalPage:page}
  window.history.pushState(state,'',window.location.href)
 },[page])
 const [items,setItems]=useState([
  {id:1,name:'João Ferreira',rating:'4,9',reviews:42,price:180,kind:'Valor fechado',status:'Proposta recebida',reviewsList:[{author:'Mariana S.',stars:5,text:'Atencioso, pontual e deixou tudo funcionando.'},{author:'Roberto A.',stars:5,text:'Explicou o serviço e realizou tudo com cuidado.'}],date:'',time:'',client:false,pro:false,detail:'Instalação do chuveiro, revisão das conexões e teste de funcionamento.',phone:'(11) 90000-0001',clientRating:3.7,clientServices:17},
  {id:2,name:'Carlos Mendes',rating:'4,7',reviews:28,price:null,kind:'A avaliar após visita',status:'Proposta recebida',date:'',time:'',client:false,pro:false,detail:'Preciso verificar a instalação e a capacidade do circuito antes de fechar o preço.',phone:'(11) 90000-0002',clientRating:3.7,clientServices:17}
 ])
 const item=items.find(x=>x.id===chosen)||items[0]
 const price=v=>v==null?'A avaliar':v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
 const dateText=v=>v?new Date(v+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'}):'A combinar'
 const confirmed=item.client&&item.pro
 const change=(id,patch)=>setItems(old=>old.map(x=>x.id===id?{...x,...patch}:x))
 const go=(next)=>{setPage(next);setNotice('');window.scrollTo(0,0)}
 const propose=()=>{if(!visitDate||!visitTime)return setNotice('Escolha data e horário.');change(item.id,{date:visitDate,time:visitTime,client:role==='cliente',pro:role==='prestador',status:'Agendamento pendente'});setNotice('Sugestão enviada. O outro participante precisa confirmar.')}
 const confirm=()=>{change(item.id,{[role==='cliente'?'client':'pro']:true,status:'Visita confirmada'});setNotice('Confirmação registrada no protótipo.')}
 const accept=()=>{change(item.id,{status:'Aguardando confirmação da contratação',hired:true,hiringConfirmedByProfessional:false});setNotice('Você informou que fechou com este profissional. Ele precisa confirmar a contratação.');}
 const confirmHiring=()=>{change(item.id,{hiringConfirmedByProfessional:true,status:'Contratação confirmada'});setNotice('O profissional confirmou a contratação.');}
 const confirmCompletion=()=>{change(item.id,{professionalCompleted:true,status:'Aguardando confirmação do cliente'});setNotice('O profissional informou que concluiu o serviço. Falta a confirmação do cliente.');}
 const confirmClientCompletion=()=>{change(item.id,{clientCompleted:true,status:'Serviço concluído por ambas as partes'});setNotice('Conclusão confirmada pelos dois lados. As avaliações foram liberadas.');}
 const submitReview=()=>{if(!item.professionalCompleted||!item.clientCompleted)return setNotice('As duas partes precisam confirmar a conclusão antes da avaliação.');if(!paidAmount||Number(paidAmount)<=0)return setNotice('Informe o valor pago.');change(item.id,{clientReviewed:true,paidAmount:Number(paidAmount),review:{stars:Number(reviewStars),text:reviewText}});setNotice('Avaliação pública do profissional registrada. O valor pago ficará privado.');go('servicos');}
 const submitClientFeedback=()=>{if(!item.professionalCompleted||!item.clientCompleted)return setNotice('A avaliação só é liberada após as duas confirmações.');change(item.id,{professionalReviewedClient:true,clientPrivateReview:{stars:Number(clientFeedbackStars),text:clientFeedbackText}});setNotice('Feedback privado do cliente enviado somente à moderação.');go('servicos');}
 const sendPrice=()=>{const v=Number(finalPrice);if(!v||v<0)return setNotice('Informe um valor válido.');change(item.id,{price:v,kind:'Valor fechado após visita',status:'Novo orçamento enviado'});setNotice('Novo orçamento enviado para aceite do cliente.')}
 const crumbs={inicio:'Visão geral',pedidos:'Minhas solicitações',pedido:'Detalhes da solicitação',propostas:'Profissionais interessados',detalhe:'Contato do profissional',agenda:'Agendamento da visita',mensagens:'Conversas',contratos:'Serviços realizados',servicos:'Serviços realizados',avaliacoes:'Avaliações',avaliar:'Avaliar profissional','avaliar-cliente':'Avaliar cliente',moderacao:'Feedback interno'}
 return <section className="client-demo">
  <div className="client-demo-banner"><b>AMBIENTE DE TESTES</b><span>Dados fictícios. Nenhuma ação será gravada no sistema real.</span></div>
  <div className="client-demo-head"><div><h1>Novas solicitações</h1><p>Realize uma nova solicitação e encontre profissionais para o serviço que precisa.</p></div><button className="client-demo-primary" onClick={()=>{go('pedidos');setNotice('Aqui entrará o formulário de nova solicitação.')}}>＋ Solicitar novo serviço</button></div>
  <div className="client-demo-content">
   {page!=='inicio'&&<div className="client-demo-breadcrumb"><button onClick={()=>go('inicio')}>Início</button><span>›</span><b>{crumbs[page]}</b>{['pedido','detalhe','agenda','mensagens'].includes(page)&&<button className="client-demo-backlink" onClick={()=>go(page==='pedido'?'pedidos':page==='detalhe'?'propostas':'detalhe')}>Voltar</button>}</div>}
   {notice&&<div className="client-demo-notice">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
   {page==='inicio'&&<><h2 className="client-demo-title">Acompanhe suas solicitações</h2><p className="client-demo-muted">Consulte seus pedidos, os profissionais interessados e os serviços concluídos.</p><div className="client-demo-stats"><button onClick={()=>go('pedidos')}><span>Minhas solicitações</span><b>1</b><small>Ver pedidos realizados →</small></button><button onClick={()=>go('propostas')}><span>Profissionais interessados</span><b>{items.length}</b><small>Ver quem quer atender →</small></button><button onClick={()=>go('servicos')}><span>Serviços realizados</span><b>{items.filter(x=>x.clientCompleted&&x.professionalCompleted).length}</b><small>Acompanhar conclusões e avaliações →</small></button></div></>}
   {page==='pedidos'&&<><h2 className="client-demo-title">Minhas solicitações</h2><p className="client-demo-muted">Entre em um pedido para ver os profissionais interessados.</p><button className="client-demo-request client-demo-request-click" onClick={()=>go('pedido')}><div><small>RECEBENDO PROPOSTAS</small><h3>Instalação de chuveiro elétrico</h3><p>Solicitação SC-00125 · Eletricista · 10/12/2026</p></div><b>2 profissionais　→</b></button></>}
   {page==='pedido'&&<><div className="client-demo-request-heading"><small>SOLICITAÇÃO SC-00125</small><h2>Instalação de chuveiro elétrico</h2><p>Publicado em 10/12/2026 · Status: recebendo propostas</p></div><div className="client-demo-inline-actions"><button onClick={()=>go('propostas')}>Ver profissionais interessados ({items.length}) →</button><button onClick={()=>go('mensagens')}>Conversas</button></div><h3 className="client-demo-subtitle">Profissionais que demonstraram interesse</h3><div className="client-demo-cards">{items.map(x=><button className="client-demo-card client-demo-card-click" key={x.id} onClick={()=>{setChosen(x.id);go('detalhe')}}><div className="client-demo-person"><div className="client-demo-avatar">{x.name.split(' ').map(v=>v[0]).slice(0,2).join('')}</div><div><h3>{x.name}</h3><p>Eletricista · <span className="client-demo-rating-link" role="button" tabIndex={0} onClick={e=>{e.stopPropagation();setChosen(x.id);go('avaliacoes')}} onKeyDown={e=>{if(e.key==='Enter'){e.stopPropagation();setChosen(x.id);go('avaliacoes')}}}>★ {x.rating} ({x.reviews} avaliações)</span></p></div></div><b className="client-demo-price">{price(x.price)}</b><small>{x.kind}</small><span>Ver profissional e proposta　→</span></button>)}</div></>}
   {page==='propostas'&&<><h2 className="client-demo-title">Profissionais interessados</h2><p className="client-demo-muted">Estes profissionais escolheram sua solicitação e liberaram o acesso para entrar em contato com você.</p><div className="client-demo-notice">Sinta-se à vontade para entrar em contato com eles ou aguarde que eles entrem em contato com você.</div><div className="client-demo-parent-link"><button onClick={()=>go('pedido')}>← Ver solicitação SC-00125</button></div><div className="client-demo-cards">{items.map(x=><button className="client-demo-card client-demo-card-click" key={x.id} onClick={()=>{setChosen(x.id);go('detalhe')}}><div className="client-demo-person"><div className="client-demo-avatar">{x.name.split(' ').map(v=>v[0]).slice(0,2).join('')}</div><div><h3>{x.name}</h3><p>Eletricista · ★ {x.rating} ({x.reviews} avaliações)</p></div></div><small>Demonstrou interesse nesta solicitação</small><span>Ver telefone e perfil do profissional　→</span></button>)}</div></>}
   {page==='detalhe'&&<><div className="client-demo-parent-link"><button onClick={()=>go('pedido')}>← Voltar ao pedido</button></div><article className="client-demo-panel"><div className="client-demo-person"><div className="client-demo-avatar large">{item.name.split(' ').map(v=>v[0]).slice(0,2).join('')}</div><div><small>PROFISSIONAL INTERESSADO</small><h2>{item.name}</h2><p>Eletricista · <button className="client-demo-rating-link" onClick={()=>go('avaliacoes')}>★ {item.rating} · {item.reviews} avaliações</button></p></div></div><div className="client-demo-detail-divider"></div><div className="client-demo-client-score"><b>Prévia do perfil do cliente para o profissional</b><strong>★ {item.clientRating.toFixed(1).replace('.',',')} <span>({item.clientServices} serviços concluídos)</span></strong><small>Essa informação será exibida ao profissional antes de aceitar a solicitação. O comentário privado não será mostrado.</small></div><div className="client-demo-detail-divider"></div><small>TELEFONE PARA CONTATO</small><h2 className="client-demo-price">{item.phone}</h2><div className="client-demo-contact-actions"><a href={`tel:${item.phone.replace(/\D/g,'')}`}>Ligar</a><a href={`https://wa.me/55${item.phone.replace(/\D/g,'').replace(/^0/,'')}`} target="_blank" rel="noreferrer">Conversar pelo WhatsApp</a></div><p>Este profissional liberou o acesso à sua solicitação e demonstrou interesse em atender você.</p><p className="client-demo-muted">Sinta-se à vontade para entrar em contato ou aguarde que o profissional entre em contato com você.</p><div className="client-demo-detail-divider"></div>{item.hired?<div className="client-demo-notice">Você selecionou este profissional para realizar o serviço.</div>:<button className="client-demo-primary" onClick={accept}>Fechei com este profissional</button>}<button className="client-demo-secondary" onClick={()=>go('avaliacoes')}>Ver todas as avaliações</button></article></>}
   {page==='avaliacoes'&&<><div className="client-demo-parent-link"><button onClick={()=>go('detalhe')}>← Voltar ao profissional</button></div><h2 className="client-demo-title">Avaliações de {item.name}</h2><p className="client-demo-muted">Veja os comentários de clientes que contrataram este profissional.</p>{(item.reviewsList||[]).map((r,i)=><article className="client-demo-panel client-demo-review" key={i}><b>{r.author}</b><div className="client-demo-review-stars">{'★'.repeat(r.stars)}{'☆'.repeat(5-r.stars)}</div><p>{r.text}</p></article>)}</>}
   {page==='agenda'&&<><h2 className="client-demo-title">Agendamento da visita</h2><p className="client-demo-muted">A visita só fica confirmada quando cliente e profissional concordam com a mesma data e horário.</p><div className="client-demo-split"><article className="client-demo-panel"><h3>Sugerir data e horário</h3><label>Profissional<select value={chosen} onChange={e=>setChosen(Number(e.target.value))}>{items.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label><label>Simular como<select value={role} onChange={e=>setRole(e.target.value)}><option value="cliente">Cliente</option><option value="prestador">Prestador</option></select></label><label>Data<input type="date" value={visitDate} onChange={e=>setVisitDate(e.target.value)}/></label><label>Horário<input type="time" value={visitTime} onChange={e=>setVisitTime(e.target.value)}/></label><button className="client-demo-primary" onClick={propose}>Enviar sugestão</button></article><article className="client-demo-panel"><h3>Confirmação dos dois lados</h3><small>VISITA SUGERIDA</small><h2>{dateText(item.date)}</h2><b>{item.time||'Sem horário definido'}</b><div className="client-demo-confirm"><span>Cliente</span><b>{item.client?'✓ Confirmou':'Aguardando'}</b></div><div className="client-demo-confirm"><span>Prestador</span><b>{item.pro?'✓ Confirmou':'Aguardando'}</b></div><strong className={confirmed?'demo-ok':'demo-pending'}>{confirmed?'VISITA CONFIRMADA':'AGUARDANDO CONFIRMAÇÃO'}</strong>{item.date&&!confirmed&&<button className="client-demo-primary" onClick={confirm}>Confirmar como {role}</button>}</article></div></>}
   {page==='mensagens'&&<><h2 className="client-demo-title">Conversa com {item.name}</h2><p className="client-demo-muted">Chat vinculado à solicitação SC-00125.</p><article className="client-demo-chat"><b>{item.name}</b><p>Olá! Posso verificar a instalação antes de iniciar. Qual horário fica melhor para você?</p><small>Mensagem demonstrativa</small></article><div className="client-demo-chat-compose"><input placeholder="Digite uma mensagem de teste" onKeyDown={e=>{if(e.key==='Enter'&&e.currentTarget.value.trim()){setNotice('Mensagem simulada, ainda não enviada ao banco.');e.currentTarget.value=''}}}/><button onClick={()=>setNotice('Chat em modo de demonstração.')}>Enviar</button></div></>}
   {(page==='contratos'||page==='servicos')&&<><h2 className="client-demo-title">Serviços realizados</h2><p className="client-demo-muted">A conclusão só é validada quando profissional e cliente confirmam. Depois disso, as avaliações são liberadas.</p>{items.filter(x=>x.hired).length===0?<div className="client-demo-empty">Nenhum serviço selecionado até agora.</div>:items.filter(x=>x.hired).map(x=><article className="client-demo-panel" key={x.id}><h3>{x.name}</h3><p>Instalação de chuveiro elétrico · SC-00125</p><p><b>Status:</b> {x.clientCompleted&&x.professionalCompleted?'Concluído e confirmado':x.professionalCompleted?'Aguardando confirmação do cliente':x.hiringConfirmedByProfessional?'Contratação confirmada · aguardando execução':'Aguardando confirmação da contratação pelo profissional'}</p>{!x.hiringConfirmedByProfessional&&<button className="client-demo-primary" onClick={()=>{setChosen(x.id);confirmHiring()}}>Simular confirmação da contratação pelo profissional</button>}{x.hiringConfirmedByProfessional&&!x.professionalCompleted&&<button className="client-demo-primary" onClick={()=>{setChosen(x.id);confirmCompletion()}}>Simular profissional: confirmar serviço realizado</button>}{x.professionalCompleted&&!x.clientCompleted&&<button className="client-demo-primary" onClick={()=>{setChosen(x.id);confirmClientCompletion()}}>Confirmar que o serviço foi realizado</button>}{x.clientCompleted&&x.professionalCompleted&&!x.clientReviewed&&<button className="client-demo-primary" onClick={()=>{setChosen(x.id);go('avaliar')}}>Avaliar profissional</button>}{x.clientReviewed&&<p className="client-demo-success">Sua avaliação do profissional foi enviada.</p>}{x.clientCompleted&&x.professionalCompleted&&!x.professionalReviewedClient&&<button className="client-demo-secondary" onClick={()=>{setChosen(x.id);go('avaliar-cliente')}}>Simular avaliação privada do cliente pelo profissional</button>}{x.professionalReviewedClient&&<p>Feedback privado enviado à moderação.</p>}</article>)}<button className="client-demo-secondary" onClick={()=>go('moderacao')}>Ver feedback interno (somente moderação)</button></>}
   {page==='avaliar-cliente'&&<><div className="client-demo-parent-link"><button onClick={()=>go('servicos')}>← Voltar aos serviços realizados</button></div><h2 className="client-demo-title">Avaliar cliente</h2><p className="client-demo-muted">Esta avaliação não aparece publicamente. Somente a moderação da plataforma poderá consultar as estrelas e o comentário.</p><article className="client-demo-panel"><label>Nota do cliente<select value={clientFeedbackStars} onChange={e=>setClientFeedbackStars(e.target.value)}><option value="5">5 estrelas</option><option value="4">4 estrelas</option><option value="3">3 estrelas</option><option value="2">2 estrelas</option><option value="1">1 estrela</option></select></label><label>Feedback interno (opcional)<textarea value={clientFeedbackText} onChange={e=>setClientFeedbackText(e.target.value)} placeholder="Pontualidade, comunicação, respeito aos combinados..." /></label><button className="client-demo-primary" onClick={submitClientFeedback}>Enviar feedback privado</button></article></>}
   {page==='moderacao'&&<><h2 className="client-demo-title">Feedback interno dos clientes</h2><p className="client-demo-muted">Área demonstrativa restrita à moderação. Esses comentários não são exibidos ao cliente nem aos profissionais.</p>{items.filter(x=>x.clientPrivateReview).length===0?<div className="client-demo-empty">Nenhum feedback recebido neste teste.</div>:items.filter(x=>x.clientPrivateReview).map(x=><article className="client-demo-panel" key={x.id}><h3>Cliente da solicitação SC-00125</h3><strong>★ {x.clientPrivateReview.stars}/5</strong><p>{x.clientPrivateReview.text||'Sem comentário adicional.'}</p><small>Profissional: {x.name}</small></article>)}</>}
   {page==='avaliar'&&<><div className="client-demo-parent-link"><button onClick={()=>go('servicos')}>← Voltar aos serviços realizados</button></div><h2 className="client-demo-title">Avalie o serviço de {item.name}</h2><p className="client-demo-muted">Sua avaliação ficará visível no perfil. O valor pago será confidencial e usado apenas para aprimorar nossas estimativas.</p><article className="client-demo-panel"><label>Nota<select value={reviewStars} onChange={e=>setReviewStars(e.target.value)}><option value="5">5 estrelas</option><option value="4">4 estrelas</option><option value="3">3 estrelas</option><option value="2">2 estrelas</option><option value="1">1 estrela</option></select></label><label>Quanto você pagou pelo serviço?<input type="number" min="0" step="0.01" value={paidAmount} onChange={e=>setPaidAmount(e.target.value)} /></label><label>Conte como foi sua experiência<textarea value={reviewText} onChange={e=>setReviewText(e.target.value)} placeholder="Escreva sua avaliação (opcional)" /></label><button className="client-demo-primary" onClick={submitReview}>Enviar avaliação</button></article></>}
  </div>

  <p className="client-demo-disclaimer">Protótipo navegável com dados fictícios. A integração real com login, banco, notificações e permissões será feita após validar o fluxo.</p>
 </section>
}

function ProfessionalOpportunitiesPortal({ onEditDetails, onSignOut, onSwitchToClient }) {
  const [items, setItems] = useState([])
  const [clientProfileStatus, setClientProfileStatus] = useState('checking')
  useEffect(() => {
    let active = true
    async function checkClientProfile() {
      try {
        const { data, error } = await supabase.rpc('client_get_own_details')
        if (error) throw error
        const details = Array.isArray(data) ? data[0] : data
        const hasClientDetails = Boolean(details?.full_name && details?.phone && details?.postal_code && details?.street && details?.address_number)
        if (active) setClientProfileStatus(hasClientDetails ? 'complete' : 'missing')
      } catch (error) {
        console.warn('Não foi possível verificar o cadastro de cliente vinculado:', error)
        if (active) setClientProfileStatus('unknown')
      }
    }
    checkClientProfile()
    return () => { active = false }
  }, [])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [professionalName, setProfessionalName] = useState('Profissional')
  const [serviceRadiusKm, setServiceRadiusKm] = useState(10)
  const [savingRadius, setSavingRadius] = useState(false)
  const [geoNotice, setGeoNotice] = useState('')
  const [activeTab, setActiveTab] = useState('available')
  const [unlockedCategory, setUnlockedCategory] = useState('Todas as categorias')
  const [availableCategory, setAvailableCategory] = useState('Todas as categorias')
  const [availableDistance, setAvailableDistance] = useState('any')
  const [availableSort, setAvailableSort] = useState('recent')
  const [unlockedDistance, setUnlockedDistance] = useState('any')
  const [unlockedSort, setUnlockedSort] = useState('recent')
  const [expandedDescriptions, setExpandedDescriptions] = useState({})
  const [expandedUnlockedCards, setExpandedUnlockedCards] = useState({})
  const [menuOpen, setMenuOpen] = useState(false)
  const [followups, setFollowups] = useState({})
  const [trackingBusyId, setTrackingBusyId] = useState(null)
  const [whatsappChoiceItem, setWhatsappChoiceItem] = useState(null)
  const availableItems = items.filter(item => !item.is_unlocked)
  const unlockedItems = items.filter(item => item.is_unlocked)
  const visibleUnlockedItems = unlockedItems.filter(item => !followups[item.request_id]?.is_hidden)

  async function loadOpportunities() {
    setLoading(true)
    setError('')
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      const currentUser = authData?.user
      if (!currentUser?.id) throw new Error('Sua sessão expirou. Entre novamente para consultar oportunidades.')
      const { data: profile, error: profileError } = await supabase.from('profiles').select('full_name').eq('id', currentUser.id).maybeSingle()
      if (profileError) throw profileError
      setProfessionalName(formatPortalDisplayName(profile?.full_name || currentUser.user_metadata?.full_name || currentUser.user_metadata?.name || 'Profissional'))

      let { data: privateProfile, error: privateError } = await supabase.from('professional_private_profiles')
        .select('service_radius_km').eq('user_id', currentUser.id).maybeSingle()
      if (privateError) throw privateError

      // Recupera automaticamente o perfil privado se o cadastro inicial deixou
      // os dados apenas no metadata do Auth. A tabela é protegida por RLS e
      // permite que cada profissional grave somente o próprio user_id.
      if (!privateProfile) {
        const metadata = currentUser.user_metadata || {}
        const cpf = String(metadata.cpf || '').replace(/\\D/g, '')
        const birthDate = String(metadata.birth_date || '')
        const postalCode = String(metadata.postal_code || '').replace(/\\D/g, '')
        const street = String(metadata.street || '').trim()
        const streetNumber = String(metadata.address_number || '').trim()
        if (cpf.length !== 11 || !birthDate || !/^\\d{4}-\\d{2}-\\d{2}$/.test(birthDate) ||
            !street || !streetNumber || postalCode.length !== 8) {
          throw new Error('Seu cadastro profissional ainda não foi concluído. É necessário informar CPF, data de nascimento, endereço e selecionar as profissões e serviços atendidos no formulário de cadastro profissional.')
        }
        const privatePayload = {
          user_id: currentUser.id,
          cpf,
          birth_date: birthDate,
          street,
          street_number: streetNumber,
          address_complement: metadata.address_complement || null,
          postal_code: postalCode,
          city: metadata.city || 'São Paulo',
          state: String(metadata.state || 'SP').toUpperCase(),
          service_radius_km: Math.min(25, Math.max(1, Number(metadata.service_radius_km || 10))),
        }
        const { error: insertPrivateError } = await supabase.from('professional_private_profiles').insert(privatePayload)
        if (insertPrivateError) throw insertPrivateError
        privateProfile = { service_radius_km: privatePayload.service_radius_km }
        try { await cacheCepCoordinates(postalCode) } catch (geoError) {
          console.warn('Não foi possível atualizar a geolocalização do CEP durante a recuperação do perfil profissional.', geoError)
        }
      }
      if (privateProfile?.service_radius_km) setServiceRadiusKm(Math.min(25, Math.max(1, Number(privateProfile.service_radius_km))))

      // A lista de oportunidades é carregada primeiro. A geolocalização roda em segundo plano
      // para não bloquear a tela nem manter o usuário esperando por consultas externas.
      setGeoNotice('Oportunidades carregadas. Atualizando localizações em segundo plano…')
      const { data, error: rpcError } = await supabase.rpc('professional_list_available_requests_v3')
      if (rpcError) throw rpcError
      const opportunities = await Promise.all((data || []).map(async item => {
        const { data: photoPaths, error: photoPathsError } = await supabase.rpc('professional_list_visible_request_photo_paths', { p_request_id: item.request_id })
        if (photoPathsError) throw photoPathsError
        const originalPhotoPaths = Array.isArray(item.photo_paths) ? item.photo_paths : []
        const addedPhotoPaths = (photoPaths || []).filter(path => !originalPhotoPaths.includes(path))
        const photoUpdate = { photo_paths: photoPaths || [], has_new_photos: addedPhotoPaths.length > 0, new_photo_count: addedPhotoPaths.length }
        if (!item.is_unlocked) return { ...item, ...photoUpdate, client_first_name: null }
        const { data: firstName, error: nameError } = await supabase.rpc('professional_get_client_first_name', { p_request_id: item.request_id })
        if (nameError) throw nameError
        return { ...item, ...photoUpdate, client_first_name: firstName || 'Cliente' }
      }))
      const opportunitiesWithPhotos = await attachSignedPhotoItems(opportunities)
      const { data: followupRows, error: followupError } = await supabase.from('professional_request_followups')
        .select('request_id,status,is_hidden').eq('professional_id', currentUser.id)
      if (followupError) throw followupError
      setFollowups(Object.fromEntries((followupRows || []).map(row => [row.request_id, { status: row.status, is_hidden: row.is_hidden }])))
      setItems(opportunitiesWithPhotos)
      setLoading(false)

      // Backfill não bloqueante: processa um lote e atualiza a lista quando terminar.
      void (async () => {
        try {
          const { data: geoData, error: geoError } = await supabase.functions.invoke('resolve-postal-code', {
            body: { mode: 'backfill', offset: 0 },
          })
          if (geoError) throw geoError
          if (!geoData?.success) throw new Error(geoData?.error || 'Falha ao atualizar CEPs')
          const failed = Number(geoData.failed || 0)
          const processed = Number(geoData.processed || 0)
          const total = Number(geoData.total_distinct_ceps || 0)
          setGeoNotice(failed
            ? `Geolocalização em segundo plano: ${processed} de ${total} CEP(s) localizados; ${failed} ainda pendentes. A tela já está disponível.`
            : `Geolocalização atualizada: ${processed} CEP(s) verificados.`)
          const { data: refreshed, error: refreshError } = await supabase.rpc('professional_list_available_requests_v3')
          if (refreshError) throw refreshError
          const refreshedItems = await Promise.all((refreshed || []).map(async item => {
            const { data: photoPaths, error: photoPathsError } = await supabase.rpc('professional_list_visible_request_photo_paths', { p_request_id: item.request_id })
            if (photoPathsError) throw photoPathsError
            const originalPhotoPaths = Array.isArray(item.photo_paths) ? item.photo_paths : []
            const addedPhotoPaths = (photoPaths || []).filter(path => !originalPhotoPaths.includes(path))
            const photoUpdate = { photo_paths: photoPaths || [], has_new_photos: addedPhotoPaths.length > 0, new_photo_count: addedPhotoPaths.length }
            if (!item.is_unlocked) return { ...item, ...photoUpdate, client_first_name: null }
            const { data: firstName, error: nameError } = await supabase.rpc('professional_get_client_first_name', { p_request_id: item.request_id })
            if (nameError) throw nameError
            return { ...item, ...photoUpdate, client_first_name: firstName || 'Cliente' }
          }))
          const refreshedItemsWithPhotos = await attachSignedPhotoItems(refreshedItems)
          setItems(refreshedItemsWithPhotos)
        } catch (geoError) {
          console.warn('Geolocalização em segundo plano não concluída:', geoError)
          setGeoNotice('A tela está disponível. Algumas localizações continuam pendentes e serão tentadas novamente.')
        }
      })()
    } catch (err) {
      setError(err.message || 'Não foi possível carregar as oportunidades.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadOpportunities() }, [])

  async function refreshWithRadius() {
    setSavingRadius(true)
    setError('')
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      const user = authData?.user
      if (!user?.id) throw new Error('Sua sessão expirou. Entre novamente.')
      const { error: updateError } = await supabase.from('professional_private_profiles')
        .update({ service_radius_km: serviceRadiusKm }).eq('user_id', user.id)
      if (updateError) throw updateError
      await loadOpportunities()
    } catch (err) {
      setError(err.message || 'Não foi possível atualizar o raio de atendimento.')
    } finally {
      setSavingRadius(false)
    }
  }

  async function unlock(item) {
    setBusyId(item.request_id)
    setError('')
    setSuccess('')
    try {
      const { data, error: rpcError } = await supabase.rpc('professional_unlock_request', { p_request_id: item.request_id })
      if (rpcError) throw rpcError
      const result = Array.isArray(data) ? data[0] : data
      setItems(current => current.map(row => row.request_id === item.request_id
        ? { ...row, ...(result || {}), client_first_name: row.client_first_name, is_unlocked: true }
        : row))
      setSuccess(`Pedido #${item.request_id} desbloqueado. Os dados completos do cliente foram liberados para esta oportunidade.`)
    } catch (err) {
      setError(err.message || 'Não foi possível desbloquear esta oportunidade.')
    } finally {
      setBusyId(null)
    }
  }

  async function saveFollowup(item, status) {
    setTrackingBusyId(item.request_id)
    setError('')
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      const professionalId = authData?.user?.id
      if (!professionalId) throw new Error('Sua sessão expirou. Entre novamente.')
      const payload = { request_id: item.request_id, professional_id: professionalId, status, is_hidden: false, updated_at: new Date().toISOString() }
      const { error: saveError } = await supabase.from('professional_request_followups').upsert(payload, { onConflict: 'request_id,professional_id' })
      if (saveError) throw saveError
      setFollowups(current => ({ ...current, [item.request_id]: { status, is_hidden: false } }))
      setSuccess(`Situação do pedido #${item.request_id} atualizada.`)
    } catch (err) {
      setError(err.message || 'Não foi possível salvar a situação do atendimento.')
    } finally {
      setTrackingBusyId(null)
    }
  }

  async function hideUnlockedItem(item) {
    if (!window.confirm('Remover este pedido da sua lista? O desbloqueio e os dados do cliente serão preservados, e o pedido não será apagado para os demais profissionais.')) return
    setTrackingBusyId(item.request_id)
    setError('')
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      const professionalId = authData?.user?.id
      if (!professionalId) throw new Error('Sua sessão expirou. Entre novamente.')
      const status = followups[item.request_id]?.status || 'not_contacted'
      const { error: hideError } = await supabase.from('professional_request_followups').upsert({
        request_id: item.request_id, professional_id: professionalId, status, is_hidden: true, updated_at: new Date().toISOString(),
      }, { onConflict: 'request_id,professional_id' })
      if (hideError) throw hideError
      setFollowups(current => ({ ...current, [item.request_id]: { status, is_hidden: true } }))
      setSuccess(`Pedido #${item.request_id} removido da sua lista. O desbloqueio continua registrado.`)
    } catch (err) {
      setError(err.message || 'Não foi possível remover o pedido da sua lista.')
    } finally {
      setTrackingBusyId(null)
    }
  }

  const formatDate = value => value ? new Date(value).toLocaleDateString('pt-BR') : ''
  const phoneDigits = value => String(value || '').replace(/\D/g, '')
  const buildWhatsAppUrl = (item, business) => {
    const digits = phoneDigits(item.client_phone)
    const phone = digits.startsWith('55') ? digits : '55' + digits
    const message = 'Olá! Estou entrando em contato através da plataforma Serviço Certo. Meu nome é *' + professionalName + '*. Vi sua solicitação referente ao serviço *' + item.category_name + ((item.selected_services || []).length ? ' — ' + item.selected_services.join(', ') : '') + '* e gostaria de conversar.'
    const query = `phone=${phone}&text=${encodeURIComponent(message)}`
    if (/Android/i.test(navigator.userAgent)) return `intent://send?${query}#Intent;scheme=whatsapp;package=${business ? 'com.whatsapp.w4b' : 'com.whatsapp'};end`
    return `whatsapp://send?${query}`
  }

  return (
    <section className="professional-page" style={{ maxWidth: 1040, margin: '0 auto', padding: '24px 20px 100px', minHeight: '65vh' }}>
      <style>{'.professional-page .portal-area-switcher{display:flex;gap:0;border-bottom:1px solid #e2e8f0;margin:-24px -20px 26px;padding:0 20px}.professional-page .portal-area-tab{flex:1;justify-content:center;min-height:56px;border:0;border-bottom:4px solid transparent;border-radius:0;background:transparent;color:#526171;font-size:15px}.professional-page .portal-area-tab.is-current{border-bottom-color:#c65316;color:#a94716;font-weight:750}.professional-page .portal-area-icon,.professional-page .portal-area-tab small{display:none}.professional-page .professional-heading{display:flex;flex-direction:column;gap:8px;margin-bottom:20px}.professional-page .professional-heading h1{margin:0;color:#16324f;font-size:clamp(27px,5vw,36px)}.professional-page .professional-heading p{margin:0;color:#64748b;font-size:14px}.professional-page .professional-opportunity-list{display:grid;gap:14px}.professional-page .professional-opportunity-card{padding:16px!important;border-radius:16px!important;box-shadow:0 6px 18px rgba(15,23,42,.06)!important}.professional-page .professional-unlocked-filters{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important}.professional-page .professional-unlocked-filters select{font-size:12px!important;padding:9px 7px!important;border-radius:10px!important}@media(min-width:700px){.professional-page .portal-area-switcher{margin-top:0}.professional-page .professional-heading{margin-bottom:24px}}'} </style>
      <div className="portal-area-switcher" aria-label="Alternar área">
        <button type="button" className="portal-area-tab" onClick={onSwitchToClient}>
          <span className="portal-area-copy"><strong>Área do cliente</strong></span>
        </button>
        <button type="button" className="portal-area-tab is-current" aria-current="page">
          <span className="portal-area-copy"><strong>Área profissional</strong></span>
        </button>
      </div>
      {clientProfileStatus === 'missing' && <div className="auth-message portal-area-prompt" style={{ margin: '0 0 24px' }}>
        <strong>Além de profissional, você também precisa de algum serviço?</strong>
        <p>Você também pode contratar serviços pelo Serviço Certo.</p>
        <button type="button" className="access-primary" onClick={onSwitchToClient}>Acessar área do cliente</button>
      </div>}
      <div className="professional-heading">
        <h1>Oportunidades</h1>
        <p>Encontre serviços na sua região e acompanhe os contatos liberados.</p>
      </div>
      <div role="tablist" aria-label="Oportunidades profissionais" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7, padding: 4, borderRadius: 12, background: '#f1f5f9', marginBottom: 12 }}>
        <button type="button" role="tab" className="opportunity-tab-blocked" aria-selected={activeTab === 'available'} onClick={() => setActiveTab('available')} style={{ minHeight: 44, borderRadius: 9, fontWeight: 750 }}>Bloqueadas ({items.filter(item => !item.is_unlocked).length})</button>
        <button type="button" role="tab" className="opportunity-tab-unlocked" aria-selected={activeTab === 'unlocked'} onClick={() => setActiveTab('unlocked')} style={{ minHeight: 44, borderRadius: 9, fontWeight: 750 }}>Desbloqueadas ({visibleUnlockedItems.length})</button>
      </div>
      {activeTab === 'available' && <>
      <div style={{ border: '1px solid #e2e8f0', borderRadius: 14, padding: 16, marginBottom: 18, background: '#fff', display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <strong style={{ color: '#16324f' }}>Distância máxima da busca</strong>
          <strong style={{ color: '#176b48', fontSize: 18 }}>{serviceRadiusKm} km</strong>
        </div>
        <input aria-label="Distância máxima para buscar oportunidades a partir do seu endereço" type="range" min="1" max="25" step="1" value={serviceRadiusKm} onChange={event => setServiceRadiusKm(Number(event.target.value))} style={{ width: '100%', minHeight: 28, accentColor: '#25845a', cursor: 'pointer' }}/>
        <small style={{ color: '#64748b' }}>Se não encontrar oportunidades, aumente a distância e toque em “Atualizar oportunidades” para refazer a busca. A distância é medida em linha reta a partir do seu endereço.</small>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="access-primary" onClick={refreshWithRadius} disabled={loading || savingRadius}>{savingRadius || loading ? 'Atualizando...' : 'Atualizar oportunidades'}</button>
          <span style={{ color: '#64748b', fontSize: 14 }}>{availableItems.length} oportunidade(s) compatível(is)</span>
          <span style={{ color: '#64748b', fontSize: 13 }}>Desbloqueios gratuitos durante os testes.</span>
        </div>
      </div>
      {error && <div role="alert" style={{ padding: 14, borderRadius: 12, background: '#fff1f2', color: '#9f1239', marginBottom: 16 }}>{error}{/cadastro profissional ainda não foi concluído/i.test(error) && <button type="button" className="access-primary" style={{display:'block',marginTop:12}} onClick={onEditDetails}>Completar cadastro profissional</button>}</div>}

      {success && <div role="status" style={{ padding: 14, borderRadius: 12, background: '#ecfdf5', color: '#166534', marginBottom: 16 }}>{success}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr) minmax(0,1fr)', gap: 6, marginBottom: 11 }}>
        <select aria-label="Filtrar categoria das oportunidades bloqueadas" value={availableCategory} onChange={e => setAvailableCategory(e.target.value)} style={{ minWidth: 0, width: '100%', padding: '9px 5px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', fontSize: 11 }}><option>Todas as categorias</option>{[...new Set(availableItems.map(item => item.category_name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(category => <option key={category}>{category}</option>)}</select>
        <select aria-label="Filtrar distância das oportunidades bloqueadas" value={availableDistance} onChange={e => setAvailableDistance(e.target.value)} style={{ minWidth: 0, width: '100%', padding: '9px 4px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', fontSize: 11 }}><option value="any">Qualquer distância</option><option value="5">Até 5 km</option><option value="10">Até 10 km</option><option value="15">Até 15 km</option><option value="25">Até 25 km</option></select>
        <select aria-label="Ordenar oportunidades bloqueadas" value={availableSort} onChange={e => setAvailableSort(e.target.value)} style={{ minWidth: 0, width: '100%', padding: '9px 4px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', fontSize: 11 }}><option value="recent">Mais recentes</option><option value="oldest">Mais antigos</option></select>
      </div>
      {loading ? <p>Carregando oportunidades...</p> : (() => {
        const filteredAvailableItems = availableItems
          .filter(item => availableCategory === 'Todas as categorias' || item.category_name === availableCategory)
          .filter(item => availableDistance === 'any' || (item.distance_km != null && Number(item.distance_km) <= Number(availableDistance)))
          .sort((a,b) => availableSort === 'recent' ? new Date(b.created_at || 0) - new Date(a.created_at || 0) : new Date(a.created_at || 0) - new Date(b.created_at || 0))
        return filteredAvailableItems.length === 0 ? <div style={{ padding: 28, border: '1px solid #e2e8f0', borderRadius: 16, textAlign: 'center', background: '#fff' }}><h2 style={{ marginTop: 0, color: '#16324f' }}>Nenhuma oportunidade disponível agora</h2><p style={{ color: '#64748b', marginBottom: 0 }}>Quando um pedido compatível com sua profissão e região for publicado, ele aparecerá aqui.</p></div> : <div className="professional-opportunity-list">
        {filteredAvailableItems.map(item => <article key={item.request_id} className="professional-opportunity-card" style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 16, padding: '16px', boxShadow: '0 6px 18px rgba(15,23,42,.06)', fontFamily: 'inherit', fontSize: 14, lineHeight: 1.5, color: '#475569' }}>
          <div style={{ display: 'grid', gap: 5, marginBottom: 12 }}>
            <span style={{ color: '#64748b', fontSize: 14, fontWeight: 600 }}>Pedido #{item.request_id} · {formatDate(item.created_at)}</span>
            <span style={{ color: item.distance_km == null ? '#64748b' : '#176b48', fontSize: item.distance_km == null ? 13 : 17, lineHeight: 1.3, fontWeight: 700 }}>{item.distance_km == null ? 'Distância indisponível' : `${Number(item.distance_km).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km de você`}</span>
          </div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ margin: 0, color: '#16324f', fontSize: 14, lineHeight: 1.5, fontWeight: 700 }}>{item.category_name}</div>
            {!!(item.selected_services || []).length && <p style={{ margin: 0, color: '#475569', fontSize: 14, lineHeight: 1.5, fontWeight: 400 }}>{formatSelectedServices(item.selected_services)}</p>}
          </div>
          <div style={{ marginBottom: 12 }}>
            <strong style={{ display: 'block', color: '#16324f', marginBottom: 3 }}>Descrição</strong>
            <p style={{ margin: 0, color: '#334155', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{item.description}</p>
          </div>
          {item.has_new_photos && <div style={{display:'inline-flex',alignItems:'center',gap:6,margin:'4px 0 8px',padding:'5px 9px',borderRadius:8,background:'#eff6ff',color:'#1d4ed8',fontSize:12,fontWeight:700}}>＋ Cliente adicionou {item.new_photo_count === 1 ? 'nova foto' : 'novas fotos'}</div>}
          <RequestPhotoGallery photos={item.photoItems} requestId={item.request_id}/>
          {item.photoError && <p style={{ margin: '6px 0 12px', color: '#b45309', fontSize: 12 }}>{item.photoError}</p>}
          <div style={{ marginBottom: 12, color: '#475569', fontSize: 14, lineHeight: 1.5 }}>
            {item.is_unlocked && <strong style={{ display: 'block', color: '#16324f', marginBottom: 3, fontSize: 14, lineHeight: 1.5, fontWeight: 700 }}>{item.client_first_name || 'Cliente'}</strong>}
            {item.is_unlocked && <>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 7, margin: '3px 0 7px' }}>
                <p style={{ margin: 0 }}>{item.client_phone ? <a aria-label="Ligar para o cliente" href={`tel:+${phoneDigits(item.client_phone).startsWith('55') ? phoneDigits(item.client_phone) : '55' + phoneDigits(item.client_phone)}`} style={{ color: '#176b48', fontSize: 14, fontWeight: 600, textDecoration: 'underline' }}>{item.client_phone}</a> : 'Telefone não informado'}</p>
                {item.client_phone && <a aria-label="Conversar com o cliente pelo WhatsApp" href={`https://wa.me/${phoneDigits(item.client_phone).startsWith('55') ? phoneDigits(item.client_phone) : '55' + phoneDigits(item.client_phone)}?text=${encodeURIComponent('Olá! Estou entrando em contato através da plataforma Serviço Certo. Meu nome é *' + professionalName + '*. Vi sua solicitação referente ao serviço *' + item.category_name + ((item.selected_services || []).length ? ' — ' + item.selected_services.join(', ') : '') + '* e gostaria de conversar.')}`} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', visibility: 'visible', opacity: 1, alignItems: 'center', justifyContent: 'center', gap: 3, margin: 0, padding: '2px 6px', border: '1px solid #cfe9d8', borderRadius: 5, background: '#e8f7ee', color: '#176b48', fontSize: 11, fontWeight: 600, lineHeight: 1.2, minHeight: 0, width: 'auto', textDecoration: 'none' }}>WhatsApp ↗</a>}
              </div>
              <p style={{ margin: '3px 0' }}>{item.client_email || 'Não informado'}</p>
              <p style={{ margin: '3px 0' }}>{[item.client_street, item.client_address_number, item.client_address_complement, item.client_neighborhood, item.client_city, item.client_state].filter(Boolean).join(', ') || 'Região informada'}</p>
            </>}

          </div>
          {!item.is_unlocked && <button type="button" className="access-primary" style={{ marginTop: 4 }} disabled={busyId !== null} onClick={() => unlock(item)}>{busyId === item.request_id ? 'Desbloqueando...' : 'Desbloquear oportunidade — grátis no teste'}</button>}
        </article>)}
      </div>
      })()}

      </>}
      {activeTab === 'unlocked' && <>
        <div style={{ margin: '2px 0 10px' }}><h2 style={{ margin: '0 0 2px', color: '#16324f', fontSize: 19 }}>Meus pedidos desbloqueados</h2><p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>Contatos de clientes que você já desbloqueou</p></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr) minmax(0,1fr)', gap: 6, marginBottom: 11 }}>
          <select aria-label="Filtrar categoria" value={unlockedCategory} onChange={e => setUnlockedCategory(e.target.value)} style={{ minWidth: 0, width: '100%', padding: '9px 5px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', fontSize: 11 }}><option>Todas as categorias</option>{[...new Set(visibleUnlockedItems.map(item => item.category_name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(category => <option key={category}>{category}</option>)}</select>
          <select aria-label="Filtrar distância" value={unlockedDistance} onChange={e => setUnlockedDistance(e.target.value)} style={{ minWidth: 0, width: '100%', padding: '9px 4px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', fontSize: 11 }}><option value="any">Qualquer distância</option><option value="5">Até 5 km</option><option value="10">Até 10 km</option><option value="15">Até 15 km</option><option value="25">Até 25 km</option></select>
          <select aria-label="Ordenar pedidos" value={unlockedSort} onChange={e => setUnlockedSort(e.target.value)} style={{ minWidth: 0, width: '100%', padding: '9px 4px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', fontSize: 11 }}><option value="recent">Mais recentes</option><option value="oldest">Mais antigos</option></select>
        </div>
        {loading ? <p style={{ textAlign: 'center', color: '#64748b', padding: 20 }}>Carregando seus contatos...</p> : (() => {
          const unlocked = visibleUnlockedItems
            .filter(item => unlockedCategory === 'Todas as categorias' || item.category_name === unlockedCategory)
            .filter(item => unlockedDistance === 'any' || (item.distance_km != null && Number(item.distance_km) <= Number(unlockedDistance)))
            .sort((a,b) => unlockedSort === 'recent' ? new Date(b.created_at || 0) - new Date(a.created_at || 0) : new Date(a.created_at || 0) - new Date(b.created_at || 0))
          return unlocked.length === 0 ? <div style={{ padding: 24, border: '1px solid #e2e8f0', borderRadius: 14, textAlign: 'center', background: '#fff' }}><h3 style={{ margin: '0 0 6px', color: '#16324f' }}>Nenhum pedido encontrado</h3><p style={{ margin: 0, color: '#64748b' }}>Os pedidos que você desbloquear aparecerão aqui.</p></div> : <div style={{ display: 'grid', gap: 12 }}>
            {unlocked.map(item => {
              const digits = phoneDigits(item.client_phone)
              const phone = digits ? (digits.startsWith('55') ? digits : '55' + digits) : ''
              const address = [item.client_street, item.client_address_number, item.client_address_complement, item.client_neighborhood, item.client_city, item.client_state].filter(Boolean).join(', ')
              const long = String(item.description || '').length > 115
              const expanded = !!expandedDescriptions[item.request_id]
              const cardExpanded = !!expandedUnlockedCards[item.request_id]
              return <details key={item.request_id} onToggle={event => { const isOpen = event.currentTarget.open; setExpandedUnlockedCards(current => ({ ...current, [item.request_id]: isOpen })) }} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, boxShadow: '0 4px 14px rgba(15,23,42,.06)', color: '#334155', fontSize: 13, lineHeight: 1.4, overflowWrap: 'anywhere' }}>
                <summary style={{ listStyle: 'none', cursor: 'pointer', padding: 14, display: 'grid', gap: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><strong style={{ color: '#16324f', fontSize: 15 }}>{item.category_name || 'Serviço'}</strong><span style={{ flexShrink: 0, borderRadius: 20, background: '#e8f7ee', color: '#176b48', padding: '5px 9px', fontWeight: 700, fontSize: 12 }}>{item.distance_km == null ? 'Distância indisponível' : `${Number(item.distance_km).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`}</span></div>
                  {!!(item.selected_services || []).length && <span style={{ color: '#64748b' }}>{formatSelectedServices(item.selected_services)}</span>}
                  <small style={{ display: 'block', color: '#94a3b8' }}>Pedido #{item.request_id} · {formatDate(item.created_at)}</small>
                  <span style={{ color: '#334155', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'pre-wrap' }}>{item.description}</span>
                  {item.has_new_photos && <div style={{display:'inline-flex',alignItems:'center',gap:5,margin:'3px 0 5px',padding:'4px 8px',borderRadius:7,background:'#eff6ff',color:'#1d4ed8',fontSize:11,fontWeight:700}}>＋ Cliente adicionou fotos</div>}
                  <RequestPhotoGallery photos={item.photoItems} requestId={item.request_id}/>
                  {item.photoError && <small style={{ color: '#b45309' }}>{item.photoError}</small>}
                  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', justifySelf: 'start', marginTop: 5, minHeight: 36, padding: '0 15px', borderRadius: 9, background: '#f97316', color: '#fff', fontSize: 13, fontWeight: 750, boxShadow: '0 3px 8px rgba(249,115,22,.22)' }}>{cardExpanded ? 'Recolher detalhes  ⌃' : 'Ver detalhes  ⌄'}</span>
                </summary>
                <div style={{ padding: '0 14px 14px' }}>
                  {item.request_status === 'client_inactive' && <div role="status" style={{ margin: '0 0 12px', padding: '10px 12px', borderRadius: 9, background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontWeight: 700, fontSize: 13 }}>O cliente desativou esta solicitação. Ela não está mais ativa.</div>}
                  <p style={{ margin: '0 0 3px', whiteSpace: 'pre-wrap' }}>{item.description}</p>
                  <div style={{ display: 'grid', gap: 5, margin: '9px 0 11px', paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
                    <strong style={{ color: '#16324f', fontSize: 14 }}>{item.client_first_name || 'Cliente'}</strong>
                    {item.client_phone && <a href={`tel:+${phone}`} style={{ color: '#334155', textDecoration: 'none' }}>☎ {item.client_phone}</a>}
                    {item.client_email && <a href={`mailto:${item.client_email}`} style={{ color: '#334155', textDecoration: 'none' }}>✉ {item.client_email}</a>}
                    {address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" style={{ color: '#334155', textDecoration: 'none' }}>⌖ {address}</a>}
                  </div>
                  <div style={{ display: 'grid', gap: 7, margin: '10px 0' }}>
                    <label htmlFor={`followup-${item.request_id}`} style={{ color: '#16324f', fontWeight: 700, fontSize: 12 }}>Situação do atendimento</label>
                    <select id={`followup-${item.request_id}`} value={followups[item.request_id]?.status || 'not_contacted'} disabled={item.request_status === 'client_inactive' || trackingBusyId === item.request_id} onChange={event => saveFollowup(item, event.target.value)} style={{ width: '100%', minHeight: 39, padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', fontSize: 13 }}>
                      <option value="not_contacted">Ainda não atendi</option>
                      <option value="attended">Já atendi o cliente</option>
                      <option value="no_contact">Não consegui contato</option>
                      <option value="not_interested">Não tenho interesse</option>
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button type="button" onClick={() => setWhatsappChoiceItem(item)} disabled={!phone || item.request_status === 'client_inactive'} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 42, border: 0, borderRadius: 9, background: phone && item.request_status !== 'client_inactive' ? '#15803d' : '#94a3b8', color: '#fff', fontWeight: 700, fontSize: 13, cursor: phone && item.request_status !== 'client_inactive' ? 'pointer' : 'not-allowed' }}>WhatsApp</button>
                    <a href={phone && item.request_status !== 'client_inactive' ? `tel:+${phone}` : undefined} aria-disabled={!phone || item.request_status === 'client_inactive'} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 42, border: '1px solid #d97706', borderRadius: 9, background: '#fff', color: '#a64b0b', textDecoration: 'none', fontWeight: 700, fontSize: 13 }}>Ligar</a>
                  </div>
                  <ServiceReportForm requestId={item.request_id} reporterRole="professional" reportedName={item.client_first_name || "Cliente"} />
                  <button type="button" disabled={trackingBusyId === item.request_id} onClick={() => hideUnlockedItem(item)} style={{ justifySelf: 'start', border: 0, background: 'transparent', color: '#64748b', padding: '4px 0', fontSize: 12, textDecoration: 'underline', cursor: 'pointer' }}>Remover da minha lista</button>
                </div>
              </details>
            })}
          </div>
        })()}
      </>}
      {whatsappChoiceItem && <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setWhatsappChoiceItem(null) }} style={{ position: 'fixed', inset: 0, zIndex: 10050, display: 'grid', placeItems: 'center', padding: 20, background: 'rgba(15,23,42,.48)' }}>
        <section role="dialog" aria-modal="true" aria-labelledby="whatsapp-choice-title" style={{ width: 'min(100%, 360px)', borderRadius: 16, padding: 20, background: '#fff', boxShadow: '0 20px 60px rgba(15,23,42,.24)' }}>
          <h2 id="whatsapp-choice-title" style={{ margin: '0 0 5px', color: '#16324f', fontSize: 18 }}>Qual WhatsApp deseja abrir?</h2>
          <p style={{ margin: '0 0 16px', color: '#64748b', fontSize: 13 }}>Escolha o aplicativo para falar com {whatsappChoiceItem.client_first_name || 'o cliente'}.</p>
          <div style={{ display: 'grid', gap: 9 }}>
            <a href={buildWhatsAppUrl(whatsappChoiceItem, false)} target="_blank" rel="noreferrer" onClick={() => setWhatsappChoiceItem(null)} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 44, borderRadius: 9, background: '#15803d', color: '#fff', textDecoration: 'none', fontWeight: 700 }}>WhatsApp pessoal</a>
            <a href={buildWhatsAppUrl(whatsappChoiceItem, true)} target="_blank" rel="noreferrer" onClick={() => setWhatsappChoiceItem(null)} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 44, borderRadius: 9, background: '#e8f7ee', color: '#176b48', textDecoration: 'none', fontWeight: 700 }}>WhatsApp Business</a>
            <button type="button" className="auth-cancel" onClick={() => setWhatsappChoiceItem(null)}>Cancelar</button>
          </div>
        </section>
      </div>}
    </section>
  )
}

function isValidCPF(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false
  const calc = length => {
    let sum = 0
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return calc(9) === Number(digits[9]) && calc(10) === Number(digits[10])
}

function formatProfessionalCpf(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/(\d{3})\.(\d{3})\.(\d{3})(\d{1,2})$/, '$1.$2.$3-$4')
}

function formatProfessionalBirthDate(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return digits.slice(0, 2) + '/' + digits.slice(2)
  return digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4)
}

function professionalBirthDateToISO(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length !== 8) return ''
  const day = Number(digits.slice(0, 2)), month = Number(digits.slice(2, 4)), year = Number(digits.slice(4, 8))
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date > new Date()) return ''
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
}
function ProfessionalActivationForm({ services, servicesReady, onBack, onSaved, isAdmin = false }) {
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [selectedServices, setSelectedServices] = useState([])
  const [additionalSelections, setAdditionalSelections] = useState([])
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false)
  const [additionalMenuOpen, setAdditionalMenuOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [serviceRadiusKm, setServiceRadiusKm] = useState(10)
  const [professionalCpf, setProfessionalCpf] = useState('')
  const [professionalBirthDate, setProfessionalBirthDate] = useState('')
  const [clientAddress, setClientAddress] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let timedOut = false
    let timeoutId = null
    async function loadProfessionalSelections() {
      if (!servicesReady) return
      setLoading(true)
      setError('')
      timeoutId = window.setTimeout(() => {
        timedOut = true
        if (active) {
          setError('O carregamento das profissões demorou mais que o esperado. Volte à área do cliente e tente novamente.')
          setLoading(false)
        }
      }, 15000)
      try {
        const availableServices = (services || []).filter(service => service.active && service.dbAvailable)
        if (!availableServices.length) throw new Error('Não foi possível carregar a lista de profissões. Volte à área do cliente e tente novamente.')
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        const user = sessionData.session?.user
        if (!user?.id) throw new Error('Sua sessão expirou. Entre novamente para continuar.')
        const { data: profile, error: profileError } = await supabase
          .from('profiles').select('account_type,is_active').eq('id', user.id).maybeSingle()
        if (profileError) throw profileError
        if (!profile) throw new Error('Não encontramos seu cadastro principal. Entre novamente e tente outra vez.')
        const { data: savedServices, error: servicesError } = await supabase
          .from('professional_services').select('category_id').eq('professional_id', user.id)
        if (servicesError) throw servicesError
        const { data: savedOptions, error: optionsError } = await supabase
          .from('professional_service_options').select('service_option_id').eq('professional_id', user.id)
        if (optionsError) throw optionsError
        const { data: privateProfile, error: privateProfileError } = await supabase
          .from('professional_private_profiles').select('service_radius_km,cpf,birth_date,street,street_number,address_complement,postal_code,city,state').eq('user_id', user.id).maybeSingle()
        if (privateProfileError) throw privateProfileError
        // Os dados pessoais foram informados e validados no cadastro inicial.
        // Prioriza o perfil privado e usa os metadados do cadastro como fallback.
        const metadata = user.user_metadata || {}
        const storedCpf = privateProfile?.cpf || metadata.cpf || ''
        const storedBirthDate = String(privateProfile?.birth_date || metadata.birth_date || '')
        setProfessionalCpf(formatProfessionalCpf(storedCpf))
        setProfessionalBirthDate(storedBirthDate.includes('-')
          ? storedBirthDate.slice(8, 10) + '/' + storedBirthDate.slice(5, 7) + '/' + storedBirthDate.slice(0, 4)
          : formatProfessionalBirthDate(storedBirthDate))
        // A RPC de detalhes do cliente é restrita a contas client/both.
        // Contas exclusivamente profissionais recuperam o endereço do perfil profissional ou metadata.
        let details = null
        if (profile.account_type === 'client' || profile.account_type === 'both') {
          const { data: clientDetails, error: clientDetailsError } = await supabase.rpc('client_get_own_details')
          if (clientDetailsError) throw clientDetailsError
          details = Array.isArray(clientDetails) ? clientDetails[0] : clientDetails
        }
        const resolvedAddress = {
          street: details?.street || privateProfile?.street || user.user_metadata?.street || '',
          address_number: details?.address_number || privateProfile?.street_number || user.user_metadata?.address_number || '',
          address_complement: details?.address_complement || privateProfile?.address_complement || user.user_metadata?.address_complement || '',
          postal_code: details?.postal_code || privateProfile?.postal_code || user.user_metadata?.postal_code || '',
          city: details?.city || privateProfile?.city || user.user_metadata?.city || 'São Paulo',
          state: details?.state || privateProfile?.state || user.user_metadata?.state || 'SP',
        }
        if (resolvedAddress.postal_code && resolvedAddress.street && resolvedAddress.address_number) setClientAddress(resolvedAddress)
        const optionIds = (savedOptions || []).map(item => Number(item.service_option_id))
        const mapped = (savedServices || []).map(item => {
          const category = availableServices.find(service => Number(service.id) === Number(item.category_id))
          if (!category) return null
          const categoryOptions = optionIds.filter(id => getRequestServiceOptionIds(category.name, getRequestServiceSelectionLabels(category.name, [id])).includes(id))
          return {
            category,
            selectedServices: getRequestServiceSelectionLabels(category.name, categoryOptions),
          }
        }).filter(Boolean)
        if (!active || timedOut) return
        setSelectedCategory(mapped[0]?.category || null)
        setSelectedServices(mapped[0]?.selectedServices || [])
        setAdditionalSelections(mapped.slice(1).map(item => ({ category: item.category, selectedServices: item.selectedServices })))
        setServiceRadiusKm(Math.min(25, Math.max(1, Number(privateProfile?.service_radius_km || 10))))
      } catch (loadError) {
        if (active && !timedOut) setError(loadError.message || 'Não foi possível carregar suas profissões.')
      } finally {
        if (timeoutId) window.clearTimeout(timeoutId)
        if (active) setLoading(false)
      }
    }
    loadProfessionalSelections()
    return () => {
      active = false
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [services, servicesReady])

  async function saveSelections(event) {
    event.preventDefault()
    setError('')
    const selections = selectedCategory
      ? [{ category: selectedCategory, selectedServices }, ...additionalSelections]
      : additionalSelections
    if (!selections.length) {
      setError('Selecione pelo menos uma profissão ou conhecimento.')
      return
    }
    const payload = selections.map(item => ({
      category_id: Number(item.category.id),
      service_option_ids: getRequestServiceOptionIds(item.category.name, item.selectedServices),
    }))
    if (payload.some(item => !item.category_id || !item.service_option_ids.length)) {
      setError('Selecione ao menos um serviço em cada profissão.')
      return
    }

    setSaving(true)
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      const user = sessionData.session?.user
      if (!user?.id) throw new Error('Sua sessão expirou. Entre novamente para continuar.')

      const { data: profile, error: profileError } = await supabase
        .from('profiles').select('account_type').eq('id', user.id).maybeSingle()
      if (profileError) throw profileError
      if (!profile) throw new Error('Não encontramos seu cadastro principal.')
      if (profile.account_type === 'client') {
        if (isAdmin) {
          const { data: activated, error: roleError } = await supabase.rpc('admin_activate_own_professional_profile')
          if (roleError) throw roleError
          if (activated !== true) throw new Error('Não foi possível habilitar o perfil profissional desta conta administrativa.')
        } else {
          const { error: roleError } = await supabase.from('profiles')
            .update({ account_type: 'both', is_active: true }).eq('id', user.id)
          if (roleError) throw roleError
        }
      }

      const { data: existingServices, error: existingError } = await supabase
        .from('professional_services').select('category_id').eq('professional_id', user.id)
      if (existingError) throw existingError
      const selectedIds = payload.map(item => item.category_id)
      const removedIds = (existingServices || [])
        .map(item => Number(item.category_id)).filter(id => !selectedIds.includes(id))

      const { error: clearOptionsError } = await supabase.from('professional_service_options')
        .delete().eq('professional_id', user.id)
      if (clearOptionsError) throw clearOptionsError

      for (const item of payload) {
        const { error: serviceError } = await supabase.from('professional_services').upsert({
          professional_id: user.id,
          category_id: item.category_id,
          is_active: true,
        }, { onConflict: 'professional_id,category_id', ignoreDuplicates: true })
        if (serviceError) throw serviceError
        const { error: activateServiceError } = await supabase.from('professional_services').update({ is_active: true }).eq('professional_id', user.id).eq('category_id', item.category_id)
        if (activateServiceError) throw activateServiceError
      }

      for (const categoryId of removedIds) {
        const { error: removeServiceError } = await supabase.from('professional_services')
          .delete().eq('professional_id', user.id).eq('category_id', categoryId)
        if (removeServiceError) throw removeServiceError
      }

      const optionRows = payload.flatMap(item => item.service_option_ids.map(service_option_id => ({
        professional_id: user.id,
        service_option_id,
      })))
      const { error: saveOptionsError } = await supabase.from('professional_service_options').insert(optionRows)
      if (saveOptionsError) throw saveOptionsError
      const { data: privateProfile, error: privateProfileError } = await supabase.from('professional_private_profiles')
        .select('user_id,street,street_number,address_complement,postal_code,city,state').eq('user_id', user.id).maybeSingle()
      if (privateProfileError) throw privateProfileError
      const metadata = user.user_metadata || {}
      const address = {
        street: clientAddress?.street || privateProfile?.street || metadata.street || '',
        address_number: clientAddress?.address_number || privateProfile?.street_number || metadata.address_number || '',
        address_complement: clientAddress?.address_complement || privateProfile?.address_complement || metadata.address_complement || '',
        postal_code: clientAddress?.postal_code || privateProfile?.postal_code || metadata.postal_code || '',
        city: clientAddress?.city || privateProfile?.city || metadata.city || 'São Paulo',
        state: clientAddress?.state || privateProfile?.state || metadata.state || 'SP',
      }
      if (!address.street || !address.address_number || !address.postal_code) throw new Error('Não conseguimos recuperar seu endereço completo da área do cliente. Confira o cadastro e tente novamente.')
      const cpfDigits = String(professionalCpf || metadata.cpf || '').replace(/\D/g, '')
      const birth = professionalBirthDateToISO(professionalBirthDate || metadata.birth_date || '')
      if (!isValidCPF(cpfDigits)) throw new Error('Informe um CPF válido para concluir o cadastro profissional.')
      if (!birth) throw new Error('Informe uma data de nascimento válida no formato DD/MM/AAAA.')
      const privateProfilePayload = {
        user_id: user.id, cpf: cpfDigits, birth_date: birth, street: address.street,
        street_number: address.address_number, address_complement: address.address_complement || null,
        postal_code: String(address.postal_code).replace(/\D/g, ''), city: address.city,
        state: address.state, service_radius_km: serviceRadiusKm,
      }
      if (!privateProfile) {
        const { error: insertPrivateError } = await supabase.from('professional_private_profiles').insert(privateProfilePayload)
        if (insertPrivateError) throw insertPrivateError
      } else {
        const { error: updatePrivateError } = await supabase.from('professional_private_profiles').update(privateProfilePayload).eq('user_id', user.id)
        if (updatePrivateError) throw updatePrivateError
      }
      try { await cacheCepCoordinates(address.postal_code) } catch (geoError) { console.warn('Não foi possível atualizar a localização aproximada do CEP profissional.', geoError) }
      onSaved('Cadastro profissional ativo. Suas profissões, serviços e raio de atendimento foram salvos na sua conta.')
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar suas profissões. Confira e tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  const availableCategories = (services || []).filter(service =>
    service.active && service.dbAvailable &&
    service.id !== selectedCategory?.id &&
    !additionalSelections.some(item => item.category.id === service.id)
  )

  return (
    <section className="professional-page" style={{ minHeight: '70vh', padding: '36px 20px 80px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 20, padding: 'clamp(20px,4vw,36px)', boxShadow: '0 12px 36px rgba(15,23,42,.06)' }}>
        <button type="button" className="auth-cancel" onClick={(event) => { event.preventDefault(); event.stopPropagation(); if (typeof onBack === 'function') onBack(); }} style={{ marginBottom: 22, cursor: 'pointer', pointerEvents: 'auto' }}>← Voltar à área do cliente</button>
        <span className="section-kicker">ÁREA PROFISSIONAL</span>
        <h1 style={{ margin: '10px 0 8px', fontSize: 'clamp(1.8rem,4vw,2.5rem)', color: '#16324f' }}>Selecione o que você faz</h1>
        <p style={{ color: '#64748b', margin: '0 0 24px' }}>Selecione suas profissões e conhecimentos. Seus dados pessoais e seu endereço já estão vinculados à sua conta.</p>
        {loading ? <p role="status">Carregando suas profissões...</p> : <form onSubmit={saveSelections} style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
            <label style={{ display: 'grid', gap: 6, color: '#334155', fontWeight: 600 }}>CPF
              <input className="professional-personal-input" type="text" inputMode="numeric" autoComplete="off" value={professionalCpf} onChange={event => setProfessionalCpf(formatProfessionalCpf(event.target.value))} placeholder="000.000.000-00" maxLength={14} required />
            </label>
            <label style={{ display: 'grid', gap: 6, color: '#334155', fontWeight: 600 }}>Data de nascimento
              <input className="professional-personal-input" type="text" inputMode="numeric" autoComplete="bday" value={professionalBirthDate} onChange={event => setProfessionalBirthDate(formatProfessionalBirthDate(event.target.value))} placeholder="01/01/2000" maxLength={10} required />
            </label>
          </div>
          <p style={{ color: '#64748b', fontSize: 13, margin: 0 }}>CPF e data de nascimento ficam privados e não são compartilhados com clientes.</p>
          <div className="form-select-field" style={{ display: 'grid', gap: 8, position: 'relative' }}>
            <span className="form-field-label">Profissão / especialidade</span>
            <button type="button" className="form-select-trigger" style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', border: '1px solid #d8dce2', borderRadius: 10, background: '#fff', color: '#20242a', textAlign: 'left', font: 'inherit' }} aria-expanded={categoryMenuOpen} onClick={() => setCategoryMenuOpen(value => !value)}>
              {selectedCategory?.name || 'Selecione sua profissão'} <span aria-hidden="true">⌄</span>
            </button>
            {categoryMenuOpen && <div className="form-select-options" role="listbox" aria-label="Profissões" style={{ display: 'grid', gap: 2, maxHeight: 220, overflowY: 'auto', padding: 6, border: '1px solid #d8dce2', borderRadius: 10, background: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.10)', zIndex: 5 }}>
              {(services || []).filter(service => service.active && service.dbAvailable).map(service => <button type="button" role="option" aria-selected={selectedCategory?.id === service.id} key={service.id} onClick={() => { setSelectedCategory(service); setSelectedServices([]); setCategoryMenuOpen(false) }} style={{ padding: '10px 12px', border: 0, borderRadius: 7, background: '#fff', color: '#20242a', textAlign: 'left', font: 'inherit' }}>{service.name}</button>)}
            </div>}
          </div>
          {selectedCategory && <div className="professional-service-selection">
            <div className="form-subtitle">Serviços que você realiza em {selectedCategory.name}</div>
            <p className="form-help">Marque os serviços que você realmente atende nesta profissão.</p>
            <ServiceOptionsPicker category={selectedCategory.name} value={selectedServices} onChange={setSelectedServices} idPrefix="professional-activation-service" showAirConditionerQuestion={false}/>
          </div>}
          {additionalSelections.map((selection, index) => <div key={selection.category.id} className="professional-service-selection" style={{ marginTop: 4, padding: 14, border: '1px solid #dbe4ea', borderRadius: 12, background: '#fbfdff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <strong>{selection.category.name}</strong>
              <button type="button" className="auth-cancel" onClick={() => setAdditionalSelections(current => current.filter((_, i) => i !== index))} style={{ color: '#b91c1c' }}>Remover ×</button>
            </div>
            <div className="form-subtitle">Serviços que você realiza</div>
            <p className="form-help">Selecione os serviços desta profissão.</p>
            <ServiceOptionsPicker category={selection.category.name} value={selection.selectedServices} onChange={next => setAdditionalSelections(current => current.map((item, i) => i === index ? { ...item, selectedServices: next } : item))} idPrefix={'professional-activation-extra-' + selection.category.id} showAirConditionerQuestion={false}/>
          </div>)}
          <div style={{ display: 'grid', gap: 8 }}>
            <button type="button" className="auth-cancel" style={{ width: '100%', border: '1px dashed #25845a', color: '#176b48', padding: 12, borderRadius: 10 }} onClick={() => { setAdditionalMenuOpen(value => !value); setCategoryMenuOpen(false) }}>＋ Adicionar outra profissão ou conhecimento</button>
            {additionalMenuOpen && <div className="form-select-options" role="listbox" aria-label="Adicionar profissão" style={{ display: 'grid', gap: 2, maxHeight: 220, overflowY: 'auto', padding: 6, border: '1px solid #d8dce2', borderRadius: 10, background: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.10)' }}>
              {availableCategories.map(service => <button type="button" role="option" key={service.id} onClick={() => { setAdditionalSelections(current => [...current, { category: service, selectedServices: [] }]); setAdditionalMenuOpen(false) }} style={{ padding: '10px 12px', border: 0, borderRadius: 7, background: '#fff', color: '#20242a', textAlign: 'left', font: 'inherit' }}>{service.name}</button>)}
              {!availableCategories.length && <small style={{ padding: 10, color: '#64748b' }}>Todas as profissões disponíveis já foram adicionadas.</small>}
            </div>}
          </div>
          <div style={{border:'1px solid #dbe7e0',borderRadius:12,padding:14,background:'#f8fcf9',display:'grid',gap:9}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}><strong>Raio de atendimento</strong><strong style={{fontSize:18,color:'#176b48'}}>{serviceRadiusKm} km</strong></div>
            <input aria-label="Raio de atendimento em quilômetros" type="range" min="1" max="25" step="1" value={serviceRadiusKm} onChange={e => setServiceRadiusKm(Number(e.target.value))} style={{width:'100%',accentColor:'#25845a'}}/>
            <small style={{color:'#64748b'}}>Oportunidades em até {serviceRadiusKm} km, em linha reta. Padrão: 10 km.</small>
          </div>
          {error && <div className="auth-message error" role="alert">{error}</div>}
          {!clientAddress && <p style={{ color: '#b45309' }}>Complete seu endereço na área do cliente antes de ativar o perfil profissional.</p>}

          <button className="access-primary" type="submit" disabled={saving || !selectedCategory && !additionalSelections.length}>{saving ? 'Salvando...' : 'Salvar profissões, serviços e raio'}</button>
        </form>}
      </div>
    </section>
  )
}



function ServiceReportForm({ requestId, reporterRole, reportedUserId, reportedName }) {
  const [open,setOpen]=useState(false), [description,setDescription]=useState(""), [files,setFiles]=useState([]), [busy,setBusy]=useState(false), [error,setError]=useState(""), [success,setSuccess]=useState("");
  async function submitReport(event) {
    event.preventDefault();
    if(description.trim().length<20){setError("Descreva o ocorrido com pelo menos 20 caracteres.");return;}
    if(files.length>5 || files.some(f=>!f.type.startsWith("image/") || f.size>10*1024*1024)){setError("Anexe até cinco imagens de no máximo 10 MB cada.");return;}
    setBusy(true);setError("");setSuccess("");let uploaded=[];
    try {
      const {data:reportId,error:createError}=await supabase.rpc("submit_service_report",{p_request_id:requestId,p_reporter_role:reporterRole,p_reported_user_id:reportedUserId||null,p_description:description.trim()});
      if(createError)throw createError;
      const id=Number(reportId), {data:authData}=await supabase.auth.getUser();
      if(!authData?.user?.id)throw new Error("Sua sessão expirou. Entre novamente.");
      for(let i=0;i<files.length;i++){
        const f=files[i], safe=f.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"-").slice(-70)||"evidencia";
        const path=authData.user.id+"/"+id+"/"+Date.now()+"-"+i+"-"+safe;
        const {error:upError}=await supabase.storage.from("service-report-evidence").upload(path,f,{upsert:false,contentType:f.type});
        if(upError)throw upError;uploaded.push(path);
      }
      if(uploaded.length){const {error:attachError}=await supabase.rpc("attach_service_report_evidence",{p_report_id:id,p_paths:uploaded});if(attachError)throw attachError;}
      let msg="Sua denúncia foi registrada e encaminhada para análise da equipe.";
      try{const {data:d,error:e}=await supabase.functions.invoke("notify-service-report",{body:{report_id:id}});if(e||d?.email_sent===false)msg+=" O registro está salvo; o aviso por e-mail depende da configuração do suporte.";}catch{msg+=" O registro está salvo no painel administrativo.";}
      setSuccess("Denúncia #"+id+": "+msg);setDescription("");setFiles([]);setOpen(false);
    }catch(err){if(uploaded.length)await supabase.storage.from("service-report-evidence").remove(uploaded);setError(err.message||"Não foi possível enviar sua denúncia.");}
    finally{setBusy(false);}
  }
  return <div style={{marginTop:12,paddingTop:10,borderTop:"1px solid #edf0f2"}}>
    {!open?<button type="button" onClick={()=>{setOpen(true);setError("");setSuccess("");}} style={{minHeight:38,padding:"0 13px",border:"1px solid #fecaca",borderRadius:9,background:"#fff7f7",color:"#b42318",fontSize:12,fontWeight:750}}>⚑ Reportar {reporterRole==="client"?"profissional":"cliente"}</button>:
    <form onSubmit={submitReport} style={{display:"grid",gap:9,padding:12,border:"1px solid #fecaca",borderRadius:12,background:"#fffafa"}}>
      <strong style={{color:"#9f1d1d",fontSize:14}}>Reportar {reporterRole==="client"?"profissional":"cliente"}</strong>
      <span style={{color:"#64748b",fontSize:12}}>Pedido #{requestId}{reportedName?" · "+reportedName:""}. Somente a equipe do Serviço Certo verá a denúncia.</span>
      <label style={{display:"grid",gap:5,fontSize:12,fontWeight:700,color:"#334155"}}>Descreva o que aconteceu
        <textarea value={description} onChange={e=>setDescription(e.target.value)} rows={4} maxLength={5000} required placeholder="Conte com detalhes o que aconteceu..." style={{width:"100%",boxSizing:"border-box",padding:10,border:"1px solid #cbd5e1",borderRadius:9,resize:"vertical",font:"inherit",fontWeight:400}}/>
      </label>
      <label style={{display:"grid",gap:5,fontSize:12,fontWeight:700,color:"#334155"}}>Fotos ou capturas de conversas (opcional)
        <input type="file" accept="image/*" multiple onChange={e=>setFiles(Array.from(e.target.files||[]).slice(0,5))}/>
        <small style={{color:"#64748b",fontWeight:400}}>Até cinco imagens, máximo de 10 MB cada.</small>
      </label>
      {files.length>0&&<small style={{color:"#475569"}}>{files.length} imagem(ns) selecionada(s).</small>}
      {error&&<p role="alert" style={{margin:0,color:"#b91c1c",fontSize:12}}>{error}</p>}
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button type="submit" disabled={busy} style={{minHeight:40,padding:"0 14px",border:0,borderRadius:9,background:"#b42318",color:"#fff",fontWeight:750}}>{busy?"Enviando...":"Enviar denúncia"}</button>
        <button type="button" disabled={busy} onClick={()=>{setOpen(false);setError("");}} style={{minHeight:40,padding:"0 14px",border:"1px solid #cbd5e1",borderRadius:9,background:"#fff",color:"#475569",fontWeight:650}}>Cancelar</button>
      </div>
    </form>}
    {success&&<p role="status" style={{margin:"8px 0 0",color:"#166534",fontSize:12}}>{success}</p>}
  </div>;
}

function AdminReports({onBack}) {
  const [reports,setReports]=useState([]),[selectedId,setSelectedId]=useState(null),[messages,setMessages]=useState([]),[evidence,setEvidence]=useState([]),[status,setStatus]=useState("new"),[resolution,setResolution]=useState(""),[internalNote,setInternalNote]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const selected=reports.find(r=>r.id===selectedId)||null;
  async function loadReports(){setLoading(true);setError("");try{const {data,error:e}=await supabase.rpc("admin_list_service_reports");if(e)throw e;setReports(data||[]);if(selectedId&&!(data||[]).some(r=>r.id===selectedId))setSelectedId(null);}catch(e){setError(e.message||"Não foi possível carregar as denúncias.");}finally{setLoading(false);}}
  useEffect(()=>{loadReports();},[]);
  useEffect(()=>{let active=true;async function loadDetails(){if(!selected){setMessages([]);setEvidence([]);return;}setStatus(selected.status);setResolution("");const [m,s]=await Promise.all([supabase.rpc("admin_list_service_report_messages",{p_report_id:selected.id}),selected.evidence_paths?.length?supabase.storage.from("service-report-evidence").createSignedUrls(selected.evidence_paths,3600):Promise.resolve({data:[]})]);if(!active)return;if(m.error)setError(m.error.message);setMessages(m.data||[]);setEvidence((s.data||[]).filter(x=>x.signedUrl).map(x=>x.signedUrl));}loadDetails();return()=>{active=false;};},[selectedId,reports.length]);
  async function updateStatus(){if(!selected)return;setBusy(true);setError("");setNotice("");try{const {error:e}=await supabase.rpc("admin_update_service_report",{p_report_id:selected.id,p_status:status,p_resolution:resolution||null});if(e)throw e;setNotice("Andamento atualizado.");await loadReports();}catch(e){setError(e.message||"Não foi possível atualizar.");}finally{setBusy(false);}}
  async function addNote(event){event.preventDefault();if(!selected||!internalNote.trim())return;setBusy(true);setError("");setNotice("");try{const {error:e}=await supabase.rpc("admin_add_service_report_message",{p_report_id:selected.id,p_message:internalNote.trim()});if(e)throw e;setInternalNote("");const {data}=await supabase.rpc("admin_list_service_report_messages",{p_report_id:selected.id});setMessages(data||[]);setNotice("Registro adicionado ao histórico.");}catch(e){setError(e.message||"Não foi possível registrar.");}finally{setBusy(false);}}
  const labels={new:"Nova",under_review:"Em análise",waiting_reporter:"Aguardando retorno",resolved:"Resolvida",dismissed:"Encerrada sem providência"};
  return <section className="admin-page" style={{maxWidth:1180,margin:"0 auto",padding:"30px 20px 90px",minHeight:"70vh"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><div><div style={{fontSize:11,letterSpacing:1.5,fontWeight:800,color:"#64748b"}}>SEGURANÇA E ATENDIMENTO</div><h1 style={{margin:"5px 0",fontSize:27}}>Denúncias</h1><p style={{margin:0,color:"#64748b"}}>Ocorrências enviadas por clientes e profissionais.</p></div><div style={{display:"flex",gap:8}}><button type="button" onClick={loadReports} disabled={loading}>Atualizar</button><button type="button" onClick={onBack}>Voltar</button></div></div>
    {error&&<p role="alert" style={{padding:10,background:"#fff1f2",color:"#9f1239",borderRadius:9}}>{error}</p>}{notice&&<p role="status" style={{padding:10,background:"#ecfdf5",color:"#166534",borderRadius:9}}>{notice}</p>}
    {loading?<p>Carregando denúncias...</p>:<div className="reports-layout" style={{display:"grid",gridTemplateColumns:"minmax(260px,.85fr) minmax(0,1.5fr)",gap:16,marginTop:18}}>
      <div style={{display:"grid",gap:9,alignContent:"start"}}><strong>{reports.length} denúncia(s)</strong>{reports.length===0&&<p style={{color:"#64748b"}}>Nenhuma denúncia recebida até agora.</p>}
      {reports.map(r=><button key={r.id} type="button" onClick={()=>setSelectedId(r.id)} style={{textAlign:"left",padding:13,border:"1px solid "+(selectedId===r.id?"#16834b":"#dbe4ed"),borderRadius:12,background:selectedId===r.id?"#f0fdf4":"#fff",display:"grid",gap:5}}><strong>#{r.id} · {r.reporter_role==="client"?"Cliente denunciou profissional":"Profissional denunciou cliente"}</strong><span style={{fontSize:12,color:"#475569"}}>{r.reporter_name||"Usuário"} → {r.reported_name||"Usuário"}</span><span style={{fontSize:12,color:"#64748b"}}>Pedido #{r.request_id} · {labels[r.status]||r.status}</span></button>)}</div>
      {!selected?<div style={{border:"1px dashed #cbd5e1",borderRadius:14,padding:25,color:"#64748b",textAlign:"center"}}>Selecione uma denúncia para consultar os dados e acompanhar o caso.</div>:
      <div style={{border:"1px solid #dbe4ed",borderRadius:14,padding:16,background:"#fff",display:"grid",gap:12,alignContent:"start",minWidth:0}}>
        <div><strong>Denúncia #{selected.id} · Pedido #{selected.request_id}</strong><p style={{margin:"5px 0 0",color:"#64748b",fontSize:12}}>{new Date(selected.created_at).toLocaleString("pt-BR")}</p></div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:10}}>
          <div style={{padding:11,borderRadius:10,background:"#f8fafc"}}><strong>Quem denunciou</strong><p style={{margin:"5px 0",fontSize:13}}>{selected.reporter_name||"Não informado"}<br/>{selected.reporter_email||"Sem e-mail"}<br/>{selected.reporter_phone||"Sem telefone"}</p></div>
          <div style={{padding:11,borderRadius:10,background:"#fff7f7"}}><strong>Quem foi denunciado</strong><p style={{margin:"5px 0",fontSize:13}}>{selected.reported_name||"Não informado"}<br/>{selected.reported_email||"Sem e-mail"}<br/>{selected.reported_phone||"Sem telefone"}</p></div>
        </div>
        <div><strong>Relato</strong><p style={{whiteSpace:"pre-wrap",lineHeight:1.55}}>{selected.description}</p></div>
        <div><strong>Solicitação original · {selected.category_name||"Serviço"}</strong><p style={{margin:"5px 0",whiteSpace:"pre-wrap",color:"#475569"}}>{selected.request_description||"Sem descrição"}</p></div>
        <div><strong>Evidências anexadas</strong>{evidence.length?<div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}>{evidence.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={"Evidência "+(i+1)} style={{width:100,height:90,objectFit:"cover",borderRadius:9,border:"1px solid #e2e8f0"}}/></a>)}</div>:<p style={{color:"#64748b",fontSize:13}}>Nenhuma imagem anexada.</p>}</div>
        <div style={{borderTop:"1px solid #e2e8f0",paddingTop:12}}><strong>Andamento</strong><div style={{display:"grid",gap:8,marginTop:8}}><select value={status} onChange={e=>setStatus(e.target.value)}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><textarea rows={2} value={resolution} onChange={e=>setResolution(e.target.value)} placeholder="Conclusão ou providência adotada (opcional)"/><button type="button" disabled={busy} onClick={updateStatus}>Salvar andamento</button></div></div>
        <div style={{borderTop:"1px solid #e2e8f0",paddingTop:12}}><strong>Histórico de mensagens e contatos</strong>{messages.map(m=><div key={m.id} style={{marginTop:8,padding:10,borderRadius:9,background:"#f8fafc"}}><small style={{color:"#64748b"}}>{m.sender_role==="admin"?"Equipe Serviço Certo":(m.sender_name||"Denunciante")} · {new Date(m.created_at).toLocaleString("pt-BR")}</small><p style={{margin:"4px 0 0",whiteSpace:"pre-wrap"}}>{m.message}</p></div>)}
          <form onSubmit={addNote} style={{display:"grid",gap:8,marginTop:10}}><textarea rows={3} value={internalNote} onChange={e=>setInternalNote(e.target.value)} placeholder="Registre um contato, retorno ou observação da equipe..."/><button type="submit" disabled={busy||!internalNote.trim()}>Registrar no histórico</button></form>
          {selected.reporter_email&&<a href={"mailto:"+selected.reporter_email+"?subject="+encodeURIComponent("Serviço Certo — retorno sobre a denúncia #"+selected.id)} style={{display:"inline-flex",marginTop:10,color:"#155e9a",fontWeight:700}}>Preparar e-mail para o denunciante ↗</a>}
        </div>
      </div>}
    </div>}
    <style>{"@media(max-width:760px){.reports-layout{grid-template-columns:1fr!important}}"}</style>
  </section>;
}


function AdminUserManagement({ onBack }) {
  const emptyEdit = { full_name:"", email:"", phone:"", cpf:"", birth_date:"", professional_address:{}, client_address:{} };
  const [users,setUsers]=useState([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [search,setSearch]=useState("");
  const [selected,setSelected]=useState(null);
  const [edit,setEdit]=useState(emptyEdit);
  const [selectedIds,setSelectedIds]=useState([]);
  const [confirmEmail,setConfirmEmail]=useState("");
  const [confirmDeleteEmail,setConfirmDeleteEmail]=useState("");
  const [showBan,setShowBan]=useState(false);
  const [showDelete,setShowDelete]=useState(false);
  const [banReason,setBanReason]=useState("");
  const [bulkAction,setBulkAction]=useState("");
  const [bulkConfirm,setBulkConfirm]=useState("");
  const [bulkReason,setBulkReason]=useState("");

  async function callAdmin(body){
    const {data,error:invokeError}=await supabase.functions.invoke("admin-manage-users",{body});
    if(invokeError) throw invokeError;
    if(data?.error) throw new Error(data.error);
    return data;
  }
  function toEdit(user){
    return {
      full_name:user.full_name||"",email:user.email||"",phone:user.phone||"",cpf:user.cpf||"",
      birth_date:user.birth_date||"",
      professional_address:{...(user.professional_address||{})},
      client_address:{...(user.client_address||{})}
    };
  }
  async function loadUsers(){
    setLoading(true);setError("");
    try{
      const data=await callAdmin({action:"list"});
      const next=data.users||[];setUsers(next);
      if(selected){
        const current=next.find(u=>u.id===selected.id)||null;
        setSelected(current);if(current)setEdit(toEdit(current));
      }
      setSelectedIds(ids=>ids.filter(id=>next.some(u=>u.id===id)));
    }catch(e){setError(e.message||"Não foi possível carregar os usuários.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{loadUsers();},[]);
  const filtered=users.filter(user=>(user.full_name+" "+user.email).toLowerCase().includes(search.toLowerCase()));
  const eligible=filtered.filter(user=>!user.is_admin && user.id!==users.find(u=>u.is_current_user)?.id);
  const allSelected=eligible.length>0&&eligible.every(user=>selectedIds.includes(user.id));
  const impactLabels={
    service_requests:"Solicitações",photo_submissions:"Fotos enviadas",request_activity:"Histórico de pedidos",
    private_request_details:"Dados privados de pedidos",professional_unlocks:"Desbloqueios",professional_followups:"Acompanhamentos",
    contracts:"Contratos",conversations:"Conversas",proposals:"Propostas",reviews:"Avaliações",
    service_completions:"Serviços concluídos",professional_services:"Profissões cadastradas",
    professional_options:"Serviços selecionados",professional_profile:"Perfil profissional",
    client_private_details:"Dados privados do cliente",notifications:"Notificações"
  };
  const impactTotal=selected?Object.values(selected.impact||{}).reduce((sum,value)=>sum+Number(value||0),0):0;
  const hasHistory=selected?["service_requests","photo_submissions","request_activity","private_request_details","professional_unlocks","professional_followups","contracts","conversations","proposals","reviews","service_completions"].some(key=>Number(selected.impact?.[key]||0)>0):false;
  const setAddress=(kind,key,value)=>setEdit(v=>({...v,[kind]:{...(v[kind]||{}),[key]:value}}));

  async function saveUser(){
    if(!selected)return;setBusy(true);setError("");setNotice("");
    try{
      const result=await callAdmin({action:"update",user_id:selected.id,current_email:selected.email,...edit});
      setNotice(result.message||"Cadastro atualizado.");await loadUsers();
    }catch(e){setError(e.message||"Não foi possível salvar o cadastro.");}
    finally{setBusy(false);}
  }
  async function banUser(){
    if(!selected)return;setBusy(true);setError("");setNotice("");
    try{
      const result=await callAdmin({action:"ban",user_id:selected.id,confirm_email:confirmEmail,reason:banReason});
      setNotice(result.message||"Usuário banido.");setShowBan(false);setConfirmEmail("");setBanReason("");await loadUsers();
    }catch(e){setError(e.message||"Não foi possível banir o usuário.");}
    finally{setBusy(false);}
  }
  async function deleteUser(){
    if(!selected)return;setBusy(true);setError("");setNotice("");
    try{
      const result=await callAdmin({action:"delete",user_id:selected.id,confirm_email:confirmDeleteEmail});
      setNotice(result.message||"Conta excluída.");setSelected(null);setEdit(emptyEdit);setShowDelete(false);setConfirmDeleteEmail("");setSelectedIds(ids=>ids.filter(id=>id!==selected.id));await loadUsers();
    }catch(e){setError(e.message||"Não foi possível excluir o usuário.");}
    finally{setBusy(false);}
  }
  async function runBulk(){
    if(!bulkAction||!selectedIds.length)return;setBusy(true);setError("");setNotice("");
    try{
      const action=bulkAction==="ban"?"bulk_ban":"bulk_delete";
      const verb=bulkAction==="ban"?"BANIR":"EXCLUIR";
      const result=await callAdmin({action,user_ids:selectedIds,confirm_phrase:bulkConfirm,reason:bulkReason});
      setNotice(`${result.success_count||0} conta(s) processada(s), ${result.skipped_count||0} ignorada(s), ${result.error_count||0} com erro.`+(result.results||[]).filter(r=>r.status!=="success").map(r=>` ${users.find(u=>u.id===r.user_id)?.email||r.user_id}: ${r.reason||"não concluído"}`).join(" · "));
      setSelectedIds([]);setBulkAction("");setBulkConfirm("");setBulkReason("");await loadUsers();
    }catch(e){setError(e.message||"Não foi possível concluir a operação em lote.");}
    finally{setBusy(false);}
  }

  const fieldStyle={width:"100%",padding:11,border:"1px solid #cbd5e1",borderRadius:10,font:"inherit",boxSizing:"border-box"};
  const field=(label,value,onChange,props={})=><label className="user-admin-field" style={{fontSize:13,fontWeight:650}}>{label}<input {...props} style={fieldStyle} value={value??""} onChange={e=>onChange(e.target.value)}/></label>;
  return <section className="admin-page" style={{maxWidth:1240,margin:"0 auto",padding:"30px 20px 90px",minHeight:"70vh"}}>
    <style>{".user-admin-grid{display:grid;grid-template-columns:minmax(260px, .9fr) minmax(320px,1.5fr);gap:16px}.user-admin-card{border:1px solid #dbe4ed;border-radius:16px;padding:15px;background:#fff;display:grid;gap:10px}.user-admin-field{display:grid;gap:5px}.user-admin-action{padding:10px 14px;border:1px solid #dbe4ed;border-radius:10px;background:#fff;color:#203247;font-weight:700;cursor:pointer}.user-admin-action:disabled{opacity:.5;cursor:not-allowed}.user-admin-list{display:grid;gap:8px;max-height:70vh;overflow:auto}.user-admin-user{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:start;text-align:left;padding:12px;border-radius:12px;border:1px solid #dbe4ed;background:#fff;cursor:pointer;color:#203247}.user-admin-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.user-admin-section{border-top:1px solid #e2e8f0;padding-top:12px;margin-top:4px}.user-admin-danger{background:#b91c1c;color:white;border-color:#b91c1c}@media(max-width:760px){.user-admin-grid{grid-template-columns:1fr}.user-admin-fields{grid-template-columns:1fr}.user-admin-list{max-height:340px}}"}</style>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
      <div><div style={{fontSize:11,letterSpacing:1.5,fontWeight:800,color:"#64748b"}}>ADMINISTRAÇÃO</div><h1 style={{margin:"5px 0",fontSize:27}}>Gerenciar usuários</h1><p style={{margin:0,color:"#64748b"}}>Consulte cadastros, revise vínculos e edite dados de acesso.</p></div>
      <button type="button" className="user-admin-action" onClick={onBack}>Voltar ao administrativo</button>
    </div>
    <div style={{display:"flex",gap:10,margin:"22px 0",flexWrap:"wrap"}}>
      <input aria-label="Buscar usuário" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar por nome ou e-mail" style={{flex:"1 1 240px",padding:12,border:"1px solid #cbd5e1",borderRadius:12,font:"inherit"}}/>
      <button type="button" className="user-admin-action" onClick={loadUsers} disabled={loading}>Atualizar lista</button>
    </div>
    {error&&<div role="alert" style={{padding:12,borderRadius:12,background:"#fff1f2",color:"#9f1239",marginBottom:14}}>{error}</div>}
    {notice&&<div role="status" style={{padding:12,borderRadius:12,background:"#ecfdf5",color:"#166534",marginBottom:14}}>{notice}</div>}
    {loading?<p>Carregando usuários...</p>:<>
      <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",padding:12,border:"1px solid #dbe4ed",borderRadius:12,marginBottom:14}}>
        <label style={{display:"flex",alignItems:"center",gap:8,fontWeight:700}}><input type="checkbox" checked={allSelected} onChange={e=>setSelectedIds(e.target.checked?[...new Set([...selectedIds,...eligible.map(u=>u.id)])]:selectedIds.filter(id=>!eligible.some(u=>u.id===id)))}/>Selecionar todos os usuários exibidos</label>
        <span style={{fontSize:13,color:"#64748b"}}>{selectedIds.length} selecionado(s)</span>
        <button type="button" className="user-admin-action user-admin-danger" disabled={!selectedIds.length||busy} onClick={()=>{setBulkAction("ban");setBulkConfirm("");setBulkReason("");}}>Banir selecionados</button>
        <button type="button" className="user-admin-action" disabled={!selectedIds.length||busy} onClick={()=>{setBulkAction("delete");setBulkConfirm("");setBulkReason("");}}>Excluir selecionados</button>
      </div>
      {bulkAction&&<div className="user-admin-card" style={{marginBottom:14,borderColor:"#fca5a5"}}>
        <strong>Confirmar operação em lote</strong>
        <p style={{margin:0,fontSize:13,color:"#475569"}}>{bulkAction==="ban"?"As contas selecionadas serão bloqueadas, as solicitações serão desativadas e o histórico será preservado.":"As contas selecionadas e todos os dados e arquivos associados serão excluídos definitivamente. Não haverá preservação do histórico."}</p>
        {bulkAction==="ban"&&<label className="user-admin-field">Motivo do banimento (opcional)<textarea rows={2} value={bulkReason} onChange={e=>setBulkReason(e.target.value)} style={fieldStyle}/></label>}
        <label className="user-admin-field">Digite exatamente {bulkAction==="ban"?"BANIR":"EXCLUIR"} {selectedIds.length}<input style={fieldStyle} value={bulkConfirm} onChange={e=>setBulkConfirm(e.target.value)} placeholder={`${bulkAction==="ban"?"BANIR":"EXCLUIR"} ${selectedIds.length}`}/></label>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" className="user-admin-action" onClick={()=>setBulkAction("")}>Cancelar</button><button type="button" className="user-admin-action user-admin-danger" disabled={busy||bulkConfirm!==(bulkAction==="ban"?"BANIR":"EXCLUIR")+" "+selectedIds.length} onClick={runBulk}>{busy?"Processando...":"Confirmar operação"}</button></div>
      </div>}
      <div className="user-admin-grid">
        <div style={{display:"grid",gap:10,alignContent:"start"}}>
          <strong>{filtered.length} usuário(s)</strong>
          <div className="user-admin-list">{filtered.map(user=><div key={user.id} className="user-admin-user" style={{borderColor:selected?.id===user.id?"#16834b":"#dbe4ed",background:selected?.id===user.id?"#f0fdf4":"#fff"}}>
            <input type="checkbox" aria-label={"Selecionar "+(user.full_name||user.email)} checked={selectedIds.includes(user.id)} disabled={user.is_admin} onChange={e=>setSelectedIds(ids=>e.target.checked?[...ids,user.id]:ids.filter(id=>id!==user.id))} onClick={e=>e.stopPropagation()}/>
            <button type="button" onClick={()=>{setSelected(user);setEdit(toEdit(user));setShowBan(false);setShowDelete(false);setConfirmEmail("");setConfirmDeleteEmail("");setBanReason("");setError("");setNotice("");}} style={{border:0,background:"transparent",padding:0,textAlign:"left",display:"grid",gap:4,cursor:"pointer",color:"inherit"}}>
              <strong>{user.full_name||"Nome não informado"}</strong><span style={{fontSize:13,color:"#475569"}}>{user.email}</span><span style={{fontSize:12,color:"#64748b"}}>{user.account_type} · {user.is_banned?"Banido":user.is_active?"Ativo":"Inativo"}{user.is_admin?" · Administrador":""}</span>
            </button>
          </div>)}</div>
        </div>
        <div>
          {!selected?<div style={{border:"1px dashed #cbd5e1",borderRadius:16,padding:24,color:"#64748b",textAlign:"center"}}>Selecione um usuário para consultar os dados completos, vínculos e ações administrativas.</div>:<div className="user-admin-card">
            <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",flexWrap:"wrap"}}><strong>Ficha completa do usuário</strong>{selected.is_admin&&<span style={{fontSize:11,fontWeight:800,color:"#166534"}}>ADMINISTRADOR</span>}</div>
            <div style={{fontSize:12,color:"#64748b",overflowWrap:"anywhere"}}>ID: {selected.id} · Cadastro: {selected.created_at?new Date(selected.created_at).toLocaleDateString("pt-BR"):"—"}</div>
            {selected.is_admin?<p style={{margin:0,color:"#64748b"}}>Contas administrativas são protegidas contra edição, banimento e exclusão nesta tela.</p>:<>
              <div className="user-admin-fields">
                {field("Nome completo",edit.full_name,v=>setEdit(x=>({...x,full_name:v})))}
                {field("E-mail",edit.email,v=>setEdit(x=>({...x,email:v})),{type:"email"})}
                {field("Telefone",edit.phone,v=>setEdit(x=>({...x,phone:v})),{type:"tel"})}
                {field("CPF (deixe vazio para remover)",edit.cpf,v=>setEdit(x=>({...x,cpf:v})),{inputMode:"numeric",placeholder:"000.000.000-00"})}
                {field("Data de nascimento",edit.birth_date,v=>setEdit(x=>({...x,birth_date:v})),{type:"date"})}
              </div>
              <div className="user-admin-section"><strong>Endereço do cliente</strong><div className="user-admin-fields" style={{marginTop:9}}>
                {field("CEP",edit.client_address.postal_code,v=>setAddress("client_address","postal_code",v))}
                {field("Rua",edit.client_address.street,v=>setAddress("client_address","street",v))}
                {field("Número",edit.client_address.address_number,v=>setAddress("client_address","address_number",v))}
                {field("Complemento",edit.client_address.address_complement,v=>setAddress("client_address","address_complement",v))}
                {field("Bairro",edit.client_address.neighborhood,v=>setAddress("client_address","neighborhood",v))}
                {field("Cidade",edit.client_address.city,v=>setAddress("client_address","city",v))}
                {field("Estado",edit.client_address.state,v=>setAddress("client_address","state",v))}
              </div></div>
              <div className="user-admin-section"><strong>Endereço profissional</strong><div className="user-admin-fields" style={{marginTop:9}}>
                {field("CEP profissional",edit.professional_address.postal_code,v=>setAddress("professional_address","postal_code",v))}
                {field("Rua profissional",edit.professional_address.street,v=>setAddress("professional_address","street",v))}
                {field("Número profissional",edit.professional_address.street_number,v=>setAddress("professional_address","street_number",v))}
                {field("Complemento profissional",edit.professional_address.address_complement,v=>setAddress("professional_address","address_complement",v))}
                {field("Cidade profissional",edit.professional_address.city,v=>setAddress("professional_address","city",v))}
                {field("Estado profissional",edit.professional_address.state,v=>setAddress("professional_address","state",v))}
              </div><p style={{fontSize:12,color:"#64748b",marginBottom:0}}>O CPF é armazenado na ficha profissional quando ela existe. Para remover, deixe o campo CPF vazio e salve.</p></div>
              <button type="button" className="user-admin-action" style={{background:"#16834b",color:"#fff",borderColor:"#16834b"}} onClick={saveUser} disabled={busy}>{busy?"Salvando...":"Salvar alterações"}</button>
            </>}
            <div className="user-admin-section">
              <strong>Vínculos e histórico</strong><div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:"7px 12px",marginTop:10,fontSize:13}}>
                {Object.entries(impactLabels).map(([key,label])=><Fragment key={key}><span style={{color:"#475569"}}>{label}</span><strong>{Number(selected.impact?.[key]||0)}</strong></Fragment>)}
              </div><p style={{fontSize:12,color:"#64748b",marginBottom:0}}>Total de registros relacionados: {impactTotal}</p>
            </div>
            {!selected.is_admin&&<div className="user-admin-section" style={{display:"grid",gap:9}}>
              <strong style={{color:"#991b1b"}}>Acesso à plataforma</strong>
              {selected.is_banned?<p style={{fontSize:13,color:"#991b1b",margin:0,fontWeight:700}}>Este usuário está banido. O acesso está bloqueado e o histórico foi preservado.</p>:<>{!showBan?<button type="button" className="user-admin-action user-admin-danger" onClick={()=>setShowBan(true)}>Banir usuário</button>:<>
                <label className="user-admin-field">Motivo do banimento<textarea value={banReason} onChange={e=>setBanReason(e.target.value)} rows={3} style={fieldStyle}/></label>
                <label className="user-admin-field">Digite o e-mail do usuário para confirmar<input value={confirmEmail} onChange={e=>setConfirmEmail(e.target.value)} placeholder={selected.email} style={fieldStyle}/></label>
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" className="user-admin-action" onClick={()=>setShowBan(false)}>Cancelar</button><button type="button" className="user-admin-action user-admin-danger" disabled={busy||confirmEmail.trim().toLowerCase()!==selected.email.toLowerCase()} onClick={banUser}>Confirmar banimento</button></div>
              </>}</>}
              <div style={{borderTop:"1px solid #fee2e2",paddingTop:10,display:"grid",gap:8}}>
                <strong>Exclusão definitiva</strong>
                {!showDelete?<button type="button" className="user-admin-action" onClick={()=>setShowDelete(true)}>Excluir usuário</button>:<>
                  <p style={{fontSize:13,color:"#991b1b",margin:0}}>A conta será removida. Isso não cria bloqueio por e-mail ou CPF; a pessoa poderá se cadastrar novamente.</p>
                  <label className="user-admin-field">Digite o e-mail exato para confirmar<input value={confirmDeleteEmail} onChange={e=>setConfirmDeleteEmail(e.target.value)} placeholder={selected.email} style={fieldStyle}/></label>
                  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" className="user-admin-action" onClick={()=>setShowDelete(false)}>Cancelar</button><button type="button" className="user-admin-action user-admin-danger" disabled={busy||confirmDeleteEmail.trim().toLowerCase()!==selected.email.toLowerCase()} onClick={deleteUser}>Confirmar exclusão</button></div>
                </>}
              </div>
            </div>}
          </div>}
        </div>
      </div>
    </>}
  </section>;
}

function App() {
  useEffect(() => {
    const viewport = window.visualViewport
    const updateViewportHeight = () => {
      document.documentElement.style.setProperty('--keyboard-viewport-height', `${viewport?.height || window.innerHeight}px`)
    }
    const handleFieldFocus = event => {
      const field = event.target
      if (!(field instanceof HTMLElement) || !field.matches('input, textarea, select')) return
      if (!field.closest('.request-modal-client, .auth-modal')) return
      window.setTimeout(() => field.scrollIntoView({ block: 'nearest', behavior: 'instant' }), 120)
    }
    updateViewportHeight()
    viewport?.addEventListener('resize', updateViewportHeight)
    viewport?.addEventListener('scroll', updateViewportHeight)
    window.addEventListener('resize', updateViewportHeight)
    document.addEventListener('focusin', handleFieldFocus)
    return () => {
      viewport?.removeEventListener('resize', updateViewportHeight)
      viewport?.removeEventListener('scroll', updateViewportHeight)
      window.removeEventListener('resize', updateViewportHeight)
      document.removeEventListener('focusin', handleFieldFocus)
      document.documentElement.style.removeProperty('--keyboard-viewport-height')
    }
  }, [])
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [additionalProfessionalSelections, setAdditionalProfessionalSelections] = useState([])
  const [additionalCategoryMenuOpen, setAdditionalCategoryMenuOpen] = useState(false)
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false)
  const [experienceMenuOpen, setExperienceMenuOpen] = useState(false)
  // Links de teste podem abrir diretamente o fluxo profissional (?area=profissional).
  const [currentPage, setCurrentPage] = useState(() => {
    const query = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    if (query.has('code') || query.has('token_hash') || hash.has('access_token') || hash.has('error')) return 'auth-return'
    if (window.localStorage.getItem('servico-certo-client-auth-request-draft')) return 'client-request'
    return query.get('area') === 'profissional' ? 'professional-landing' : 'home'
  })
  const professionalEntryHandled = useRef(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authSessionReady, setAuthSessionReady] = useState(false)
  const [requestResumePending, setRequestResumePending] = useState(() => { const q = new URLSearchParams(window.location.search); return q.has('sc_resume_category') && q.has('sc_resume_services') })
  const [currentUserDisplayName, setCurrentUserDisplayName] = useState('')
  const [currentUserAccountLabel, setCurrentUserAccountLabel] = useState('')
  const [homeAccountMenuOpen, setHomeAccountMenuOpen] = useState(false)
  const initialAuthenticatedRouteHandled = useRef(false)
  const requestFlowActiveRef = useRef(Boolean(window.localStorage.getItem('servico-certo-client-auth-request-draft') || window.localStorage.getItem(REQUEST_MODAL_DRAFT_KEY) || (() => { const q = new URLSearchParams(window.location.search); return q.has('sc_resume_category') && q.has('sc_resume_services') })()))
  const currentPageRef = useRef(currentPage)
  currentPageRef.current = currentPage


  const [professionalAreaNotice, setProfessionalAreaNotice] = useState('')
  const [showClientAreaPrompt, setShowClientAreaPrompt] = useState(false)
  const [clientDetailsReturnPage, setClientDetailsReturnPage] = useState('client-portal')
  const [clientRequestSent, setClientRequestSent] = useState(false)
  const [adminExpandedRequestIds, setAdminExpandedRequestIds] = useState([])
  const [adminExpandedPhotoIds, setAdminExpandedPhotoIds] = useState([])
  const [adminRequests, setAdminRequests] = useState([])
  const [adminPhotoSubmissions, setAdminPhotoSubmissions] = useState([])
  const [selectedAdminRequestIds, setSelectedAdminRequestIds] = useState([])
  const [adminRequestView, setAdminRequestView] = useState('pending')
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminSuccess, setAdminSuccess] = useState('')
  const [pendingModeration, setPendingModeration] = useState(null)
  const [account, setAccount] = useState('client')
  const [authMode, setAuthMode] = useState(null)
  const [fullName, setFullName] = useState('')
  const [referralCode, setReferralCode] = useState(() => new URLSearchParams(window.location.search).get('indique')?.trim().toUpperCase() || '')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [signupEmailError, setSignupEmailError] = useState('')
  const [professionalSignupStep, setProfessionalSignupStep] = useState(0)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pendingVerification, setPendingVerification] = useState(false)
  const [pendingOtpPurpose, setPendingOtpPurpose] = useState('login')
  const [showOtpEntry, setShowOtpEntry] = useState(false)
  const [otp, setOtp] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [cpf, setCpf] = useState('')
  const [street, setStreet] = useState('')
  const [addressNumber, setAddressNumber] = useState('')
  const [addressComplement, setAddressComplement] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [clientSignupCity, setClientSignupCity] = useState('')
  const [clientSignupState, setClientSignupState] = useState('')
  const [clientSignupCepVerified, setClientSignupCepVerified] = useState(false)
  const [professionalCepVerified, setProfessionalCepVerified] = useState(false)
  const [professionalRadiusKm, setProfessionalRadiusKm] = useState(10)
  const [clientSignupCepError, setClientSignupCepError] = useState('')
  const clientSignupCepLookupSequence = useRef(0)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [avatarPreview, setAvatarPreview] = useState('')
  const [age, setAge] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [professionalNeighborhoodId, setProfessionalNeighborhoodId] = useState(null)
  const [professionalNeighborhoodSuggestions, setProfessionalNeighborhoodSuggestions] = useState([])
  const [services, setServices] = useState(defaultServices)
  const [servicesReady, setServicesReady] = useState(false)
  const [bio, setBio] = useState('')
  const [yearsExperience, setYearsExperience] = useState('')
  const [avatarFile, setAvatarFile] = useState(null)
  const [portfolioFiles, setPortfolioFiles] = useState([])
  const [certificateFiles, setCertificateFiles] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [requestOpen, setRequestOpen] = useState(false)
  const [requestStep, setRequestStep] = useState('email')
  const [requestEmailChecking, setRequestEmailChecking] = useState(false)
  const [requestCategory, setRequestCategory] = useState('')
  const [expandedCategory, setExpandedCategory] = useState('')
  const [requestCategoryExpanded, setRequestCategoryExpanded] = useState(false)
  const [requestSelectionConfirmed, setRequestSelectionConfirmed] = useState(false)
  const [requestDescription, setRequestDescription] = useState('')
  const [requestSelectedServices, setRequestSelectedServices] = useState([])
  const [professionalSelectedServices, setProfessionalSelectedServices] = useState([])
  const [requestName, setRequestName] = useState('')
  const [requestEmail, setRequestEmail] = useState('')
  const [requestTermsAccepted, setRequestTermsAccepted] = useState(false)
  const [requestPhone, setRequestPhone] = useState('')
  const [requestAddress, setRequestAddress] = useState('')
  const [requestStreet, setRequestStreet] = useState('')
  const [requestAddressNumber, setRequestAddressNumber] = useState('')
  const [requestAddressComplement, setRequestAddressComplement] = useState('')
  const [requestNeighborhoodId, setRequestNeighborhoodId] = useState(null)
  const [requestCep, setRequestCep] = useState('')
  const [requestCepResult, setRequestCepResult] = useState(null)
  const [requestCepLoading, setRequestCepLoading] = useState(false)
  const [requestCepError, setRequestCepError] = useState('')
  const [neighborhoods, setNeighborhoods] = useState([])
  const [validAreaCodes] = useState(BRAZIL_AREA_CODES)
  const [phoneNumberRules] = useState(BRAZIL_PHONE_RULES)

  const professionalSignupDraftHydrated = useRef(false)
  useEffect(() => {
    if (!servicesReady || professionalSignupDraftHydrated.current) return
    try {
      const rawDraft = sessionStorage.getItem('servico-certo-professional-signup-draft')
      if (rawDraft) {
        const draft = JSON.parse(rawDraft)
        const restoredCategory = services.find(item => Number(item.id) === Number(draft.selectedCategoryId)) || null
        setAccount(['professional', 'both'].includes(draft.account) ? draft.account : 'professional')
        setAuthMode('signup')
        setCurrentPage('home')
        setProfessionalSignupStep(Math.min(6, Math.max(0, Number(draft.professionalSignupStep) || 0)))
        setFullName(draft.fullName || '')
        setPhone(draft.phone || '')
        setEmail(draft.email || '')
        setBirthDate(draft.birthDate || '')
        setCpf(draft.cpf || '')
        setStreet(draft.street || '')
        setAddressNumber(draft.addressNumber || '')
        setAddressComplement(draft.addressComplement || '')
        setPostalCode(draft.postalCode || '')
        setClientSignupCity(draft.clientSignupCity || '')
        setClientSignupState(draft.clientSignupState || '')
        setProfessionalCepVerified(Boolean(draft.professionalCepVerified))
        setProfessionalRadiusKm(Number(draft.professionalRadiusKm) || 10)
        setNeighborhood(draft.neighborhood || '')
        setProfessionalNeighborhoodId(draft.professionalNeighborhoodId || null)
        setTermsAccepted(Boolean(draft.termsAccepted))
        setYearsExperience(draft.yearsExperience || '')
        setProfessionalSelectedServices(Array.isArray(draft.professionalSelectedServices) ? draft.professionalSelectedServices : [])
        setSelectedCategory(restoredCategory)
        setAdditionalProfessionalSelections((Array.isArray(draft.additionalProfessionalSelections) ? draft.additionalProfessionalSelections : []).map(item => ({
          category: services.find(service => Number(service.id) === Number(item.categoryId)),
          selectedServices: Array.isArray(item.selectedServices) ? item.selectedServices : [],
          yearsExperience: item.yearsExperience || '',
        })).filter(item => item.category))
        setMessage('')
        setMessageType('')
      }
    } catch (error) {
      console.warn('Não foi possível recuperar o rascunho do cadastro profissional.', error)
      sessionStorage.removeItem('servico-certo-professional-signup-draft')
    } finally {
      professionalSignupDraftHydrated.current = true
    }
  }, [services, servicesReady])
  useEffect(() => {
    if (!professionalSignupDraftHydrated.current || authMode !== 'signup' || !['professional', 'both'].includes(account) || pendingVerification) return
    try {
      sessionStorage.setItem('servico-certo-professional-signup-draft', JSON.stringify({
        account, professionalSignupStep, fullName, phone, email, birthDate, cpf,
        street, addressNumber, addressComplement, postalCode, clientSignupCity,
        clientSignupState, professionalCepVerified, professionalRadiusKm, neighborhood,
        professionalNeighborhoodId, termsAccepted, yearsExperience,
        professionalSelectedServices, selectedCategoryId: selectedCategory?.id || null,
        additionalProfessionalSelections: additionalProfessionalSelections.map(item => ({
          categoryId: item.category?.id, selectedServices: item.selectedServices,
          yearsExperience: item.yearsExperience,
        })),
      }))
    } catch (error) {
      console.warn('Não foi possível salvar o progresso do cadastro profissional nesta aba.', error)
    }
  }, [authMode, account, professionalSignupStep, fullName, phone, email, birthDate, cpf, street, addressNumber, addressComplement, postalCode, clientSignupCity, clientSignupState, professionalCepVerified, professionalRadiusKm, neighborhood, professionalNeighborhoodId, termsAccepted, yearsExperience, professionalSelectedServices, selectedCategory, additionalProfessionalSelections, pendingVerification])
  const [requestPhoneError, setRequestPhoneError] = useState('')
  const [requestLocationSuggestions, setRequestLocationSuggestions] = useState([])
  const [requestPhotos, setRequestPhotos] = useState([])
  const [requestWantsPhotos, setRequestWantsPhotos] = useState('')
  const [requestCameraOpen, setRequestCameraOpen] = useState(false)
  const [requestCameraReady, setRequestCameraReady] = useState(false)
  const [requestCameraError, setRequestCameraError] = useState('')
  const requestCameraVideoRef = useRef(null)
  const requestCameraStreamRef = useRef(null)
  const requestModalDraftHydrated = useRef(false)
  const [requestCode, setRequestCode] = useState('')
  const [requestBusy, setRequestBusy] = useState(false)
  const [requestNotice, setRequestNotice] = useState('')
  const [clientRequest, setClientRequest] = useState(null)


  // A câmera é aberta dentro da própria página. O input file com capture
  // encaminhava o usuário ao aplicativo externo da câmera no Android; ao
  // retornar, o navegador podia recriar a aba e desmontar o formulário.
  useEffect(() => {
    if (!requestCameraOpen) return
    let cancelled = false
    let stream = null
    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Este navegador não permite abrir a câmera dentro da página. Abra o Serviço Certo no Chrome atualizado e permita o acesso à câmera.')
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ zoom: 1 }] },
        })
        const videoTrack = stream.getVideoTracks()[0]
        const zoomCapabilities = videoTrack?.getCapabilities?.()
        if (zoomCapabilities && 'zoom' in zoomCapabilities) {
          const zoom = Math.min(Math.max(1, zoomCapabilities.zoom.min ?? 1), zoomCapabilities.zoom.max ?? 1)
          await videoTrack.applyConstraints({ advanced: [{ zoom }] }).catch(() => {})
        }
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop())
          return
        }
        requestCameraStreamRef.current = stream
        setRequestCameraReady(true)
        if (requestCameraVideoRef.current) {
          requestCameraVideoRef.current.srcObject = stream
          await requestCameraVideoRef.current.play().catch(() => {})
        }
      } catch (error) {
        if (!cancelled) setRequestCameraError(error?.name === 'NotAllowedError'
          ? 'Permita o acesso à câmera nas configurações do navegador e tente novamente.'
          : error?.message || 'Não foi possível abrir a câmera. Verifique a permissão do navegador.')
      }
    }
    startCamera()
    return () => {
      cancelled = true
      const activeStream = stream || requestCameraStreamRef.current
      setRequestCameraReady(false)
      activeStream?.getTracks().forEach(track => track.stop())
      if (requestCameraStreamRef.current === activeStream) requestCameraStreamRef.current = null
      if (requestCameraVideoRef.current) requestCameraVideoRef.current.srcObject = null
    }
  }, [requestCameraOpen])

  useEffect(() => {
    let active = true
    const restoreRequestModalDraft = async () => {
      try {
        const raw = window.localStorage.getItem(REQUEST_MODAL_DRAFT_KEY)
        if (!raw) { requestModalDraftHydrated.current = true; return }
        const draft = JSON.parse(raw)
        if (!draft || typeof draft !== 'object' || !draft.category) { requestModalDraftHydrated.current = true; return }
        const photos = await loadPendingRequestPhotos(REQUEST_MODAL_PHOTOS_KEY).catch(() => [])
        if (!active) return
        setRequestCategory(draft.category || '')
        setRequestSelectedServices(Array.isArray(draft.selectedServices) ? draft.selectedServices : [])
        setRequestSelectionConfirmed(Boolean(draft.selectionConfirmed))
        setRequestDescription(draft.description || '')
        setRequestEmail(draft.email || '')
        setRequestName(draft.name || '')
        setRequestPhone(draft.phone || '')
        setRequestCep(draft.cep || '')
        setRequestCepResult(draft.cepResult || null)
        setRequestStreet(draft.street || '')
        setRequestAddress(draft.address || '')
        setRequestAddressNumber(draft.addressNumber || '')
        setRequestAddressComplement(draft.addressComplement || '')
        setRequestNeighborhoodId(draft.neighborhoodId || null)
        setRequestPhotos(Array.isArray(photos) ? photos : [])
        setRequestWantsPhotos(photos?.length ? 'yes' : '')
        setRequestTermsAccepted(false)
        setRequestStep(isAuthenticated ? 'details' : (draft.step || 'details'))
        setRequestOpen(true)
        setExpandedCategory('')
        requestFlowActiveRef.current = true
        setCurrentPage('home')
      } catch (error) {
        console.warn('Não foi possível restaurar o formulário da solicitação:', error)
      } finally {
        if (active) requestModalDraftHydrated.current = true
      }
    }
    restoreRequestModalDraft()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!requestModalDraftHydrated.current || !requestOpen || !requestCategory) return
    const draft = {
      category: requestCategory,
      selectedServices: requestSelectedServices,
      selectionConfirmed: requestSelectionConfirmed,
      description: requestDescription,
      email: requestEmail,
      name: requestName,
      phone: requestPhone,
      cep: requestCep,
      cepResult: requestCepResult,
      street: requestStreet,
      address: requestAddress,
      addressNumber: requestAddressNumber,
      addressComplement: requestAddressComplement,
      neighborhoodId: requestNeighborhoodId,
      step: requestStep,
      savedAt: Date.now(),
    }
    try { window.localStorage.setItem(REQUEST_MODAL_DRAFT_KEY, JSON.stringify(draft)) }
    catch (error) { console.warn('Não foi possível salvar os dados temporários da solicitação:', error) }
  }, [requestOpen, requestCategory, requestSelectedServices, requestSelectionConfirmed, requestDescription, requestEmail, requestName, requestPhone, requestCep, requestCepResult, requestStreet, requestAddress, requestAddressNumber, requestAddressComplement, requestNeighborhoodId, requestStep]) 

  const requestPhotoPickerActiveRef = useRef(false)
  const requestPhotoPickerReturnGuardRef = useRef(false)
  const requestPhotoPickerGuardTimerRef = useRef(null)
  const armRequestPhotoPickerReturnGuard = () => {
    requestPhotoPickerActiveRef.current = false
    requestPhotoPickerReturnGuardRef.current = true
    if (requestPhotoPickerGuardTimerRef.current) window.clearTimeout(requestPhotoPickerGuardTimerRef.current)
    requestPhotoPickerGuardTimerRef.current = window.setTimeout(() => { requestPhotoPickerReturnGuardRef.current = false; requestPhotoPickerGuardTimerRef.current = null }, 2500)
  }
  const skipAppHistoryRef = useRef(false)
  const lastAppHistoryRef = useRef(null)
  const appHistorySnapshot = () => ({
    __scApp: true,
    currentPage,
    authMode,
    requestOpen,
    requestStep,
    selectedCategory,
  })
  useEffect(() => {
    const initialSnapshot = appHistorySnapshot()
    lastAppHistoryRef.current = JSON.stringify(initialSnapshot)
    const initialState = { ...(window.history.state || {}), ...initialSnapshot }
    window.history.replaceState(initialState, '', window.location.href)
    const handleAppPop = event => {
      // Enquanto o formulário de solicitação estiver ativo, o retorno do seletor nativo
      // de arquivos no Android não pode restaurar uma tela anterior do histórico.
      if (requestPhotoPickerActiveRef.current || requestFlowActiveRef.current) return
      if (requestPhotoPickerReturnGuardRef.current) { requestPhotoPickerReturnGuardRef.current = false; if (requestPhotoPickerGuardTimerRef.current) window.clearTimeout(requestPhotoPickerGuardTimerRef.current); requestPhotoPickerGuardTimerRef.current = null; return }
      const state = event.state
      if (!state?.__scApp) return
      const targetSnapshot = { __scApp: true, currentPage: state.currentPage || 'home', authMode: state.authMode ?? null, requestOpen: Boolean(state.requestOpen), requestStep: state.requestStep || 'details', selectedCategory: state.selectedCategory ?? null }
      const targetSerialized = JSON.stringify(targetSnapshot)
      if (lastAppHistoryRef.current !== targetSerialized) skipAppHistoryRef.current = true
      lastAppHistoryRef.current = targetSerialized
      setCurrentPage(state.currentPage || 'home')
      setAuthMode(state.authMode ?? null)
      setRequestOpen(Boolean(state.requestOpen))
      setRequestStep(state.requestStep || 'details')
      setSelectedCategory(state.selectedCategory ?? null)
      setMessage('')
      setMessageType('')
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', handleAppPop)
    return () => window.removeEventListener('popstate', handleAppPop)
  }, [])
  useEffect(() => {
    if (skipAppHistoryRef.current) {
      skipAppHistoryRef.current = false
      return
    }
    if (requestPhotoPickerActiveRef.current || requestPhotoPickerReturnGuardRef.current) return
    const snapshot = appHistorySnapshot()
    const serialized = JSON.stringify(snapshot)
    if (lastAppHistoryRef.current === serialized) return
    lastAppHistoryRef.current = serialized
    window.history.pushState(
      { ...(window.history.state || {}), ...snapshot },
      '',
      window.location.href
    )
  }, [currentPage, authMode, requestOpen, requestStep, selectedCategory])

  function openRequestCameraCapture() {
    if (requestPhotos.length >= 5) {
      setRequestNotice('Você já anexou o máximo de 5 fotos.')
      return
    }
    setRequestCameraError('')
    setRequestCameraOpen(true)
  }

  async function captureRequestCameraPhoto() {
    const video = requestCameraVideoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setRequestCameraError('A câmera ainda está iniciando. Aguarde um instante e tente novamente.')
      return
    }
    const maxDimension = 1920
    const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const context = canvas.getContext('2d')
    if (!context) {
      setRequestCameraError('Não foi possível preparar a foto. Tente novamente.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88))
    if (!blob) {
      setRequestCameraError('Não foi possível gerar a foto. Tente novamente.')
      return
    }
    if (blob.size > 5 * 1024 * 1024) {
      setRequestCameraError('A foto ficou maior que 5 MB. Aproxime-se um pouco e tente novamente.')
      return
    }
    const file = new File([blob], `servico-certo-${Date.now()}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
    setRequestCameraOpen(false)
    handleRequestPhotoSelection({ target: { files: [file], value: '' } })
  }

  function handleRequestPhotoSelection(event) {
    const input = event.target
    armRequestPhotoPickerReturnGuard()
    const files = Array.from(input.files || [])
    if (!files.length) { input.value = ''; return }
    if (requestPhotos.length + files.length > 5) {
      setRequestNotice('Você pode anexar no máximo 5 fotos.')
      input.value = ''
      return
    }
    const invalid = files.find(file => !getRequestPhotoMimeType(file) || file.size > 5 * 1024 * 1024)
    if (invalid) {
      setRequestNotice('Cada foto deve ser JPG, PNG, WebP ou HEIC/HEIF de até 5 MB.')
      input.value = ''
      return
    }

    // Atualiza a interface imediatamente ao retornar da câmera/galeria.
    // A persistência local ocorre em segundo plano e nunca bloqueia o fluxo do formulário.
    const nextPhotos = [...requestPhotos, ...files]
    setRequestPhotos(nextPhotos)
    setRequestWantsPhotos('yes')
    setRequestNotice('')

    const snapshot = {
      category: requestCategory, selectedServices: requestSelectedServices,
      selectionConfirmed: requestSelectionConfirmed, description: requestDescription,
      email: requestEmail, name: requestName, phone: requestPhone, cep: requestCep,
      cepResult: requestCepResult, street: requestStreet, address: requestAddress,
      addressNumber: requestAddressNumber, addressComplement: requestAddressComplement,
      neighborhoodId: requestNeighborhoodId, step: requestStep, savedAt: Date.now(),
    }
    Promise.all([
      savePendingRequestPhotos(REQUEST_MODAL_PHOTOS_KEY, nextPhotos),
      Promise.resolve().then(() => window.localStorage.setItem(REQUEST_MODAL_DRAFT_KEY, JSON.stringify(snapshot))),
    ]).catch(error => {
      console.error('Não foi possível persistir o rascunho da foto em segundo plano:', error)
      setRequestNotice('A foto foi anexada. Evite fechar esta tela até enviar a solicitação.')
    }).finally(() => {
      input.value = ''
      requestPhotoPickerActiveRef.current = false
    })
  }

  function cancelRequestPhotoPicker() {
    armRequestPhotoPickerReturnGuard()
  }

  function removeRequestPhoto(index) {
    const next = requestPhotos.filter((_, photoIndex) => photoIndex !== index)
    setRequestPhotos(next)
    savePendingRequestPhotos(REQUEST_MODAL_PHOTOS_KEY, next).catch(error => console.warn('Não foi possível atualizar as fotos temporárias:', error))
    setRequestWantsPhotos(next.length ? 'yes' : '')
  }

  async function persistPendingServiceRequest(user, draft) {
    await cacheCepCoordinates(draft.postalCode)
    if (!user?.id || !draft?.submissionKey || !draft?.categoryId || !draft?.postalCode || !draft?.city || !draft?.state) {
      throw new Error('Os dados do pedido estão incompletos. Mantenha esta tela aberta e tente novamente.')
    }

    // Garante que os dados informados na solicitação também sejam gravados
    // no cadastro privado do cliente, inclusive quando o e-mail já existia
    // e o Supabase não atualizou o user_metadata no novo envio do magic link.
    if (draft.street && draft.addressNumber) {
      const { data: ownDetails, error: detailsError } = await supabase.rpc('client_get_own_details')
      if (detailsError) throw detailsError
      const saved = Array.isArray(ownDetails) ? ownDetails[0] : ownDetails
      if (!saved?.postal_code || !saved?.street || !saved?.address_number) {
        const { error: saveDetailsError } = await supabase.rpc('client_update_own_details', {
          p_full_name: saved?.full_name || draft.name || '',
          p_phone: saved?.phone || String(draft.phone || '').replace(/\D/g, ''),
          p_postal_code: saved?.postal_code || String(draft.postalCode).replace(/\D/g, ''),
          p_city: saved?.city || draft.city || 'São Paulo',
          p_state: saved?.state || draft.state || 'SP',
          p_street: saved?.street || draft.street,
          p_address_number: saved?.address_number || draft.addressNumber,
          p_address_complement: saved?.address_complement || draft.addressComplement || null,
          p_neighborhood: saved?.neighborhood || draft.neighborhood || draft.location || null,
        })
        if (saveDetailsError) throw new Error('A solicitação foi confirmada, mas não conseguimos salvar seus dados cadastrais: ' + saveDetailsError.message)
      }
    }

    const pendingPhotos = await loadPendingRequestPhotos(draft.submissionKey)
    if (pendingPhotos.length > 5) throw new Error('O limite é de 5 fotos por solicitação.')
    const photoPaths = []
    for (let index = 0; index < pendingPhotos.length; index += 1) {
      // O fluxo iniciado antes da confirmação do e-mail também precisa entregar
      // à moderação a mesma imagem JPEG reduzida usada no envio autenticado.
      const file = await compressRequestPhotoForModeration(pendingPhotos[index])
      const photoMime = getRequestPhotoMimeType(file)
      if (!photoMime || file.size > 5 * 1024 * 1024) throw new Error('Cada foto deve ser JPG, PNG, WebP ou HEIC/HEIF de até 5 MB.')
      const safeName = file.name.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80)
      const path = user.id + '/' + draft.submissionKey + '/' + index + '-' + safeName
      const { error: uploadError } = await supabase.storage.from('service-request-photos').upload(path, file, { upsert: true, contentType: photoMime })
      if (uploadError) throw new Error('Não foi possível anexar a foto ' + file.name + ': ' + uploadError.message)
      photoPaths.push(path)
    }
    const { data: requestId, error } = await supabase.rpc('create_service_request', {
      p_submission_key: draft.submissionKey,
      p_category_id: Number(draft.categoryId),
      p_neighborhood_id: null,
      p_title: draft.category + ' — ' + draft.location,
      p_description: draft.description?.trim() || 'Sem descrição adicional.',
      p_client_name: draft.name,
      p_client_phone: draft.phone,
      p_photo_paths: photoPaths,
      p_service_option_ids: draft.serviceOptionIds || [],
    })
    if (error) throw error
    if (!requestId) throw new Error('O banco não confirmou a gravação do pedido.')

    // O pedido só é concluído no portal depois que a mesma Edge Function
    // usada pelo fluxo autenticado terminar a análise inicial.
    // Em caso de falha, a própria função mantém o pedido privado para revisão humana.
    try {
      const { data: moderationData, error: moderationError } = await supabase.functions.invoke('moderate-service-request', {
        body: { request_id: requestId, mode: 'request' },
      })
      if (moderationError || moderationData?.error) {
        console.warn('[Serviço Certo] A moderação inicial não concluiu; o pedido permanece privado para revisão humana:', moderationError || moderationData.error)
      }
    } catch (moderationError) {
      console.warn('[Serviço Certo] Falha ao chamar a moderação inicial; o pedido permanece privado para revisão humana:', moderationError)
    }

    const completedDraft = { ...draft, requestId, status: (!draft.description?.trim() && photoPaths.length === 0) ? 'open' : 'pending_review' }
    setClientRequest(completedDraft)
    localStorage.removeItem('servico-certo-pending-request')
    localStorage.removeItem(REQUEST_MODAL_DRAFT_KEY)
    await deletePendingRequestPhotos(REQUEST_MODAL_PHOTOS_KEY)
    await deletePendingRequestPhotos(draft.submissionKey)
    setRequestPhotos([])
    setRequestStep('complete')
    setRequestNotice('')
    setRequestOpen(false)
    setCurrentPage('client-portal')
    window.scrollTo(0, 0)
    window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
    return completedDraft
  }

  useEffect(() => {
    let active = true
    const processingUsers = new Set()
    // Uma sessão já existente não significa que o usuário pediu para abrir o portal.
    // Só navegamos automaticamente após um retorno de autenticação ou SIGNED_IN.
    const isAuthCallback = currentPage === 'auth-return'
    const callbackQuery = new URLSearchParams(window.location.search)
    const callbackHasRequestResume = callbackQuery.has('sc_resume_category') && callbackQuery.has('sc_resume_services')
    if (callbackHasRequestResume) requestFlowActiveRef.current = true
    function restoreRequestAfterMagicLink(user) {
      try {
        // O contexto que abriu o magic link pode ser outro navegador/aba.
        // Por isso, a seleção também viaja no redirect do link (sem dados pessoais).
        const callbackUrl = new URL(window.location.href)
        const urlCategory = callbackUrl.searchParams.get('sc_resume_category')
        const urlServices = callbackUrl.searchParams.get('sc_resume_services')
        let rawResume = window.localStorage.getItem('servico-certo-resume-request')
        if (!rawResume && urlCategory && urlServices) {
          rawResume = JSON.stringify({ category: urlCategory, selectedServices: JSON.parse(urlServices), selectionConfirmed: true })
        }
        if (!rawResume) return false
        const resume = JSON.parse(rawResume)
        if (!resume?.category || !Array.isArray(resume.selectedServices)) return false
        requestFlowActiveRef.current = true
        setRequestCategory(resume.category)
        setRequestSelectedServices(resume.selectedServices.filter(item => typeof item === 'string'))
        // Retorna exatamente à etapa de seleção de categoria e serviços, antes do e-mail.
        setRequestSelectionConfirmed(false)
        setRequestEmail(user?.email || '')
        setRequestStep('details')
        setRequestNotice('')
        setRequestCategoryExpanded(false)
        setExpandedCategory('')
        setRequestOpen(true)
        setRequestResumePending(false)
        setAuthMode(null)
        setCurrentPage('home')
        window.localStorage.removeItem('servico-certo-resume-request')
        callbackUrl.searchParams.delete('sc_resume_category')
        callbackUrl.searchParams.delete('sc_resume_services')
        window.history.replaceState({}, document.title, callbackUrl.pathname + callbackUrl.search + callbackUrl.hash)
        window.scrollTo(0, 0)
        return true
      } catch (error) {
        console.warn('Não foi possível recuperar a seleção da solicitação após o acesso.', error)
        return false
      }
    }
    async function finishMagicLinkRequest(session, shouldNavigate = false) {
      const user = session?.user
      if (!active || !user?.id || processingUsers.has(user.id)) return
      processingUsers.add(user.id)
      try {
        const rawDraft = localStorage.getItem('servico-certo-pending-request')
        if (rawDraft) {
          let draft = null
          try { draft = JSON.parse(rawDraft) } catch (parseError) {
            console.warn('Rascunho local inválido; tentando recuperar solicitações pelo e-mail confirmado.')
          }
          if (draft?.email?.toLowerCase() === user.email?.toLowerCase()) {
            try {
              // Primeiro tenta concluir o rascunho associado a esta sessão.
              // Se estiver desatualizado, a recuperação pelo banco ainda deve ocorrer.
              await persistPendingServiceRequest(user, draft)
            } catch (draftError) {
              console.warn('Não foi possível concluir o rascunho local; continuando a recuperação pelo banco.', draftError)
            }
          }
        }

        const signupMeta = user.user_metadata || {}
        // A associação de solicitações pendentes pertence ao fluxo do cliente.
        // Não deve impedir a entrada de um profissional recém-cadastrado.
        if (['client', 'both'].includes(signupMeta.account_type)) {
          const { error: claimError } = await supabase.rpc('claim_my_pending_service_requests')
          if (claimError) throw claimError
        }
        // Novos cadastros de cliente guardam o endereço no metadata até a confirmação
        // do magic link. Persiste os dados privados somente se ainda não houver endereço.
        if (signupMeta.account_type === 'client' && signupMeta.postal_code && signupMeta.street && signupMeta.address_number) {
          await cacheCepCoordinates(signupMeta.postal_code)
          const { data: ownDetails, error: detailsError } = await supabase.rpc('client_get_own_details')
          if (detailsError) throw detailsError
          const savedDetails = Array.isArray(ownDetails) ? ownDetails[0] : ownDetails
          if (!savedDetails?.postal_code) {
            const { error: saveAddressError } = await supabase.rpc('client_update_own_details', {
              p_full_name: signupMeta.full_name || '',
              p_phone: signupMeta.phone || '',
              p_postal_code: signupMeta.postal_code,
              p_city: signupMeta.city || 'São Paulo',
              p_state: signupMeta.state || 'SP',
              p_street: signupMeta.street,
              p_address_number: signupMeta.address_number,
              p_address_complement: signupMeta.address_complement || null,
              p_neighborhood: signupMeta.neighborhood || null,
            })
            if (saveAddressError) throw saveAddressError
          }
        }

        // Dados cadastrais do profissional ficam em tabela privada; nunca em perfis públicos.
        const professionalMeta = user.user_metadata || {}
        if (['professional', 'both'].includes(professionalMeta.account_type)
          && professionalMeta.cpf && professionalMeta.birth_date
          && professionalMeta.street && professionalMeta.address_number && professionalMeta.postal_code) {
          try { await cacheCepCoordinates(professionalMeta.postal_code) } catch (geoError) {
            console.warn('Não foi possível atualizar a geolocalização do CEP; a gravação dos dados privados continuará.', geoError)
          }
          const { data: privateProfile, error: privateReadError } = await supabase
            .from('professional_private_profiles')
            .select('user_id')
            .eq('user_id', user.id)
            .maybeSingle()
          if (privateReadError) throw privateReadError
          if (!privateProfile) {
            const { error: privateInsertError } = await supabase
              .from('professional_private_profiles')
              .insert({
                user_id: user.id,
                cpf: String(professionalMeta.cpf).replace(/\D/g, ''),
                birth_date: professionalMeta.birth_date,
                street: professionalMeta.street,
                street_number: professionalMeta.address_number,
                address_complement: professionalMeta.address_complement || null,
                postal_code: String(professionalMeta.postal_code).replace(/\D/g, ''),
                city: professionalMeta.city || 'São Paulo',
                state: professionalMeta.state || 'SP',
                service_radius_km: Math.min(25, Math.max(1, Number(professionalMeta.service_radius_km || 10))),
              })
            if (privateInsertError) throw privateInsertError
          } else {
            const { error: radiusUpdateError } = await supabase
              .from('professional_private_profiles')
              .update({ service_radius_km: Math.min(25, Math.max(1, Number(professionalMeta.service_radius_km || 10))) })
              .eq('user_id', user.id)
            if (radiusUpdateError) throw radiusUpdateError
          }
        }
        await persistProfessionalSignupServices(user)

        // O tipo da conta já vem no metadata da sessão. Usamos esse dado primeiro
        // para evitar bloquear o retorno quando o SELECT de profiles estiver sem GRANT.
        let accountType = user.user_metadata?.account_type || null
        if (!accountType) {
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('account_type')
            .eq('id', user.id)
            .maybeSingle()
          if (profileError) throw profileError
          accountType = profile?.account_type || null
        }
        // A recuperação da sessão durante uma visita normal apenas restaura dados.
        // Não deve tirar o usuário da home automaticamente.
        if (!shouldNavigate) return

        const intendedArea = window.localStorage.getItem('servico-certo-auth-intended-area')
        if (active && intendedArea === 'professional') {
          window.localStorage.removeItem('servico-certo-auth-intended-area')
          setAuthMode(null)
          setPendingVerification(false)
          await startProfessionalArea()
          window.scrollTo(0, 0)
        } else if (active && (accountType === 'client' || accountType === 'both')) {
          setAuthMode(null)
          setPendingVerification(false)
          // Se o acesso foi iniciado durante uma solicitação, retoma a etapa
          // seguinte à seleção sem criar nem reenviar uma solicitação.
          const resumedRequest = restoreRequestAfterMagicLink(user)
          if (!resumedRequest) {
            setRequestOpen(false)
            setRequestSelectionConfirmed(false)
            setRequestCategory('')
            setRequestSelectedServices([])
            setRequestEmail('')
            setRequestName('')
            setRequestPhone('')
            setRequestCep('')
            setRequestCepResult(null)
            setRequestAddressNumber('')
            setRequestAddressComplement('')
            setRequestStep('email')
            setRequestNotice('')
            setCurrentPage('client-portal')
            window.scrollTo(0, 0)
          }
        } else if (active) {
          // Nunca deixar a tela intermediária girando indefinidamente.
          setCurrentPage('home')
          setAuthMode('login')
          showMessage('Seu acesso foi confirmado, mas não conseguimos identificar o tipo da conta. Entre novamente ou fale com o suporte.', 'error')
        }
      } catch (error) {
        console.error('Não foi possível concluir a solicitação após autenticação:', error)
        if (active && shouldNavigate) {
          const accountType = user.user_metadata?.account_type
          const intendedArea = window.localStorage.getItem('servico-certo-auth-intended-area')
          if (intendedArea === 'professional') {
            window.localStorage.removeItem('servico-certo-auth-intended-area')
            setAuthMode(null)
            setPendingVerification(false)
            await startProfessionalArea()
          } else if (accountType === 'professional') {
            // A confirmação do e-mail já autenticou o profissional.
            // Falhas em tarefas auxiliares não devem mandá-lo de volta ao login.
            setAuthMode(null)
            setPendingVerification(false)
            await startProfessionalArea()
            window.scrollTo(0, 0)
          } else if (accountType === 'client' || accountType === 'both') {
            // Mantém o fluxo de retomada mesmo quando uma tarefa auxiliar falha.
            setAuthMode(null)
            setPendingVerification(false)
            if (!restoreRequestAfterMagicLink(user)) {
              setRequestResumePending(false)
              setCurrentPage('client-portal')
              window.scrollTo(0, 0)
            }
          } else {
            setCurrentPage('home')
            setAuthMode('login')
            showMessage('Seu acesso foi confirmado, mas houve uma falha ao concluir a entrada. Tente entrar novamente.', 'error')
          }
        }
      } finally {
        processingUsers.delete(user.id)
      }
    }
    supabase.auth.getSession().then(({ data: { session } }) => finishMagicLinkRequest(session, isAuthCallback))
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'INITIAL_SESSION' && event !== 'SIGNED_IN') return
      const shouldNavigate = event === 'SIGNED_IN' || isAuthCallback
      window.setTimeout(() => finishMagicLinkRequest(session, shouldNavigate), 0)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      setIsAuthenticated(Boolean(data.session?.user))
      setAuthSessionReady(true)
    })
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return
      setIsAuthenticated(Boolean(session?.user))
      setAuthSessionReady(true)
    })
    return () => { alive = false; authListener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!authSessionReady || !isAuthenticated || initialAuthenticatedRouteHandled.current) return
    initialAuthenticatedRouteHandled.current = true
    let active = true
    async function routeAuthenticatedUser() {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser()
        if (authError) throw authError
        const user = authData?.user
        if (!user?.id || !active) return
        const [{ data: profile, error: profileError }, { data: adminAccess, error: adminError }] = await Promise.all([
          supabase.from('profiles').select('full_name, account_type').eq('id', user.id).maybeSingle(),
          supabase.rpc('is_current_user_admin'),
        ])
        if (!active) return
        if (profileError) throw profileError
        const displayName = String(profile?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || user.email || 'Usuário').trim()
        setCurrentUserDisplayName(displayName)
        if (!adminError && adminAccess === true) {
          setCurrentUserAccountLabel('administrador')
          setCurrentPage('admin')
          return
        }
        const query = new URLSearchParams(window.location.search)
        const intendedArea = window.localStorage.getItem('servico-certo-auth-intended-area')
        const accountType = profile?.account_type || user.user_metadata?.account_type
        const { data: professionalProfile, error: professionalProfileError } = await supabase.from('professional_private_profiles').select('user_id').eq('user_id', user.id).maybeSingle()
        if (professionalProfileError) console.warn('Não foi possível verificar o perfil profissional:', professionalProfileError)
        if (!active) return
        const isProfessional = accountType === 'professional' || Boolean(professionalProfile?.user_id)
        const directProfessionalEntry = query.get('area') === 'profissional'
        const openProfessional = directProfessionalEntry || intendedArea === 'professional' || (isProfessional && accountType !== 'both')
        if (openProfessional) {
          setCurrentUserAccountLabel('profissional')
          if (directProfessionalEntry) return
          window.localStorage.removeItem('servico-certo-auth-intended-area')
          await startProfessionalArea()
        } else {
          setCurrentUserAccountLabel('cliente')
          // Não deixe a inicialização tardia da sessão interromper uma solicitação
          // que o cliente já retomou ou abriu enquanto as consultas terminavam.
          if (requestFlowActiveRef.current || (query.has('sc_resume_category') && query.has('sc_resume_services')) || !['home', 'auth-return'].includes(currentPageRef.current)) return
          setCurrentPage('client-portal')
          setAuthMode(null)
          window.scrollTo(0, 0)
        }
      } catch (error) {
        console.error('Não foi possível direcionar a conta autenticada:', error)
      }
    }
    routeAuthenticatedUser()
    return () => { active = false }
  }, [authSessionReady, isAuthenticated])

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    if (query.get('area') !== 'profissional' || !authSessionReady || professionalEntryHandled.current) return
    professionalEntryHandled.current = true
    window.localStorage.setItem('servico-certo-auth-intended-area', 'professional')
    if (isAuthenticated) {
      startProfessionalArea()
    } else {
      setCurrentPage('professional-landing')
      openAuth('login', 'professional', null)
    }
  }, [authSessionReady, isAuthenticated])

  useEffect(() => {
    let alive = true
    const checkAdmin = async session => {
      if (!session?.user) { if (alive) { setIsAdmin(false); setAdminRequests([]) }; return }
      const { data, error } = await supabase.rpc('is_current_user_admin')
      if (!alive) return
      setIsAdmin(!error && data === true)
    }
    supabase.auth.getSession().then(({ data }) => checkAdmin(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { window.setTimeout(() => checkAdmin(session), 0) })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    let active = true
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_IN' || !session?.user || !active) return
      // A solicitação pré-cadastro precisa ser convertida antes de abrir o portal.
      // O listener finishMagicLinkRequest executa essa conversão e só então navega.
      try {
        const accountType = session.user.user_metadata?.account_type
        if (accountType === 'client' || accountType === 'both') return
      } catch (error) {
        console.error('Não foi possível verificar a solicitação pendente:', error)
      }
      window.setTimeout(async () => {
        if (!active) return
        const { data: adminAccess, error } = await supabase.rpc('is_current_user_admin')
        if (!active || (!error && adminAccess === true)) return
        const accountType = session.user.user_metadata?.account_type
        if (accountType === 'client' || accountType === 'both') {
          setAuthMode(null)
          setPendingVerification(false)
          setCurrentPage('client-portal')
          window.scrollTo(0, 0)
        }
      }, 0)
    })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  async function loadAdminRequests() {
    setAdminLoading(true)
    setAdminError('')
    try {
      const { data, error } = await supabase.rpc('admin_list_service_requests')
      if (error) throw error
      const { data: pendingPhotoRows, error: pendingPhotoError } = await supabase.rpc('admin_list_pending_request_photos')
      if (pendingPhotoError) throw pendingPhotoError
      const pendingPhotosWithUrls = await Promise.all((pendingPhotoRows || []).map(async photo => {
        const { data: signed, error: signedError } = await supabase.storage.from('service-request-photos').createSignedUrl(photo.photo_path, 3600)
        return { ...photo, photo_url: signedError ? null : signed?.signedUrl }
      }))
      setAdminPhotoSubmissions(pendingPhotosWithUrls)
      const requestsWithPhotos = await Promise.all((data || []).map(async request => {
        const signedPhotos = await Promise.all((request.photo_paths || []).map(async path => {
          const { data: signed, error: signedError } = await supabase.storage.from('service-request-photos').createSignedUrl(path, 3600)
          return signedError ? null : signed?.signedUrl
        }))
        return { ...request, photo_urls: signedPhotos.filter(Boolean) }
      }))
      setAdminRequests(requestsWithPhotos)
    } catch (error) {
      setAdminError(`Não foi possível carregar os pedidos: ${error.message}`)
    } finally {
      setAdminLoading(false)
    }
  }

  async function bulkModerateRequests(action) {
    const eligible = adminRequests.filter(request =>
      selectedAdminRequestIds.includes(request.id) &&
      ['pending_review', 'needs_changes', 'open'].includes(request.status) &&
      request.id > 0
    )
    if (!eligible.length) {
      setAdminError('Selecione ao menos um pedido confirmado e disponível para moderação.')
      return
    }
    const labels = { publish: 'aprovar e publicar', archive: 'arquivar', request_changes: 'pedir ajustes' }
    const reason = action === 'request_changes'
      ? window.prompt('Orientação comum para os pedidos selecionados (obrigatória):')
      : null
    if (action === 'request_changes' && !reason?.trim()) return
    const label = labels[action] || action
    if (action === 'publish') {
      setPendingModeration({ action, requestIds: eligible.map(request => request.id), message: `Deseja realmente aprovar e publicar ${eligible.length} pedido(s) selecionado(s)?` })
      return
    }
    if (!window.confirm(`Confirma ${label} em ${eligible.length} pedido(s) selecionado(s)?`)) return
    setAdminLoading(true)
    setAdminError('')
    const failures = []
    for (const request of eligible) {
      const { error } = await supabase.rpc('admin_moderate_service_request', {
        p_request_id: request.id, p_action: action, p_reason: reason || null,
      })
      if (error) failures.push(`#${request.id}: ${error.message}`)
    }
    setSelectedAdminRequestIds([])
    await loadAdminRequests()
    if (failures.length) setAdminError(`Alguns pedidos não foram atualizados: ${failures.join(' · ')}`)
  }

  async function bulkDeleteAdminRequests() {
    const eligible = adminRequests.filter(request =>
      selectedAdminRequestIds.includes(request.id) &&
      ['pending_review', 'needs_changes', 'open'].includes(request.status) &&
      request.id > 0
    )
    if (!eligible.length) {
      setAdminError('Selecione ao menos um pedido confirmado para excluir.')
      return
    }
    if (!window.confirm(`Excluir permanentemente ${eligible.length} pedido(s) selecionado(s)? Esta ação não pode ser desfeita.`)) return
    setAdminLoading(true)
    setAdminError('')
    const failures = []
    for (const request of eligible) {
      try {
        const paths = request.photo_paths || []
        if (paths.length) {
          const { error: photoError } = await supabase.storage.from('service-request-photos').remove(paths)
          if (photoError) throw new Error('Falha ao remover fotos: ' + photoError.message)
        }
        const { error } = await supabase.rpc('admin_delete_service_request', { p_request_id: request.id })
        if (error) throw error
      } catch (error) {
        failures.push(`#${request.id}: ${error.message}`)
      }
    }
    setSelectedAdminRequestIds([])
    await loadAdminRequests()
    if (failures.length) setAdminError(`Não foi possível excluir alguns pedidos: ${failures.join(' · ')}`)
  }

  async function moderateRequest(requestId, action) {
    const labels = { publish: 'aprovar e publicar', reject: 'recusar', archive: 'arquivar', restore: 'restaurar para a fila de análise', reserve: 'reservar para atendimento próprio', request_changes: 'solicitar ajustes' }
    const needsReason = ['reject', 'request_changes'].includes(action)
    const reason = needsReason ? window.prompt(`Motivo para ${labels[action]} (obrigatório):`) : null
    if (needsReason && !reason?.trim()) return
    if (action === 'publish') {
      setPendingModeration({ action, requestIds: [requestId], message: `Deseja realmente aprovar e publicar o pedido nº ${requestId}?` })
      return
    }
    if (!window.confirm(`Confirma ${labels[action]} o pedido #${requestId}?`)) return
    const { error } = await supabase.rpc('admin_moderate_service_request', {
      p_request_id: requestId, p_action: action, p_reason: reason || null,
    })
    if (error) { setAdminError(`Não foi possível atualizar o pedido: ${error.message}`); return }
    await loadAdminRequests()
  }

  async function confirmPendingModeration() {
    if (!pendingModeration || adminLoading) return
    const requestIds = [...pendingModeration.requestIds]
    setAdminLoading(true)
    setAdminError('')
    setAdminSuccess('')
    try {
      for (const requestId of requestIds) {
        const { error } = await supabase.rpc('admin_moderate_service_request', {
          p_request_id: requestId, p_action: 'publish', p_reason: null,
        })
        if (error) throw new Error(`Pedido #${requestId}: ${error.message}`)
      }

      // Confirma no banco, pela listagem administrativa, antes de informar sucesso.
      const { data: verifiedRequests, error: verifyError } = await supabase.rpc('admin_list_service_requests')
      if (verifyError) throw new Error(`A publicação foi solicitada, mas não foi possível confirmar o status: ${verifyError.message}`)
      const notPublished = requestIds.filter(id => {
        const request = (verifiedRequests || []).find(item => Number(item.id) === Number(id))
        return !request || request.status !== 'open'
      })
      if (notPublished.length) throw new Error(`O banco não confirmou a publicação do(s) pedido(s) ${notPublished.map(id => `#${id}`).join(', ')}. Nenhum sucesso foi exibido.`)

      setPendingModeration(null)
      setSelectedAdminRequestIds(current => current.filter(id => !requestIds.includes(id)))
      await loadAdminRequests()
      setAdminSuccess(requestIds.length === 1
        ? `Pedido #${requestIds[0]} publicado e confirmado.`
        : `${requestIds.length} pedidos publicados e confirmados.`)
    } catch (error) {
      setAdminError(error?.message || 'Não foi possível concluir a publicação. Tente novamente.')
    } finally {
      setAdminLoading(false)
    }
  }

  async function deleteAdminRequest(request) {
    if (!request?.id || request.id < 1) return
    const confirmed = window.confirm(`Excluir permanentemente o pedido #${request.id}? Esta ação não pode ser desfeita.`)
    if (!confirmed) return
    setAdminLoading(true)
    setAdminError('')
    try {
      const paths = request.photo_paths || []
      if (paths.length) {
        const { error: photoError } = await supabase.storage.from('service-request-photos').remove(paths)
        if (photoError) throw new Error('Não foi possível remover as fotos: ' + photoError.message)
      }
      const { error } = await supabase.rpc('admin_delete_service_request', { p_request_id: request.id })
      if (error) throw error
      setSelectedAdminRequestIds(current => current.filter(id => id !== request.id))
      await loadAdminRequests()
    } catch (error) {
      setAdminError(`Não foi possível excluir o pedido #${request.id}: ${error.message}`)
    } finally {
      setAdminLoading(false)
    }
  }

  function showMessage(text, type = 'error') {
    setMessage(text)
    setMessageType(type)
  }

  function openAuth(mode, type = account, category = selectedCategory) {
    if (mode === 'signup') {
      sessionStorage.removeItem('servico-certo-professional-signup-draft')
      setProfessionalSignupStep(0)
    }
    setAccount(type)
    setSelectedCategory(category)
    setAuthMode(mode)
    setMessage('')
    setMessageType('')
  }

  async function persistProfessionalUpgrade(user, metadata) {
    await cacheCepCoordinates(metadata.postal_code)
    if (!user?.id) throw new Error('Sua sessão expirou. Entre novamente para continuar.');
    const { data: currentProfile, error: profileReadError } = await supabase.from('profiles').select('account_type').eq('id', user.id).maybeSingle();
    if (profileReadError) throw profileReadError;
    if (!currentProfile) throw new Error('Não encontramos seu perfil principal. Entre novamente e tente outra vez.');

    const privateData = {
      user_id: user.id,
      cpf: String(metadata.cpf || '').replace(/\D/g, ''),
      birth_date: metadata.birth_date,
      street: metadata.street,
      street_number: metadata.address_number,
      address_complement: metadata.address_complement || null,
      postal_code: String(metadata.postal_code || '').replace(/\D/g, ''),
      city: metadata.city || 'São Paulo',
      state: metadata.state || 'SP',
      service_radius_km: Math.min(25, Math.max(1, Number(metadata.service_radius_km || 10))),
    };
    const { data: existingPrivate, error: privateReadError } = await supabase.from('professional_private_profiles').select('user_id').eq('user_id', user.id).maybeSingle();
    if (privateReadError) throw privateReadError;
    const privateWrite = existingPrivate
      ? await supabase.from('professional_private_profiles').update(privateData).eq('user_id', user.id)
      : await supabase.from('professional_private_profiles').insert(privateData);
    if (privateWrite.error) throw privateWrite.error;

    const { error: roleError } = await supabase.from('profiles').update({ account_type: 'both', is_active: true }).eq('id', user.id);
    if (roleError) throw roleError;

    const selections = Array.isArray(metadata.professional_services) ? metadata.professional_services : [];
    for (const selection of selections) {
      const categoryId = Number(selection?.category_id || 0);
      const optionIds = [...new Set((selection?.service_option_ids || []).map(Number).filter(Number.isFinite))];
      if (!categoryId || !optionIds.length) continue;
      const { error: serviceError } = await supabase.from('professional_services').upsert({
        professional_id: user.id,
        category_id: categoryId,
        description: String(metadata.bio || '').trim() || null,
        years_experience: Number(selection?.years_experience ?? metadata.years_experience ?? 0),
        is_active: true,
      }, { onConflict: 'professional_id,category_id', ignoreDuplicates: true });
      if (serviceError) throw serviceError;
      const { error: activateServiceError } = await supabase.from('professional_services').update({ is_active: true, years_experience: Number(selection?.years_experience ?? metadata.years_experience ?? 0) }).eq('professional_id', user.id).eq('category_id', categoryId);
      if (activateServiceError) throw activateServiceError;
      const { data: existingOptions, error: optionsReadError } = await supabase.from('professional_service_options')
        .select('service_option_id').eq('professional_id', user.id).in('service_option_id', optionIds);
      if (optionsReadError) throw optionsReadError;
      const existingIds = new Set((existingOptions || []).map(item => Number(item.service_option_id)));
      const missingIds = optionIds.filter(id => !existingIds.has(id));
      if (missingIds.length) {
        const { error: optionsError } = await supabase.from('professional_service_options').insert(
          missingIds.map(service_option_id => ({ professional_id: user.id, service_option_id }))
        );
        if (optionsError) throw optionsError;
      }
    }
  }

  async function startProfessionalArea() {
    setProfessionalAreaNotice('');
    // Abre imediatamente a entrada profissional; a checagem da sessão decide
    // em seguida se mostramos a apresentação pública ou o painel autenticado.
    setAuthMode(null);
    setCurrentPage('professional-landing');
    window.scrollTo(0, 0);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData.session?.user;
      if (!user?.id) {
        window.localStorage.setItem('servico-certo-auth-intended-area', 'professional');
        setAuthMode(null);
        setMessage('');
        setMessageType('');
        setCurrentPage('professional-landing');
        window.scrollTo(0, 0);
        return;
      }

      // O acesso profissional sempre abre o painel de oportunidades.
      // A edição das profissões e dos dados fica disponível em "Meus dados".
      setAuthMode(null);
      setCurrentPage('professional');
      window.scrollTo(0, 0);
    } catch (error) {
      setProfessionalAreaNotice(error.message || 'Não foi possível abrir a área profissional.');
      setCurrentPage('professional');
    }
  }

  async function startClientAreaFromProfessional() {
    setProfessionalAreaNotice('');
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData.session?.user;
      if (!user?.id) {
        setProfessionalAreaNotice('Entre na sua conta para acessar a área do cliente.');
        setCurrentPage('home');
        openAuth('login', 'client', null);
        return;
      }
      const { error: roleError } = await supabase.from('profiles').update({ account_type: 'both', is_active: true }).eq('id', user.id);
      if (roleError) throw roleError;
      const { data: detailsData, error: detailsError } = await supabase.rpc('client_get_own_details');
      if (detailsError) throw detailsError;
      const details = Array.isArray(detailsData) ? detailsData[0] : detailsData;
      const hasClientDetails = Boolean(details?.full_name && details?.phone && details?.postal_code && details?.street && details?.address_number);
      if (hasClientDetails) {
        setCurrentPage('client-request');
      } else {
        setClientDetailsReturnPage('professional');
        setCurrentPage('client-details');
      }
      window.scrollTo(0, 0);
    } catch (error) {
      setProfessionalAreaNotice(error.message || 'Não foi possível abrir a área do cliente.');
      setCurrentPage('professional');
    }
  }

  function openServiceRequest(category = '', preserveSelections = false, selectionConfirmed = false) {
    // Mantém o fluxo de solicitação ativo para clientes autenticados e novos;
    // o seletor de fotos do Android não deve restaurar a página anterior.
    requestFlowActiveRef.current = true
    window.localStorage.removeItem(REQUEST_MODAL_DRAFT_KEY)
    deletePendingRequestPhotos(REQUEST_MODAL_PHOTOS_KEY).catch(error => console.warn('Não foi possível limpar as fotos de uma solicitação anterior:', error))
    setRequestTermsAccepted(false)
    setRequestSelectionConfirmed(selectionConfirmed)
    setRequestCategory(category)
    setRequestDescription('')
    if (!preserveSelections) setRequestSelectedServices([])
    setRequestWantsPhotos('')
    setRequestPhotos([])
    if (!isAuthenticated) setRequestEmail('')
    setRequestStep(isAuthenticated ? 'details' : 'email')
    setRequestNotice('')
    setRequestOpen(true)
  }

  useEffect(() => {
    let active = true
    async function loadServiceCategories() {
      try {
        const query = supabase.from('service_categories').select('id, name, launch_available, is_active').eq('is_active', true).order('name')
        const timeout = new Promise((_, reject) => window.setTimeout(() => reject(new Error('A consulta de profissões demorou mais que o esperado.')), 12000))
        const { data, error } = await Promise.race([query, timeout])
        if (error) throw error
        const rows = Array.isArray(data) ? data : []
        const normalize = value => (value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]/g, '')
        const mapped = defaultServices.map(service => {
          const match = rows.find(item => normalize(item.name) === normalize(service.name) ||
            (service.id === 2 && normalize(item.name).includes('arcondicionado')) ||
            (service.name === 'Marceneiro e montador de móveis' && normalize(item.name).includes('marceneiroemontador')))
          return { ...service, id: match?.id ?? service.id, dbAvailable: Boolean(match), active: Boolean(match && match.launch_available && match.is_active) }
        })
        if (active) setServices(mapped)
      } catch (error) {
        console.error('Não foi possível carregar as categorias:', error)
        // A indisponibilidade temporária do Supabase não deve desmontar a home.
        // Mantemos os oito cartões visíveis; ações que dependem do banco continuam sinalizadas como indisponíveis.
        if (active) setServices(defaultServices.map(service => ({ ...service, dbAvailable: false, active: true })))
      } finally {
        // A tela de ativação nunca deve ficar presa no estado de carregamento.
        if (active) setServicesReady(true)
      }
    }
    loadServiceCategories()
    return () => { active = false }
  }, [])


  useEffect(() => {
    let active = true
    async function loadNeighborhoods() {
      const { data, error } = await supabase
        .from('neighborhoods')
        .select('id, name')
        .eq('city_id', 1)
        .order('name')
      if (error) {
        console.error('Não foi possível carregar os bairros:', error)
        return
      }
      if (active) setNeighborhoods(data || [])
    }
    loadNeighborhoods()
    return () => { active = false }
  }, [])

  function isValidCPF(value) {
    const digits = String(value || '').replace(/\D/g, '')
    if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false
    const calc = length => { let sum = 0; for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i); const rest = (sum * 10) % 11; return rest === 10 ? 0 : rest }
    return calc(9) === Number(digits[9]) && calc(10) === Number(digits[10])
  }

  function handleAvatarChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return showMessage('Selecione uma imagem válida.')
    if (file.size > 8 * 1024 * 1024) return showMessage('A foto deve ter no máximo 8 MB.')
    const reader = new FileReader()
    reader.onload = () => setAvatarPreview(String(reader.result || ''))
    reader.readAsDataURL(file)
  }

  function handleProfessionalNeighborhoodBlur() {
    window.setTimeout(() => {
      if (!professionalNeighborhoodId) {
        setNeighborhood('')
        setProfessionalNeighborhoodSuggestions([])
      }
    }, 160)
  }

  function handleProfessionalNeighborhoodChange(value) {
    setNeighborhood(value)
    setProfessionalNeighborhoodId(null)
    const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
    const query = normalize(value)
    setProfessionalNeighborhoodSuggestions(query.length < 2 ? [] : neighborhoods.filter(item => normalize(item.name).includes(query)).slice(0, 8))
  }

  function handleRequestPhoneChange(value) {
    setRequestPhone(formatPhone(value))
    setRequestPhoneError(validAreaCodes.length > 0 && phoneNumberRules.length > 0 ? getBrazilianPhoneError(value, validAreaCodes, phoneNumberRules) : '')
  }

  async function handleProfessionalSignupStep(event) {
    event.preventDefault()
    setMessage('')
    const digits = getPhoneDigits(phone)
    if (professionalSignupStep === 0) {
      if (validAreaCodes.length === 0 || phoneNumberRules.length === 0) return showMessage('Aguarde o carregamento das regras de telefone e tente novamente.')
      const error = getBrazilianPhoneError(phone, validAreaCodes, phoneNumberRules, true)
      if (error || digits.length !== 11) {
        setPhoneError(error || 'Informe um celular válido com DDD.')
        return showMessage(error || 'Informe um celular válido com DDD.')
      }
      setLoading(true)
      try {
        const { data: phoneLookup, error: phoneLookupError } = await supabase.rpc('check_signup_phone', { p_phone: digits })
        if (phoneLookupError) throw phoneLookupError
        const existingAccount = Array.isArray(phoneLookup) ? phoneLookup[0] : phoneLookup
        if (existingAccount?.already_registered) {
          setPhoneError('Este telefone já está cadastrado.')
          showMessage(
            existingAccount.masked_email
              ? `Este telefone já está cadastrado e vinculado ao e-mail ${existingAccount.masked_email}. Por favor, entre com esse e-mail. Se perdeu o acesso a ele, não crie outra conta: solicite a recuperação da conta para preservar suas solicitações e seu histórico.`
              : 'Este telefone já está cadastrado. Entre na sua conta ou solicite a recuperação do acesso para preservar suas solicitações e seu histórico.'
          )
          setLoading(false)
          return
        }
      } catch (lookupError) {
        setLoading(false)
        return showMessage(lookupError.message || 'Não foi possível verificar este telefone agora. Tente novamente.')
      }
      setLoading(false)
      setPhoneError('')
    }
    if (professionalSignupStep === 1 && !fullName.trim()) return showMessage('Informe seu nome.')
    if (professionalSignupStep === 2 && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) return showMessage('Informe um e-mail válido.')
    if (professionalSignupStep === 2) { const duplicateEmail = await checkProfessionalSignupEmail(); if (duplicateEmail) return }
    if (professionalSignupStep === 3 && !selectedCategory) return showMessage('Escolha sua profissão ou especialidade.')
    if (professionalSignupStep === 3 && selectedCategory && !getRequestServiceOptionIds(selectedCategory.name, professionalSelectedServices).length) return showMessage('Selecione ao menos um serviço para ' + selectedCategory.name + '.')
    const invalidAdditionalSelection = additionalProfessionalSelections.find(item => !item.yearsExperience || !getRequestServiceOptionIds(item.category.name, item.selectedServices).length)
    if (professionalSignupStep === 3 && invalidAdditionalSelection) return showMessage('Selecione ao menos um serviço para ' + invalidAdditionalSelection.category.name + ' ou remova essa profissão.')
    if (professionalSignupStep === 3 && !yearsExperience) return showMessage('Informe seu tempo de experiência.')
    if (professionalSignupStep === 4) {
      const birthISO = professionalBirthDateToISO(birthDate)
      const born = birthISO ? new Date(birthISO + 'T00:00:00') : null
      const today = new Date()
      const age = born ? today.getFullYear() - born.getFullYear() - (today < new Date(today.getFullYear(), born.getMonth(), born.getDate()) ? 1 : 0) : 0
      if (!born || Number.isNaN(born.getTime()) || age < 18 || born > today) return showMessage('Informe uma data de nascimento válida no formato DD/MM/AAAA. É necessário ter pelo menos 18 anos.')
      if (!isValidCPF(cpf)) return showMessage('CPF inválido. Confira os números informados.')
    }
    if (professionalSignupStep === 5) {
      if (!professionalCepVerified || !street.trim() || !addressNumber.trim() || postalCode.replace(/\D/g, '').length !== 8) return showMessage('Confira os dados obrigatórios do endereço.')
      if (!neighborhood.trim() || !professionalNeighborhoodId) return showMessage('Digite e selecione seu bairro na lista.')
    }
    if (professionalSignupStep === 6) {
      if (!termsAccepted) return showMessage('Leia e aceite os documentos para continuar.')
      return handleSignup(event)
    }
    setProfessionalSignupStep(step => Math.min(step + 1, 6))
  }

  function handleSignupPhoneChange(value) {
    setPhone(formatPhone(value))
    setPhoneError(validAreaCodes.length > 0 && phoneNumberRules.length > 0
      ? getBrazilianPhoneError(value, validAreaCodes, phoneNumberRules)
      : '')
  }

  async function checkProfessionalSignupPhone() {
    const digits = getPhoneDigits(phone)
    if (digits.length !== 11 || getBrazilianPhoneError(phone, validAreaCodes, phoneNumberRules, true)) return
    try {
      const { data, error } = await supabase.rpc('check_signup_phone', { p_phone: digits })
      if (error) throw error
      const existing = Array.isArray(data) ? data[0] : data
      if (existing?.already_registered) {
        const message = existing.masked_email
          ? 'Este telefone já está cadastrado e vinculado ao e-mail ' + existing.masked_email + '. Entre nessa conta para continuar.'
          : 'Este telefone já está cadastrado. Entre na sua conta para continuar.'
        setPhoneError(message)
        showMessage(message)
      } else {
        setPhoneError('')
      }
    } catch (error) {
      showMessage(error.message || 'Não foi possível verificar este telefone agora.')
    }
  }

  async function checkProfessionalSignupEmail() {
    const normalizedEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return false
    setSignupEmailError('')
    try {
      const { data, error } = await supabase.functions.invoke('check-client-email', {
        body: { email: normalizedEmail },
      })
      if (error) throw error
      if (data?.registered) {
        const message = 'Este e-mail já está cadastrado. Entre na sua conta para acessar ou adicionar o perfil profissional, sem criar outra conta.'
        setSignupEmailError(message)
        showMessage(message)
        return true
      }
      return false
    } catch (error) {
      showMessage(error.message || 'Não foi possível verificar este e-mail agora. Tente novamente.')
      return true
    }
  }

  async function lookupRequestCep(value = requestCep, savedAddress = null) {
    const digits = String(value || '').replace(/\D/g, '')
    if (digits.length !== 8) {
      setRequestCepResult(null)
      setRequestCepError('Digite um CEP válido com 8 números.')
      return
    }
    setRequestCepLoading(true)
    setRequestCepError('')
    setRequestCepResult(null)
    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
      if (!response.ok) throw new Error('Não foi possível consultar o CEP agora.')
      const data = await response.json()
      if (data.erro) throw new Error('CEP não encontrado. Confira os números e tente novamente.')
      const city = String(data.localidade || '').trim()
      const state = String(data.uf || '').trim().toUpperCase()
      if (!isSaoPauloCapital(city, state)) {
        setRequestCepResult({ city, state, neighborhood: data.bairro || '' , allowed: false })
        setRequestAddress('')
        setRequestStreet('')
        setRequestAddressNumber('')
        setRequestAddressComplement('')
        setRequestNotice('No momento, o Serviço Certo atende exclusivamente a cidade de São Paulo (capital). Em breve poderemos chegar a outras cidades.')
        return
      }
      setRequestCepResult({ city, state, neighborhood: data.bairro || '', allowed: true })
      setRequestStreet(data.logradouro || '')
      setRequestAddress(data.bairro || '')
      setRequestAddressNumber(savedAddress?.address_number || '')
      setRequestAddressComplement(savedAddress?.address_complement || '')
    } catch (error) {
      setRequestCepResult(null)
      setRequestStreet('')
      setRequestAddress('')
      setRequestAddressNumber('')
      setRequestAddressComplement('')
      setRequestCepError(error.message || 'Não foi possível validar o CEP.')
    } finally {
      setRequestCepLoading(false)
    }
  }

  function handleRequestLocationChange(value) {
    setRequestAddress(value)
    setRequestNeighborhoodId(null)
    const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
    const query = normalize(value)
    if (query.length < 2) {
      setRequestLocationSuggestions([])
      return
    }
    setRequestLocationSuggestions(
      neighborhoods
        .filter(item => normalize(item.name).includes(query))
        .slice(0, 8)
    )
  }


  async function continueWithRequestEmail(event) {
    event.preventDefault()
    const normalizedEmail = requestEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setRequestNotice('Informe um endereço de e-mail válido.')
      return
    }
    setRequestEmail(normalizedEmail)
    setRequestEmailChecking(true)
    setRequestNotice('')
    try {
      const { data, error } = await supabase.functions.invoke('check-client-email', {
        body: { email: normalizedEmail },
      })
      if (error) throw error
      if (data?.registered) {
        setEmail(normalizedEmail)
        setAccount('client')
        setAuthMode('login')
        window.localStorage.setItem('servico-certo-resume-request', JSON.stringify({
          category: requestCategory,
          selectedServices: requestSelectedServices,
          selectionConfirmed: true,
        }))
        setMessage('Este e-mail já está cadastrado! Acesse sua conta para continuar com seu pedido.')
        setMessageType('success')
        setRequestOpen(false)
        return
      }
      setRequestName('')
      setRequestPhone('')
      setRequestStep('details')
    } catch (error) {
      setRequestNotice(error?.message || 'Não foi possível verificar o e-mail agora. Tente novamente.')
    } finally {
      setRequestEmailChecking(false)
    }
  }

  async function submitServiceRequest(event) {
    event.preventDefault()
    setRequestNotice('')
    if (!requestCategory) {
      setRequestNotice('Escolha a categoria do serviço.')
      return
    }
    if (requestCategory === 'Ar-condicionado') {
      const hasAnsweredAppliance = requestSelectedServices.filter(item => item === 'Aparelho: Sim' || item === 'Aparelho: Não').length === 1
      if (!hasAnsweredAppliance) {
        setRequestNotice('Obrigatório: informe se você já tem o aparelho de ar-condicionado. Selecione Sim ou Não para continuar.')
        document.querySelector('.air-conditioning-picker input[type="radio"]')?.focus()
        return
      }
    }
    const serviceOptionIds = getRequestServiceOptionIds(requestCategory, requestSelectedServices)
    if (!serviceOptionIds.length) {
      setRequestNotice(requestCategory === 'Ar-condicionado' ? 'Selecione ao menos um serviço (instalação, remoção, manutenção ou higienização). Para instalação, remoção e manutenção, selecione também o tipo de equipamento.' : 'Selecione ao menos um serviço específico da categoria.')
      return
    }
    if (!isAuthenticated && !requestName.trim()) {
      setRequestNotice('Preencha o campo Nome.')
      return
    }
    if (!isAuthenticated && !requestEmail.trim()) {
      setRequestNotice('Preencha o campo E-mail para receber o link de acesso.')
      return
    }
    if (!isAuthenticated && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestEmail.trim())) {
      setRequestNotice('Informe um endereço de e-mail válido.')
      return
    }
    if (!requestTermsAccepted) {
      setRequestNotice('Leia e aceite os Termos de Uso e a Política de Privacidade para continuar.')
      return
    }
    if (!requestCepResult?.allowed || requestCep.replace(/\D/g, '').length !== 8) {
      setRequestNotice('Informe e valide um CEP da cidade de São Paulo (capital).')
      return
    }
    if (!requestStreet.trim() || !requestAddress.trim() || !requestAddressNumber.trim()) {
      setRequestNotice('Confira o endereço localizado pelo CEP e preencha o número do imóvel.')
      return
    }
    const phoneDigits = isAuthenticated ? '' : getPhoneDigits(requestPhone)
    if (!isAuthenticated && !phoneDigits) {
      setRequestNotice('Informe seu telefone para que o profissional possa entrar em contato.')
      return
    }
    if (!isAuthenticated && (validAreaCodes.length === 0 || phoneNumberRules.length === 0)) {
      setRequestNotice('Não foi possível carregar as regras de validação do telefone. Aguarde um instante e tente novamente.')
      return
    }
    const phoneValidationError = isAuthenticated ? '' : getBrazilianPhoneError(requestPhone, validAreaCodes, phoneNumberRules, true)
    if (phoneValidationError) {
      setRequestPhoneError(phoneValidationError)
      setRequestNotice(phoneValidationError)
      return
    }
    setRequestPhoneError('')
    setRequestBusy(true)
    setRequestNotice('')
    const selectedService = services.find(item => item.name === requestCategory)
    if (!selectedService?.id) {
      setRequestNotice('Não encontramos essa categoria. Atualize a página e selecione novamente.')
      setRequestBusy(false)
      return
    }
    const draft = {
      submissionKey: window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      categoryId: selectedService.id,
      category: requestCategory || 'Serviço geral',
      description: requestDescription.trim(),
      name: requestName.trim(),
      email: requestEmail.trim(),
      phone: formatPhone(phoneDigits),
      location: requestAddress.trim(),
      street: requestStreet.trim(),
      addressNumber: requestAddressNumber.trim(),
      addressComplement: requestAddressComplement.trim(),
      neighborhood: requestAddress.trim(),
      neighborhood_id: requestNeighborhoodId || null,
      postalCode: requestCep.replace(/\D/g, ''),
      city: requestCepResult.city,
      state: requestCepResult.state,
      photoNames: requestPhotos.map(file => file.name),
      serviceOptionIds,
      hasAirConditioner: requestCategory === 'Ar-condicionado' ? (requestSelectedServices.includes('Aparelho: Sim') ? true : requestSelectedServices.includes('Aparelho: Não') ? false : null) : null,
      termsAcceptedAt: new Date().toISOString(),
      termsVersion: '2026-12-14',
      createdAt: new Date().toISOString(),
    }
    let requestStage = 'verificação da sessão';
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      const activeUser = sessionData.session?.user
      if (activeUser) {
        const { data: ownDetailsData, error: ownDetailsError } = await supabase.rpc('client_get_own_details')
        if (ownDetailsError) throw ownDetailsError
        const ownDetails = Array.isArray(ownDetailsData) ? ownDetailsData[0] : ownDetailsData
        if (!ownDetails?.full_name || !ownDetails?.phone) {
          throw new Error('Não foi possível localizar seu nome e telefone no cadastro. Atualize seus dados em “Meus dados” e tente novamente.')
        }
        draft.name = ownDetails.full_name
        draft.phone = ownDetails.phone
        draft.email = activeUser.email || ''
      }
      if (activeUser?.email && activeUser.email.toLowerCase() !== draft.email.toLowerCase()) {
        throw new Error('Você já está conectado com outro e-mail. Saia da conta ou use o e-mail cadastrado nela.')
      }
      requestStage = 'localização do CEP para cálculo de distância';
      await cacheCepCoordinates(draft.postalCode);
      requestStage = 'preparação dos anexos';
      await savePendingRequestPhotos(draft.submissionKey, requestPhotos)
      localStorage.setItem('servico-certo-pending-request', JSON.stringify(draft))
      requestStage = 'gravação inicial da solicitação (create_pending_service_request)';
      const { error: intakeError } = await supabase.rpc('create_pending_service_request', {
        p_submission_key: draft.submissionKey,
        p_category_id: Number(draft.categoryId),
        p_neighborhood_id: draft.neighborhood_id ? Number(draft.neighborhood_id) : null,
        p_postal_code: draft.postalCode,
        p_city: draft.city,
        p_state: draft.state,
        p_title: draft.category + ' — ' + draft.location,
        p_description: draft.description.trim(),
        p_client_name: draft.name,
        p_client_email: draft.email,
        p_client_phone: draft.phone,
        p_service_option_ids: draft.serviceOptionIds,
        p_street: draft.street,
        p_address_number: draft.addressNumber,
        p_address_complement: draft.addressComplement || '',
        p_address_neighborhood: draft.neighborhood || draft.location || '',
        p_has_air_conditioner: draft.hasAirConditioner,
      })
      if (intakeError) throw intakeError
      if (activeUser) {
        requestStage = 'finalização da solicitação para uma sessão já existente';
        await persistPendingServiceRequest(activeUser, draft)
        return
      }
      const authOptions = {
        emailRedirectTo: AUTH_REDIRECT_URL,
        data: {
          full_name: draft.name,
          phone: draft.phone.replace(/\D/g, ''),
          account_type: 'client',
          ...(draft.neighborhood_id ? { neighborhood_id: String(draft.neighborhood_id) } : {}),
          neighborhood: draft.neighborhood || draft.location,
          postal_code: draft.postalCode,
          city: draft.city,
          state: draft.state,
          street: draft.street,
          address_number: draft.addressNumber,
          address_complement: draft.addressComplement || null,
          terms_accepted_at: draft.termsAcceptedAt,
          terms_version: draft.termsVersion,
        },
      }
      requestStage = 'envio do link de confirmação por e-mail (Supabase Auth)';
      let { error: authError } = await supabase.auth.signInWithOtp({
        email: draft.email,
        options: { ...authOptions, shouldCreateUser: true },
      })
      if (authError && /already registered|already exists/i.test(authError.message || '')) {
        requestStage = 'segunda tentativa de envio do link de confirmação por e-mail';
        const retry = await supabase.auth.signInWithOtp({
          email: draft.email,
          options: { shouldCreateUser: false, emailRedirectTo: authOptions.emailRedirectTo },
        })
        authError = retry.error
      }
      if (authError) throw authError
      setRequestStep('verify')
      setRequestNotice('Enviamos um e-mail para você. Clique no link para confirmar seu endereço e validar sua solicitação.')
    } catch (error) {
      console.error('[Serviço Certo] Falha no fluxo de solicitação', {
        stage: requestStage,
        name: error?.name || 'Error',
        message: error?.message || 'Erro sem mensagem',
        code: error?.code || null,
        status: error?.status || error?.statusCode || null,
      });
      setRequestNotice('Não foi possível continuar sua solicitação na etapa: ' + requestStage + '. ' + (error?.message || 'Tente novamente.'))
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
      await persistPendingServiceRequest(data.user, draft)
    } catch (error) {
      setRequestNotice(error.message || 'Não foi possível confirmar o código. Tente novamente.')
    } finally {
      setRequestBusy(false)
    }
  }

  function normalizeServiceName(value) {
    return String(value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]/g, '')
  }

  function returnToCategorySelection() {
    // Usa a mesma navegação do logotipo: recarrega a entrada principal
    // e reinicia o estado do aplicativo na home com os cartões de categorias.
    window.location.assign('/')
  }

  function closeRequestToSelectedCategory() {
    requestFlowActiveRef.current = false
    window.localStorage.removeItem(REQUEST_MODAL_DRAFT_KEY)
    deletePendingRequestPhotos(REQUEST_MODAL_PHOTOS_KEY).catch(error => console.warn('Não foi possível limpar as fotos temporárias:', error))
    setRequestOpen(false)
    const matchingService = services.find(service => normalizeServiceName(service.name) === normalizeServiceName(requestCategory))
    if (matchingService) {
      setExpandedCategory(matchingService.name)
      setRequestCategory(matchingService.name)
      setRequestCategoryExpanded(false)
    } else {
      setExpandedCategory('')
      setRequestCategory('')
      setRequestSelectedServices([])
    }
    window.scrollTo({ top: document.getElementById('categorias')?.offsetTop || 0, behavior: 'smooth' })
  }

  function chooseCategory(service) {
    if (!service.active) return
    if (service.name === 'Ar-condicionado') {
      const applianceAnswers = requestSelectedServices.filter(item => item === 'Aparelho: Sim' || item === 'Aparelho: Não')
      if (applianceAnswers.length !== 1) {
        setRequestNotice('Para continuar, responda primeiro: Você já tem o aparelho de ar-condicionado? Selecione Sim ou Não.')
        return
      }
    }
    setRequestNotice('')
    setExpandedCategory('')
    openServiceRequest(service.name, true, true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function isSaoPauloCapital(city, state) {
    const normalizedCity = String(city || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z]/g, '')
    return normalizedCity === 'saopaulo' && String(state || '').trim().toUpperCase() === 'SP'
  }

  async function lookupClientSignupCep(value = postalCode) {
    const digits = String(value || '').replace(/\D/g, '')
    const lookupId = ++clientSignupCepLookupSequence.current
    if (digits.length !== 8) { setClientSignupCepVerified(false); setClientSignupCepError('Digite um CEP com 8 números.'); return }
    setClientSignupCepVerified(false)
    setClientSignupCepError('Consultando CEP...')
    try {
      const response = await fetch('https://viacep.com.br/ws/' + digits + '/json/')
      if (!response.ok) throw new Error('Não foi possível consultar o CEP agora.')
      const cepData = await response.json()
      if (lookupId !== clientSignupCepLookupSequence.current) return
      if (cepData.erro) throw new Error('CEP não encontrado. Confira os números.')
      if (!isSaoPauloCapital(cepData.localidade, cepData.uf)) throw new Error('Nesta fase, o Serviço Certo atende somente a cidade de São Paulo (capital).')
      setStreet(cepData.logradouro || '')
      setNeighborhood(cepData.bairro || '')
      setClientSignupCity(cepData.localidade || '')
      setClientSignupState(cepData.uf || '')
      setClientSignupCepVerified(true)
      setClientSignupCepError('')
    } catch (error) {
      if (lookupId !== clientSignupCepLookupSequence.current) return
      setClientSignupCepVerified(false)
      setStreet('')
      setNeighborhood('')
      setClientSignupCity('')
      setClientSignupState('')
      setClientSignupCepError(error.message || 'Não foi possível validar o CEP.')
    }
  }

  async function lookupProfessionalSignupCep(value = postalCode) {
    const digits = String(value || '').replace(/\D/g, '')
    if (digits.length !== 8) { setProfessionalCepVerified(false); setClientSignupCepError('Digite um CEP com 8 números.'); return }
    setClientSignupCepError('Consultando CEP...')
    try {
      const response = await fetch('https://viacep.com.br/ws/' + digits + '/json/')
      if (!response.ok) throw new Error('Não foi possível consultar o CEP agora.')
      const cepData = await response.json()
      if (cepData.erro) throw new Error('CEP não encontrado. Confira os números.')
      if (!isSaoPauloCapital(cepData.localidade, cepData.uf)) throw new Error('Nesta fase, o Serviço Certo atende somente a cidade de São Paulo (capital).')

      const neighborhoodName = String(cepData.bairro || '').trim()
      setStreet(cepData.logradouro || '')
      setNeighborhood(neighborhoodName)
      const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
      const matchedNeighborhood = neighborhoods.find(item => normalize(item.name) === normalize(neighborhoodName))
      setProfessionalNeighborhoodId(matchedNeighborhood?.id || null)
      setProfessionalNeighborhoodSuggestions([])
      setProfessionalCepVerified(true)
      setClientSignupCepError('')
    } catch (error) {
      setProfessionalCepVerified(false)
      setClientSignupCepError(error.message || 'Não foi possível validar o CEP.')
    }
  }

  async function persistProfessionalSignupServices(user) {
    const meta = user?.user_metadata || {}
    if (!user?.id || !['professional', 'both'].includes(meta.account_type)) return
    const selections = Array.isArray(meta.professional_services) ? meta.professional_services : []
    const primaryCategoryId = Number(meta.service_category_id || 0)
    for (const selection of selections) {
      const categoryId = Number(selection?.category_id || 0)
      const optionIds = [...new Set((selection?.service_option_ids || []).map(Number).filter(Number.isFinite))]
      if (!categoryId || !optionIds.length) continue
      // A primeira profissão e seus serviços já são criados pelo trigger handle_new_user.
      if (categoryId === primaryCategoryId) continue
      // A tabela não permite SELECT de serviços ainda inativos pelo próprio profissional.
      // O UNIQUE (professional_id, category_id) e ignoreDuplicates tornam a gravação idempotente.
      const { error: serviceInsertError } = await supabase.from('professional_services').upsert({
        professional_id: user.id,
        category_id: categoryId,
        description: String(meta.bio || '').trim() || null,
        years_experience: Number(selection?.years_experience ?? meta.years_experience ?? 0),
        is_active: true,
      }, { onConflict: 'professional_id,category_id', ignoreDuplicates: true })
      if (serviceInsertError) throw serviceInsertError
      const { error: activateServiceError } = await supabase.from('professional_services').update({ is_active: true, years_experience: Number(selection?.years_experience ?? meta.years_experience ?? 0) }).eq('professional_id', user.id).eq('category_id', categoryId)
      if (activateServiceError) throw activateServiceError
      const { data: existingOptions, error: optionsReadError } = await supabase
        .from('professional_service_options')
        .select('service_option_id')
        .eq('professional_id', user.id)
        .in('service_option_id', optionIds)
      if (optionsReadError) throw optionsReadError
      const existingIds = new Set((existingOptions || []).map(item => Number(item.service_option_id)))
      const missingIds = optionIds.filter(id => !existingIds.has(id))
      if (missingIds.length) {
        const { error: optionsInsertError } = await supabase.from('professional_service_options').insert(
          missingIds.map(service_option_id => ({ professional_id: user.id, service_option_id }))
        )
        if (optionsInsertError) throw optionsInsertError
      }
    }
  }

  async function handleSignup(event) {
    event.preventDefault()
    setMessage('')
    if (!fullName.trim()) return showMessage('Informe seu nome.')
    if (account === 'client' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return showMessage('Informe um e-mail válido para acessar sua conta.')
    if (validAreaCodes.length === 0 || phoneNumberRules.length === 0) return showMessage('Não foi possível carregar as regras oficiais de telefone. Aguarde um instante e tente novamente.')
    const phoneValidationError = getBrazilianPhoneError(phone, validAreaCodes, phoneNumberRules, true)
    if (phoneValidationError) {
      setPhoneError(phoneValidationError)
      return showMessage(phoneValidationError)
    }
    setPhoneError('')
    const phoneDigits = getPhoneDigits(phone)
    if (phoneDigits.length !== 11) return showMessage('Informe um celular válido com DDD.')
    const birthISO = professionalBirthDateToISO(birthDate)
    const born = birthISO ? new Date(birthISO + 'T00:00:00') : null
    const today = new Date()
    const calculatedAge = born ? today.getFullYear() - born.getFullYear() - (today < new Date(today.getFullYear(), born.getMonth(), born.getDate()) ? 1 : 0) : 0
    if (account !== 'client' && (!born || Number.isNaN(born.getTime()) || calculatedAge < 18 || born > today)) return showMessage('Informe uma data de nascimento válida. É necessário ter pelo menos 18 anos.')
    if (account !== 'client' && !isValidCPF(cpf)) return showMessage('CPF inválido. Confira os números informados.')
    if (account !== 'client' && (!professionalCepVerified || !street.trim() || !addressNumber.trim() || postalCode.replace(/\D/g, '').length !== 8)) return showMessage('Consulte um CEP válido de São Paulo e confira a rua e o número do endereço.')
    if (account === 'client' && (!clientSignupCepVerified || postalCode.replace(/\D/g, '').length !== 8 || !street.trim() || !addressNumber.trim())) return showMessage('Informe e valide seu CEP, confira a rua e preencha o número do endereço.')
    if (!termsAccepted) return showMessage('Para continuar, leia e aceite os Termos de Uso e a Política de Privacidade.')
    if (account !== 'client' && !neighborhood.trim()) return showMessage('Informe seu bairro.')
    if (account !== 'client' && !professionalNeighborhoodId) return showMessage('Selecione seu bairro na lista de sugestões.')
    if (account !== 'client' && !yearsExperience) return showMessage('Informe seu tempo de experiência.')
    if (!email.trim()) return showMessage('Informe seu e-mail.')
    if (account !== 'client' && !selectedCategory) return showMessage('Escolha uma categoria profissional.')
    const professionalServiceOptionIds = account !== 'client' && selectedCategory ? getRequestServiceOptionIds(selectedCategory.name, professionalSelectedServices) : []
    const allProfessionalSelections = account !== 'client' && selectedCategory ? [{ category_id: Number(selectedCategory.id), service_option_ids: professionalServiceOptionIds, years_experience: Number(yearsExperience) }, ...additionalProfessionalSelections.map(item => ({ category_id: Number(item.category.id), service_option_ids: getRequestServiceOptionIds(item.category.name, item.selectedServices), years_experience: Number(item.yearsExperience) }))] : []
    if (account !== 'client' && (!professionalServiceOptionIds.length || allProfessionalSelections.some(item => !item.category_id || !item.service_option_ids.length))) return showMessage('Selecione ao menos um serviço em cada profissão cadastrada.')

    setLoading(true)
    try {
      const metadata = {
        full_name: fullName.trim(),
        phone: phoneDigits,
        account_type: account,
        ...(referralCode.trim() ? { referral_code_entered: referralCode.trim().toUpperCase() } : {}),
        terms_accepted_at: new Date().toISOString(),
        terms_version: '2026-12-11',
        postal_code: postalCode.replace(/\D/g, ''),
        city: account === 'client' ? (clientSignupCity || 'São Paulo') : 'São Paulo',
      ...(account !== 'client' ? { service_radius_km: professionalRadiusKm } : {}),
        state: account === 'client' ? (clientSignupState || 'SP') : 'SP',
        street: street.trim(),
        address_number: addressNumber.trim(),
        address_complement: addressComplement.trim(),
        neighborhood: neighborhood.trim(),
        ...(account !== 'client' ? {
          neighborhood: neighborhood.trim(),
          ...(professionalNeighborhoodId ? { neighborhood_id: String(professionalNeighborhoodId) } : {}),
          bio: bio.trim(),
          years_experience: String(yearsExperience),
          cpf: cpf.replace(/\D/g, ''),
          birth_date: birthISO,
          ...(selectedCategory ? { service_category_id: String(selectedCategory.id) } : {}),
          service_option_ids: professionalServiceOptionIds,
          professional_services: allProfessionalSelections,
        } : {}),
      }
      const { data: activeSession, error: activeSessionError } = await supabase.auth.getSession();
      if (activeSessionError) throw activeSessionError;
      const activeUser = activeSession.session?.user;
      if (account !== 'client' && activeUser?.id && activeUser.email?.toLowerCase() === email.trim().toLowerCase()) {
        await persistProfessionalUpgrade(activeUser, metadata);
        setAuthMode(null);
        setPendingVerification(false);
        setProfessionalAreaNotice('Cadastro profissional recebido. Suas profissões e serviços foram registrados na mesma conta; o perfil ficará sujeito à ativação pela plataforma.');
        setCurrentPage('professional');
        window.scrollTo(0, 0);
        return;
      }
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: AUTH_REDIRECT_URL,
          data: metadata,
        },
      })
      if (error) throw error
      setPendingVerification(true)
      setPendingOtpPurpose('signup')
      setShowOtpEntry(false)
      setOtp('')
      showMessage(`Enviamos um link de confirmação para ${email.trim()}. Abra a mensagem e toque em “Confirmar e acessar meus pedidos”.`, 'success')
    } catch (error) {
      showMessage(error.message === 'User already registered'
        ? 'Este e-mail já possui cadastro. Entre na sua conta para continuar.'
        : `Não foi possível criar sua conta: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault()
    const token = otp.replace(/\D/g, '')
    if (token.length !== 8) return showMessage('Digite os 8 números do código recebido.')
    setLoading(true)
    setMessage('')
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: 'email',
      })
      if (error) throw error
      if (!data.user) throw new Error('Não foi possível confirmar o acesso. Solicite um novo código.')
      const completedSignup = pendingOtpPurpose === 'signup'
      if (completedSignup && account === 'client') {
        const meta = data.user.user_metadata || {}
        const { error: profileSaveError } = await supabase.rpc('client_update_own_details', {
          p_full_name: meta.full_name || fullName.trim(),
          p_phone: meta.phone || getPhoneDigits(phone),
          p_postal_code: meta.postal_code || '',
          p_city: meta.city || 'São Paulo',
          p_state: meta.state || 'SP',
          p_street: meta.street || '',
          p_address_number: meta.address_number || '',
          p_address_complement: meta.address_complement || null,
          p_neighborhood: meta.neighborhood || null,
        })
        if (profileSaveError) throw new Error('Seu e-mail foi confirmado, mas não conseguimos salvar o endereço do cadastro: ' + profileSaveError.message)
      }
      if (completedSignup && ['professional', 'both'].includes(data.user.user_metadata?.account_type)) await persistProfessionalSignupServices(data.user)
      setPendingVerification(false)
      setOtp('')
      const { data: adminAccess, error: adminCheckError } = await supabase.rpc('is_current_user_admin')
      const hasAdminAccess = !adminCheckError && adminAccess === true
      setIsAdmin(hasAdminAccess)
      setAuthMode(null)
      setMessage('')
      setMessageType('')
      if (hasAdminAccess) {
        setCurrentPage('admin')
        await loadAdminRequests()
        window.scrollTo(0, 0)
      } else if (['client', 'both'].includes(data.user.user_metadata?.account_type) || (completedSignup && account === 'client')) {
        setCurrentPage('client-portal')
        window.scrollTo(0, 0)
      } else if (account === 'professional' || account === 'both') {
        window.localStorage.removeItem('servico-certo-auth-intended-area')
        await startProfessionalArea()
      } else if (completedSignup) {
        showMessage('Cadastro concluído! Seu perfil profissional foi enviado e ficará sujeito à ativação pela plataforma.', 'success')
      }
    } catch (error) {
      showMessage(`Não foi possível confirmar o código: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  async function handleResendOtp() {
    setLoading(true)
    setMessage('')
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: pendingOtpPurpose === 'signup',
          emailRedirectTo: AUTH_REDIRECT_URL,
        },
      })
      if (error) throw error
      showMessage('Enviamos um novo link de acesso para seu e-mail. Abra a mensagem e toque no botão de confirmação.', 'success')
    } catch (error) {
      showMessage(`Não foi possível reenviar o código: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  async function handleLogin(event) {
    event.preventDefault()
    if (!email.trim()) return showMessage('Informe seu e-mail.')
    setLoading(true)
    setMessage('')
    try {
      const { data: isBanned, error: banCheckError } = await supabase.rpc('check_banned_email', { p_email: email.trim() })
      if (banCheckError) throw banCheckError
      if (isBanned === true) {
        showMessage('Esta conta está bloqueada. Acredita que houve algum engano? Envie um e-mail para suporte@servicocerto.tec.br.')
        return
      }
      // Se o login foi iniciado a partir de uma solicitação, incorpora a seleção
      // ao link de acesso para que sobreviva mesmo quando abrir em outro navegador.
      let loginRedirectUrl = AUTH_REDIRECT_URL
      try {
        const rawResume = window.localStorage.getItem('servico-certo-resume-request')
        if (rawResume) {
          const resume = JSON.parse(rawResume)
          if (resume?.category && Array.isArray(resume.selectedServices)) {
            const redirect = new URL(AUTH_REDIRECT_URL)
            redirect.searchParams.set('sc_resume_category', resume.category)
            redirect.searchParams.set('sc_resume_services', JSON.stringify(resume.selectedServices))
            loginRedirectUrl = redirect.toString()
          }
        }
      } catch (resumeError) {
        console.warn('Não foi possível anexar a seleção da solicitação ao link de acesso.', resumeError)
      }
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false, emailRedirectTo: loginRedirectUrl },
      })
      if (error) throw error
      setPendingVerification(true)
      setPendingOtpPurpose('login')
      setShowOtpEntry(false)
      setOtp('')
      showMessage(`Enviamos um link de acesso para ${email.trim()}. Abra seu e-mail e toque no link para entrar.`, 'success')
    } catch (error) {
      const technicalMessage = String(error?.message || '')
      if (/signups not allowed for otp|user not found|email not found|not registered/i.test(technicalMessage)) {
        showMessage('Não encontramos uma conta com esse e-mail. Confira o endereço ou cadastre-se fazendo uma solicitação de serviço.')
      } else {
        showMessage('Não foi possível enviar o link de acesso agora. Confira o e-mail e tente novamente em alguns instantes.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`app-shell ${['professional', 'professional-setup'].includes(currentPage) ? 'professional-mode' : ''}`} id="inicio">
      <style>{`
        /* Acabamento visual consistente: cantos suaves em campos, cartões e painéis do site. */
        .app-shell input:not([type="checkbox"]):not([type="radio"]), .app-shell select, .app-shell textarea { border-radius: 12px !important; }
        .app-shell button:not(.nav-link):not(.portal-area-tab):not(.brand) { border-radius: 12px !important; }
        .app-shell [class*="-card"], .app-shell [class*="-box"], .app-shell [class*="-panel"], .app-shell [class*="-modal"], .app-shell .request-notice, .app-shell .request-summary { border-radius: 14px !important; }
        .app-shell .request-modal-client, .app-shell .auth-modal, .app-shell .auth-card, .app-shell .request-selected-category { border-radius: 18px; }
      `}</style>
      {currentPage !== 'auth-return' && <header className="site-header">
        <button type="button" className="brand" aria-label="Serviço Certo, início" onClick={() => { setCurrentPage('home'); setAuthMode(null); window.scrollTo(0,0) }} style={{border:0,background:'transparent',padding:0,cursor:'pointer'}}>
          <img className="brand-logo" src="/servico-certo-logo.jpg" alt="Serviço Certo" />
        </button>
        <nav className="desktop-nav" aria-label="Navegação principal">
          {currentPage === 'home' ? <><a className="nav-link active" href="#inicio">Início</a><a className="nav-link" href="#categorias">Serviços</a><a className="nav-link" href="#como-funciona">Como funciona</a></> : <button className="nav-link" onClick={() => {setCurrentPage('home');setAuthMode(null);window.scrollTo(0,0)}}>Home</button>}
        </nav>
        <div className="header-actions" style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'flex-end'}}>
          
          {currentPage === 'home' ? <>
            {authSessionReady && isAuthenticated && <div style={{position:'relative'}}>
              <button type="button" className="clean-client-login" aria-expanded={homeAccountMenuOpen} onClick={() => setHomeAccountMenuOpen(open => !open)}>Bem-vindo, {(currentUserDisplayName || ' ').trim().split(/\s+/)[0]}</button>
              {homeAccountMenuOpen && <div role="menu" style={{position:'absolute',right:0,top:'calc(100% + 8px)',zIndex:30,minWidth:150,padding:6,display:'grid',gap:4,background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,boxShadow:'0 8px 24px rgba(15,23,42,.14)'}}>
                <button type="button" role="menuitem" onClick={() => {setHomeAccountMenuOpen(false);if (isAdmin) {setCurrentPage('admin');loadAdminRequests()} else if (currentUserAccountLabel === 'profissional') {startProfessionalArea()} else {setCurrentPage('client-portal');setAuthMode(null)}window.scrollTo(0,0)}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#16324f',textAlign:'left',font:'inherit'}}>Minha conta</button>
                <button type="button" role="menuitem" onClick={async () => {setHomeAccountMenuOpen(false);await supabase.auth.signOut();setCurrentUserDisplayName('');setCurrentUserAccountLabel('');setEmail('');setIsAuthenticated(false);setIsAdmin(false);setCurrentPage('home');window.scrollTo(0,0)}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#b91c1c',textAlign:'left',font:'inherit'}}>Sair</button>
              </div>}
            </div>}
            {authSessionReady && !isAuthenticated && <button className="clean-client-login" onClick={() => openAuth('login','client',null)}>Entrar</button>}
          </> : currentPage === 'client-portal' && authSessionReady && isAuthenticated ? <div style={{position:'relative'}}>
            <button type="button" className="clean-client-login" aria-expanded={homeAccountMenuOpen} onClick={() => setHomeAccountMenuOpen(open => !open)}>Bem-vindo, {(currentUserDisplayName || '').trim().split(/\s+/)[0]}</button>
            {homeAccountMenuOpen && <div role="menu" style={{position:'absolute',right:0,top:'calc(100% + 8px)',zIndex:30,minWidth:160,padding:6,display:'grid',gap:4,background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,boxShadow:'0 8px 24px rgba(15,23,42,.14)'}}>
              <button type="button" role="menuitem" onClick={() => {setHomeAccountMenuOpen(false);setCurrentPage('client-details');window.scrollTo(0,0)}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#16324f',textAlign:'left',font:'inherit'}}>Meus dados</button>
              <button type="button" role="menuitem" onClick={async () => {setHomeAccountMenuOpen(false);await supabase.auth.signOut();setCurrentUserDisplayName('');setCurrentUserAccountLabel('');setEmail('');setIsAuthenticated(false);setIsAdmin(false);setCurrentPage('home');window.scrollTo(0,0)}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#b91c1c',textAlign:'left',font:'inherit'}}>Sair</button>
            </div>}
          </div> : currentPage === 'professional' && authSessionReady && isAuthenticated ? <div style={{position:'relative'}}>
            <button type="button" className="clean-client-login" aria-expanded={homeAccountMenuOpen} onClick={() => setHomeAccountMenuOpen(open => !open)}>Bem-vindo, {(currentUserDisplayName || '').trim().split(/\s+/)[0]}</button>
            {homeAccountMenuOpen && <div role="menu" style={{position:'absolute',right:0,top:'calc(100% + 8px)',zIndex:30,minWidth:160,padding:6,display:'grid',gap:4,background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,boxShadow:'0 8px 24px rgba(15,23,42,.14)'}}>
              <button type="button" role="menuitem" onClick={() => {setHomeAccountMenuOpen(false);setCurrentPage('professional-setup');window.scrollTo(0,0)}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#16324f',textAlign:'left',font:'inherit'}}>Meus dados</button>
              <button type="button" role="menuitem" onClick={async () => {setHomeAccountMenuOpen(false);await onSignOut()}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#b91c1c',textAlign:'left',font:'inherit'}}>Sair</button>
            </div>}
          </div> : currentPage === 'admin' && authSessionReady && isAuthenticated ? <div style={{position:'relative'}}>
            <button type="button" className="clean-client-login" aria-expanded={homeAccountMenuOpen} onClick={() => setHomeAccountMenuOpen(open => !open)}>Meu Perfil</button>
            {homeAccountMenuOpen && <div role="menu" style={{position:'absolute',right:0,top:'calc(100% + 8px)',zIndex:30,minWidth:160,padding:6,display:'grid',gap:4,background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,boxShadow:'0 8px 24px rgba(15,23,42,.14)'}}>
              <button type="button" role="menuitem" onClick={() => {setHomeAccountMenuOpen(false);setClientDetailsReturnPage('admin');setCurrentPage(currentUserAccountLabel === 'profissional' ? 'professional-setup' : 'client-details');window.scrollTo(0,0)}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#16324f',textAlign:'left',font:'inherit'}}>Meus dados</button>
              <button type="button" role="menuitem" onClick={async () => {setHomeAccountMenuOpen(false);await supabase.auth.signOut();setCurrentUserDisplayName('');setCurrentUserAccountLabel('');setEmail('');setIsAuthenticated(false);setIsAdmin(false);setCurrentPage('home');window.scrollTo(0,0)}} style={{padding:'10px 12px',border:0,borderRadius:8,background:'transparent',color:'#b91c1c',textAlign:'left',font:'inherit'}}>Sair</button>
            </div>}
          </div> : authSessionReady && isAuthenticated && currentUserDisplayName && <div className="auth-identity" style={{display:'flex',flexDirection:'column',alignItems:'flex-start',gap:3,fontSize:13,color:'#526171',flex:'1 0 100%',width:'100%',marginTop:14,paddingTop:10,borderTop:'1px solid #e8edf0',lineHeight:1.5}}>
            <div>Você está logado como <strong style={{color:'#17212b'}}>{(currentUserDisplayName || '').trim().split(/\s+/)[0]}</strong>.</div>
            <div>Não é você? <button type="button" onClick={async () => { await supabase.auth.signOut(); setCurrentUserDisplayName(''); setCurrentUserAccountLabel(''); setEmail(''); setIsAuthenticated(false); setIsAdmin(false); setCurrentPage('home'); window.scrollTo(0,0) }} style={{padding:0,border:0,background:'transparent',color:'#64748b',fontSize:12,textDecoration:'underline',cursor:'pointer'}}>Sair</button></div>
          </div>}
        </div>
      </header>}
      {isAdmin && authSessionReady && isAuthenticated && currentPage !== 'auth-return' && <nav aria-label="Atalhos administrativos" style={{maxWidth:1120,margin:'0 auto',padding:'12px 20px 0',display:'flex',gap:10,flexWrap:'wrap',alignItems:'center'}}>
        <button type="button" onClick={() => {setCurrentPage('admin');loadAdminRequests();setHomeAccountMenuOpen(false);window.scrollTo(0,0)}} style={{flex:'1 1 120px',minWidth:0,padding:'11px 16px',border:'1px solid '+(currentPage==='admin'?'#173b5e':'#dbe4ed'),borderRadius:14,background:currentPage==='admin'?'#173b5e':'#fff',color:currentPage==='admin'?'#fff':'#24415e',fontWeight:700,boxShadow:currentPage==='admin'?'0 4px 12px rgba(23,59,94,.16)':'0 2px 7px rgba(15,35,60,.05)',cursor:'pointer'}}>Administrativo</button>
        <button type="button" onClick={() => {setCurrentPage('reports');setHomeAccountMenuOpen(false);window.scrollTo(0,0)}} style={{flex:'1 1 120px',minWidth:0,padding:'11px 16px',border:'1px solid '+(currentPage==='reports'?'#b91c1c':'#dbe4ed'),borderRadius:14,background:currentPage==='reports'?'#b91c1c':'#fff',color:currentPage==='reports'?'#fff':'#24415e',fontWeight:700,boxShadow:currentPage==='reports'?'0 4px 12px rgba(185,28,28,.16)':'0 2px 7px rgba(15,35,60,.05)',cursor:'pointer'}}>Denúncias</button>
        <button type="button" onClick={() => {setCurrentPage('user-management');setHomeAccountMenuOpen(false);window.scrollTo(0,0)}} style={{flex:'1 1 150px',minWidth:0,padding:'11px 16px',border:'1px solid '+(currentPage==='user-management'?'#0f766e':'#dbe4ed'),borderRadius:14,background:currentPage==='user-management'?'#0f766e':'#fff',color:currentPage==='user-management'?'#fff':'#24415e',fontWeight:700,boxShadow:currentPage==='user-management'?'0 4px 12px rgba(15,118,110,.16)':'0 2px 7px rgba(15,35,60,.05)',cursor:'pointer'}}>Gerenciar usuários</button>
        <button type="button" onClick={() => {setCurrentPage('client-portal');setClientDetailsReturnPage('client-portal');setAuthMode(null);setHomeAccountMenuOpen(false);window.scrollTo(0,0)}} style={{flex:'1 1 120px',minWidth:0,padding:'11px 16px',border:'1px solid '+(['client-portal','client-request'].includes(currentPage)?'#16834b':'#dbe4ed'),borderRadius:14,background:['client-portal','client-request'].includes(currentPage)?'#16834b':'#fff',color:['client-portal','client-request'].includes(currentPage)?'#fff':'#24415e',fontWeight:700,boxShadow:['client-portal','client-request'].includes(currentPage)?'0 4px 12px rgba(22,131,75,.16)':'0 2px 7px rgba(15,35,60,.05)',cursor:'pointer'}}>Painel</button>
        <button type="button" onClick={() => {setClientDetailsReturnPage(currentPage==='professional'?'professional':'admin');setCurrentPage('client-details');setHomeAccountMenuOpen(false);window.scrollTo(0,0)}} style={{flex:'1 1 120px',minWidth:0,padding:'11px 16px',border:'1px solid '+(currentPage==='client-details'?'#64748b':'#dbe4ed'),borderRadius:14,background:currentPage==='client-details'?'#64748b':'#fff',color:currentPage==='client-details'?'#fff':'#24415e',fontWeight:700,boxShadow:'0 2px 7px rgba(15,35,60,.05)',cursor:'pointer'}}>Meus dados</button>
      </nav>}

      <main>
        {(currentPage === 'auth-return' || requestResumePending) ? <section role="status" aria-live="polite" style={{minHeight:'75vh',display:'grid',placeContent:'center',textAlign:'center',padding:24,color:'#334155'}}><div style={{width:34,height:34,border:'3px solid #e2e8f0',borderTopColor:'#2563eb',borderRadius:'50%',margin:'0 auto 18px',animation:'sc-auth-spin .8s linear infinite'}}/><h1 style={{fontSize:22,margin:'0 0 8px'}}>Carregando sua solicitação</h1><p style={{margin:0,color:'#64748b'}}>Estamos restaurando a categoria e os serviços que você selecionou...</p><style>{'@keyframes sc-auth-spin{to{transform:rotate(360deg)}}'}</style></section> : currentPage === 'client-portal' ? <ClientRequestsPortal sentConfirmation={clientRequestSent} onDismissSentConfirmation={() => setClientRequestSent(false)} showProfessionalTab={isAdmin} onAdminProfessionalSetup={isAdmin ? () => {setCurrentPage('professional-setup');window.scrollTo(0,0)} : undefined} onNewRequest={() => {requestFlowActiveRef.current = true;setCurrentPage('client-request');window.scrollTo(0,0)}} onEditDetails={() => {setCurrentPage('client-details');window.scrollTo(0,0)}} onSwitchAccount={startProfessionalArea} onSignOut={async () => {await supabase.auth.signOut();setEmail('');setCurrentPage('home');setIsAdmin(false);window.scrollTo(0,0)}}/> : currentPage === 'professional' ? <ProfessionalOpportunitiesPortal onSwitchToClient={() => { setCurrentPage('client-portal'); setAuthMode(null); window.scrollTo(0,0) }} onEditDetails={() => { setCurrentPage('professional-setup'); window.scrollTo(0,0) }} onSignOut={async () => { await supabase.auth.signOut(); setEmail(''); setCurrentPage('home'); setIsAdmin(false); window.scrollTo(0,0) }}/> : currentPage === 'professional-setup' ? <ProfessionalActivationForm services={services} servicesReady={servicesReady} isAdmin={isAdmin} onBack={() => { setCurrentPage('professional'); window.scrollTo(0, 0) }} onSaved={() => { setProfessionalAreaNotice(''); setCurrentPage('professional'); window.scrollTo(0, 0) }}/> : currentPage === 'client-request' ? <ClientRequestForm services={services} onBack={() => {requestFlowActiveRef.current = false;setCurrentPage('client-portal')}} onEditDetails={() => setCurrentPage('client-details')} onDone={() => {requestFlowActiveRef.current = false;setCurrentPage('client-portal');setClientRequestSent(true);window.scrollTo(0,0)}}/> : currentPage === 'client-details' ? <ClientAccountSettings onBack={() => setCurrentPage(clientDetailsReturnPage)} activateClientRole={clientDetailsReturnPage === 'professional' && !isAdmin} onContinue={() => {requestFlowActiveRef.current = true;setCurrentPage('client-request');window.scrollTo(0,0)}}/> : currentPage === 'client-demo' ? <ClientPortalDemo/> : currentPage === 'reports' ? <AdminReports onBack={() => {setCurrentPage('admin');loadAdminRequests();window.scrollTo(0,0)}}/> : currentPage === 'user-management' ? <AdminUserManagement onBack={() => {setCurrentPage('admin');loadAdminRequests();window.scrollTo(0,0)}}/> : currentPage === 'admin' ? <section className="admin-page" style={{maxWidth:1120,margin:'0 auto',padding:'40px 20px 100px',minHeight:'70vh'}}>
          <style>{'.admin-page{color:#203247}.admin-page button,.admin-page input:not([type=checkbox]),.admin-page select,.admin-page textarea{border-radius:12px!important}.admin-page button{font-weight:650;transition:transform .16s ease,box-shadow .16s ease}.admin-page button:not(:disabled):hover{transform:translateY(-1px);box-shadow:0 5px 14px rgba(15,35,60,.10)}.admin-page article{border-radius:18px!important}.admin-page .access-primary{background:#16834b!important;border-color:#16834b!important;color:#fff!important}.admin-page .admin-action-danger{background:#fff1f2!important;border:1px solid #fecdd3!important;color:#be123c!important}.admin-page .admin-action-warn{background:#fff7ed!important;border:1px solid #fed7aa!important;color:#9a3412!important}.admin-page .admin-tab{border:1px solid #e2e8f0!important;background:#fff!important;color:#475569!important;padding:10px 14px!important}.admin-page .admin-tab-active{background:#173b5e!important;border-color:#173b5e!important;color:#fff!important}.admin-page .admin-stat{border:1px solid #e2e8f0;border-radius:16px;background:#fff;padding:14px 16px;min-width:0}.admin-page .admin-stat strong{display:block;font-size:23px;line-height:1.1;margin-bottom:4px}.admin-page .admin-stat span{font-size:12px;color:#64748b}.admin-page .admin-photo-preview{width:74px;height:62px;object-fit:cover;border-radius:10px;border:1px solid #e2e8f0}.admin-page .admin-status{display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:999px;font-size:12px;font-weight:750}.admin-page .admin-panel-surface{border:1px solid #e5eaf0;border-radius:18px;background:linear-gradient(135deg,#fff 0%,#f8fbff 100%);padding:16px}'}</style>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-end',gap:16,flexWrap:'wrap',marginBottom:22}}>
            <div><span className="section-kicker">GESTÃO DO SERVIÇO CERTO</span>
              <h1 style={{fontSize:'clamp(2rem, 5vw, 3rem)',margin:'10px 0 6px',letterSpacing:'-0.035em'}}>Central de solicitações</h1>
              <p style={{color:'#64748b',margin:0,maxWidth:650}}>Modere novos pedidos, acompanhe oportunidades publicadas e consulte o histórico em áreas separadas.</p>
            </div>
            <button className="access-primary" onClick={loadAdminRequests} disabled={adminLoading}>{adminLoading?'Atualizando...':'↻ Atualizar painel'}</button>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12,marginBottom:22}}>
            <button type="button" className="admin-stat" aria-pressed={adminRequestView==='pending'} onClick={()=>setAdminRequestView('pending')} style={{textAlign:'left',cursor:'pointer',background:adminRequestView==='pending'?'#fff1f2':'#fff7f7',borderColor:'#fecaca',outline:adminRequestView==='pending'?'2px solid #dc2626':'none'}}>
              <strong style={{color:'#dc2626'}}>{adminRequests.filter(request=>['pending_review','needs_changes','email_unverified'].includes(request.status)).length+adminPhotoSubmissions.length}</strong><span style={{color:'#b91c1c',fontWeight:750}}>Aguardando ação</span>
            </button>
            <button type="button" className="admin-stat" aria-pressed={adminRequestView==='published'} onClick={()=>setAdminRequestView('published')} style={{textAlign:'left',cursor:'pointer',background:adminRequestView==='published'?'#dcfce7':'#f0fdf4',borderColor:'#bbf7d0',outline:adminRequestView==='published'?'2px solid #16a34a':'none'}}>
              <strong style={{color:'#15803d'}}>{adminRequests.filter(request=>['open','reserved','in_progress','completed'].includes(request.status)).length}</strong><span style={{color:'#166534',fontWeight:750}}>Publicadas</span>
            </button>
            <button type="button" className="admin-stat" aria-pressed={adminRequestView==='inactive'} onClick={()=>setAdminRequestView('inactive')} style={{textAlign:'left',cursor:'pointer',background:adminRequestView==='inactive'?'#e0f2fe':'#f1f5f9',borderColor:'#cbd5e1',outline:adminRequestView==='inactive'?'2px solid #64748b':'none'}}>
              <strong style={{color:'#475569'}}>{adminRequests.filter(request=>['archived','client_inactive'].includes(request.status)).length}</strong><span style={{color:'#475569',fontWeight:750}}>Desativadas</span>
            </button>
          </div>
          {adminRequestView==='pending' && adminPhotoSubmissions.length>0 && <div style={{display:'grid',gap:14,marginBottom:18}}>
            <h2 style={{fontSize:16,margin:'0 0 2px',color:'#b91c1c'}}>Fotos aguardando moderação · {adminPhotoSubmissions.length}</h2>
            {adminPhotoSubmissions.map(photo=><article key={photo.id} style={{padding:16,border:'1px solid #fecaca',borderRadius:16,background:'#fffafa',display:'grid',gap:10}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
                <div><strong>Pedido #{photo.request_id} · {photo.category_name || photo.request_title}</strong><div style={{fontSize:13,color:'#64748b'}}>Cliente: {photo.client_name || 'Não informado'} · Enviada em {new Date(photo.created_at).toLocaleDateString('pt-BR')}</div></div>
              </div>
              {photo.photo_url ? <a href={photo.photo_url} target="_blank" rel="noreferrer" style={{display:'block',width:'fit-content'}}><img src={photo.photo_url} alt={'Foto adicional do pedido '+photo.request_id} style={{width:'100%',maxWidth:360,maxHeight:300,objectFit:'contain',borderRadius:14,border:'1px solid #e2e8f0',background:'#f8fafc'}}/></a> : <div style={{padding:12,borderRadius:12,background:'#fff1f2',color:'#9f1239',fontSize:13}}>Não foi possível carregar a prévia desta foto. Atualize o painel ou confira o arquivo no armazenamento.</div>}
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <button className="access-primary" disabled={adminLoading} onClick={async()=>{setAdminLoading(true);const {error}=await supabase.rpc('admin_moderate_request_photo',{p_photo_id:photo.id,p_action:'approve',p_reason:null});if(error)setAdminError('Não foi possível aprovar a foto: '+error.message);await loadAdminRequests();setAdminLoading(false)}}>Aprovar foto</button>
                <button className="admin-action-danger" disabled={adminLoading} onClick={async()=>{const reason=window.prompt('Motivo da recusa (opcional):');if(reason===null)return;setAdminLoading(true);const {error}=await supabase.rpc('admin_moderate_request_photo',{p_photo_id:photo.id,p_action:'reject',p_reason:reason||null});if(error)setAdminError('Não foi possível recusar a foto: '+error.message);await loadAdminRequests();setAdminLoading(false)}}>Recusar foto</button>
              </div>
            </article>)}
          </div>}
          {adminRequestView==='pending' || adminRequestView==='published' || adminRequestView==='inactive' ? <></> : null}
          {adminRequestView==='photos' ? <div style={{display:'grid',gap:14}}>
            {adminPhotoSubmissions.length===0 ? <div style={{padding:24,border:'1px solid #e2e8f0',borderRadius:16}}>Nenhuma foto aguardando moderação.</div> : adminPhotoSubmissions.map(photo=><article key={photo.id} style={{padding:16,border:'1px solid #e2e8f0',borderRadius:16,background:'#fff',display:'grid',gap:10}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
                <div><strong>Pedido #{photo.request_id} · {photo.category_name || photo.request_title}</strong><div style={{fontSize:13,color:'#64748b'}}>Cliente: {photo.client_name || 'Não informado'} · Enviada em {new Date(photo.created_at).toLocaleDateString('pt-BR')}</div></div>
                <button type="button" className="nav-link" aria-expanded={adminExpandedPhotoIds.includes(photo.id)} onClick={() => setAdminExpandedPhotoIds(current => current.includes(photo.id) ? current.filter(id => id !== photo.id) : [...current,photo.id])} style={{fontSize:12,padding:'6px 10px',whiteSpace:'nowrap'}}>{adminExpandedPhotoIds.includes(photo.id) ? 'Recolher' : 'Ver detalhes'}</button>
              </div>
              {photo.photo_url ? <a href={photo.photo_url} target="_blank" rel="noreferrer" style={{display:'block',width:'fit-content'}}><img src={photo.photo_url} alt={'Foto adicional do pedido '+photo.request_id} style={{width:'100%',maxWidth:360,maxHeight:300,objectFit:'contain',borderRadius:14,border:'1px solid #e2e8f0',background:'#f8fafc'}}/></a> : <div style={{padding:12,borderRadius:12,background:'#fff1f2',color:'#9f1239',fontSize:13}}>Não foi possível carregar a prévia desta foto. Atualize o painel ou confira o arquivo no armazenamento.</div>}
              {adminExpandedPhotoIds.includes(photo.id) && <>
                <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                  <button className="access-primary" disabled={adminLoading} onClick={async()=>{setAdminLoading(true);const {error}=await supabase.rpc('admin_moderate_request_photo',{p_photo_id:photo.id,p_action:'approve',p_reason:null});if(error)setAdminError('Não foi possível aprovar a foto: '+error.message);await loadAdminRequests();setAdminLoading(false)}}>Aprovar foto</button>
                  <button className="nav-link" disabled={adminLoading} onClick={async()=>{const reason=window.prompt('Motivo da recusa (opcional):');if(reason===null)return;setAdminLoading(true);const {error}=await supabase.rpc('admin_moderate_request_photo',{p_photo_id:photo.id,p_action:'reject',p_reason:reason||null});if(error)setAdminError('Não foi possível recusar a foto: '+error.message);await loadAdminRequests();setAdminLoading(false)}}>Recusar foto</button>
                </div>
              </>}
            </article>)}
          </div> : <>
          {adminError && <div className="auth-message error" role="alert">{adminError}</div>}
          {adminSuccess && <div role="status" style={{padding:'11px 14px',marginBottom:14,borderRadius:10,background:'#eaf6ef',color:'#17633d',fontWeight:600}}>{adminSuccess}</div>}
          {adminLoading && adminRequests.length===0 ? <p>Carregando solicitações...</p> : adminRequests.filter(request=>adminRequestView==='inactive'?['archived','client_inactive'].includes(request.status):adminRequestView==='published'?['open','reserved','in_progress','completed'].includes(request.status):['pending_review','needs_changes','email_unverified'].includes(request.status)).length===0 ? <div style={{padding:24,border:'1px solid #e2e8f0',borderRadius:16}}>{adminRequestView==='inactive'?'Nenhuma solicitação desativada.':adminRequestView==='published'?'Nenhuma oportunidade publicada ainda.':'Nenhum pedido aguardando ação.'}</div> : <div style={{display:'grid',gap:16}}>
            <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',padding:'12px 14px',border:'1px solid #dbe4ed',borderRadius:14,background:'#f8fafc'}}>
              <label style={{display:'inline-flex',alignItems:'center',gap:8,fontWeight:700,fontSize:13,cursor:'pointer'}}>
                <input type="checkbox" aria-label="Selecionar todos os pedidos desta lista" checked={adminRequests.filter(request=>adminRequestView==='inactive'?['archived','client_inactive'].includes(request.status):adminRequestView==='published'?['open','reserved','in_progress','completed'].includes(request.status):['pending_review','needs_changes','email_unverified'].includes(request.status)).filter(request=>request.id>0&&['pending_review','needs_changes','open'].includes(request.status)).length>0&&adminRequests.filter(request=>adminRequestView==='inactive'?['archived','client_inactive'].includes(request.status):adminRequestView==='published'?['open','reserved','in_progress','completed'].includes(request.status):['pending_review','needs_changes','email_unverified'].includes(request.status)).filter(request=>request.id>0&&['pending_review','needs_changes','open'].includes(request.status)).every(request=>selectedAdminRequestIds.includes(Number(request.id)))} onChange={event=>{const eligible=adminRequests.filter(request=>adminRequestView==='inactive'?['archived','client_inactive'].includes(request.status):adminRequestView==='published'?['open','reserved','in_progress','completed'].includes(request.status):['pending_review','needs_changes','email_unverified'].includes(request.status)).filter(request=>request.id>0&&['pending_review','needs_changes','open'].includes(request.status)).map(request=>Number(request.id));setSelectedAdminRequestIds(current=>event.target.checked?Array.from(new Set([...current.map(Number),...eligible])):current.filter(id=>!eligible.includes(Number(id))))}}/>
                Selecionar todos os pedidos elegíveis
              </label>
              <span style={{fontSize:12,color:'#64748b'}}>{selectedAdminRequestIds.length} selecionado(s)</span>
              <button type="button" className="access-primary" disabled={adminLoading||!selectedAdminRequestIds.length} onClick={()=>bulkModerateRequests('publish')}>Aprovar selecionados</button>
              <button type="button" className="admin-action-warn" disabled={adminLoading||!selectedAdminRequestIds.length} onClick={()=>bulkModerateRequests('archive')}>Desativar selecionados</button>
            </div>
            {adminRequests.filter(request=>adminRequestView==='inactive'?['archived','client_inactive'].includes(request.status):adminRequestView==='published'?['open','reserved','in_progress','completed'].includes(request.status):['pending_review','needs_changes','email_unverified'].includes(request.status)).map(request=><article key={request.id} style={{padding:22,border:'1px solid '+(request.status==='pending_review'?'#fed7aa':request.status==='needs_changes'?'#fde68a':request.status==='open'?'#bfdbfe':request.status==='rejected'?'#fecdd3':'#e2e8f0'),borderLeft:'4px solid '+(request.status==='pending_review'?'#f59e0b':request.status==='needs_changes'?'#eab308':request.status==='open'?'#3b82f6':request.status==='rejected'?'#e11d48':'#cbd5e1'),borderRadius:18,background:request.status==='pending_review'?'#fffdfa':'#fff',boxShadow:'0 7px 22px rgba(15,35,60,.045)'}}> 
              <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap',alignItems:'center'}}>
                <div style={{display:'flex',gap:10,alignItems:'center'}}>
                  {['pending_review','needs_changes','open'].includes(request.status) && request.id>0 && <input type="checkbox" aria-label={'Selecionar pedido '+request.id} checked={selectedAdminRequestIds.includes(Number(request.id))} onChange={event=>setSelectedAdminRequestIds(current=>event.target.checked?Array.from(new Set([...current.map(Number),Number(request.id)])):current.filter(id=>Number(id)!==Number(request.id)))}/>}
                  <strong>Pedido #{request.id} · {request.category_name||request.title}</strong>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',justifyContent:'flex-end'}}>
                  <span style={{fontSize:12,fontWeight:700,padding:'6px 10px',borderRadius:999,background:request.status==='pending_review'?'#fff7ed':'#f1f5f9',color:request.status==='pending_review'?'#c2410c':'#475569'}}>{({email_unverified:'E-mail ainda não confirmado',pending_review:'Aguardando análise',needs_changes:'Aguardando ajustes',open:'Publicado',reserved:'Reservado',rejected:'Recusado',archived:'Arquivado',client_inactive:'Desativado pelo cliente',in_progress:'Em andamento',completed:'Concluído',cancelled:'Cancelado'})[request.status]||request.status}</span>
                  <button type="button" className="nav-link" aria-expanded={adminExpandedRequestIds.includes(request.id)} onClick={() => setAdminExpandedRequestIds(current => current.includes(request.id) ? current.filter(id => id !== request.id) : [...current,request.id])} style={{fontSize:12,padding:'6px 10px',whiteSpace:'nowrap'}}>{adminExpandedRequestIds.includes(request.id) ? 'Recolher' : 'Ver detalhes'}</button>
                </div>
              </div>
              {request.description && <p style={{margin:'10px 0 0',fontSize:13,color:'#526171',lineHeight:1.45,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{request.description}</p>}
              <div style={{display:'flex',alignItems:'center',gap:8,marginTop:10,flexWrap:'wrap'}}><span style={{fontSize:11,fontWeight:700,color:request.photo_urls?.length?'#166534':'#64748b',background:request.photo_urls?.length?'#ecfdf5':'#f1f5f9',borderRadius:999,padding:'5px 9px'}}>{request.photo_urls?.length ? `${request.photo_urls.length} foto(s) anexada(s)` : 'Sem fotos anexadas'}</span>{request.photo_urls?.length>0&&request.photo_urls.slice(0,3).map((url,index)=><a key={url} href={url} target="_blank" rel="noreferrer"><img className="admin-photo-preview" src={url} alt={`Prévia da foto ${index+1} do pedido ${request.id}`}/></a>)}</div>
              {adminExpandedRequestIds.includes(request.id) && <>
              {request.status==='email_unverified' && <p style={{margin:'12px 0',padding:'10px 12px',borderRadius:10,background:'#fff7ed',color:'#9a3412',fontSize:13}}>Solicitação recebida para testes. O cliente ainda precisa confirmar o e-mail. Ela permanece privada e não será encaminhada aos profissionais até a confirmação e sua aprovação.</p>}
              <p style={{margin:'12px 0',whiteSpace:'pre-wrap'}}>{request.description}</p>
              <div style={{fontSize:13,color:'#64748b',display:'grid',gap:5}}>
                <span>Cliente: {request.client_name||'Não informado'}</span>
                <span>Telefone: {request.client_phone||'Não informado'} · E-mail: {request.client_email||'Não informado'}</span>
                <span>Região: {request.neighborhood_name||'Não informada'} · Recebido: {new Date(request.created_at).toLocaleString('pt-BR')}</span>
              </div>
              {request.photo_urls?.length > 0 && <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:14}}>{request.photo_urls.map((url,index)=><a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={'Foto do pedido '+request.id+' '+(index+1)} style={{width:112,height:88,objectFit:'cover',borderRadius:10,border:'1px solid #e2e8f0'}}/></a>)}</div>}
              {request.status==='archived' ? <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:18}}><button className="access-primary" disabled={adminLoading} onClick={()=>moderateRequest(request.id,'restore')}>Reativar publicação</button></div> : request.status==='client_inactive' ? <p style={{margin:'12px 0 0',fontSize:13,color:'#64748b'}}>Desativada pelo cliente. Somente o próprio cliente pode reativá-la pelo portal dele.</p> : ['pending_review','needs_changes','open'].includes(request.status) ? <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:18}}>
                <button className="access-primary" onClick={()=>moderateRequest(request.id,'publish')}>✓ Aprovar e publicar</button>
                <button className="nav-link" onClick={()=>moderateRequest(request.id,'reserve')}>Reservar</button>
                <button className="admin-action-warn" onClick={()=>moderateRequest(request.id,'request_changes')}>Pedir ajustes</button>
                <button className="nav-link" onClick={()=>moderateRequest(request.id,'archive')}>{request.status==='open'?'Desativar oportunidade':'Arquivar'}</button>
                <button className="admin-action-danger" onClick={()=>moderateRequest(request.id,'reject')}>✕ Recusar</button>
              </div> : ['reserved','in_progress','completed'].includes(request.status) ? <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:18}}><button className="admin-action-warn" disabled={adminLoading} onClick={()=>moderateRequest(request.id,'archive')}>Desativar publicação</button></div> : null}
              </>}
            </article>)}
          </div>}
          </>}
        </section> : currentPage === 'home' ? <>
        <section className="clean-hero clean-hero-simple" id="inicio">
          <div className="clean-hero-copy">
            <div className="hero-headline-equal"><h1 style={{fontFamily:"'Palatino Linotype', 'Book Antiqua', Georgia, serif",fontSize:"clamp(3rem, 7vw, 5.2rem)",fontWeight:700,fontStyle:"italic",lineHeight:0.98,letterSpacing:"-0.055em",color:"#16324f",textShadow:"0 2px 0 rgba(255,255,255,.35)",margin:0}}>Unindo quem precisa</h1><h1 style={{fontFamily:"'Palatino Linotype', 'Book Antiqua', Georgia, serif",fontSize:"clamp(3rem, 7vw, 5.2rem)",fontWeight:700,fontStyle:"italic",lineHeight:0.98,letterSpacing:"-0.055em",color:"#0f766e",textShadow:"0 2px 0 rgba(255,255,255,.35)",margin:0}}>a quem sabe fazer.</h1></div>
            <p>Encontre profissionais qualificados para resolver seu problema com rapidez, segurança e preço justo.</p>
          </div>
        </section>

        {requestOpen && !expandedCategory && <div className="request-modal-backdrop" onClick={closeRequestToSelectedCategory}>
          <section className="request-modal-client" id="solicitar-servico" aria-label="Solicitar um serviço" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <button type="button" className="request-close" onClick={closeRequestToSelectedCategory} aria-label="Voltar à seleção de serviços">×</button>
            {requestStep === 'email' && <div className="request-confirm">
              <span className="section-kicker">ANTES DE CONTINUAR</span>
              <h2>Informe seu e-mail</h2>
              <p>Vamos verificar se você já tem uma conta para facilitar seu pedido.</p>
              <form className="request-form" onSubmit={continueWithRequestEmail}>
                <label>E-mail<input type="email" value={requestEmail} onChange={e => setRequestEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="email" autoCapitalize="none" required/></label>
                {requestNotice && <div className="request-notice" role="alert">{requestNotice}</div>}
                <button className="request-submit" type="submit" disabled={requestEmailChecking}>{requestEmailChecking ? 'Verificando...' : 'Continuar'} <Icon name="arrow" size={18}/></button>
              </form>
            </div>}
            {requestStep === 'details' && <>
              <span className="section-kicker">SOLICITAR ORÇAMENTO</span>
              
              <form className="request-form" autoComplete="off" noValidate onSubmit={submitServiceRequest}>
                {!requestSelectionConfirmed && <>
                  <div className="request-category-field">
                    <div className="request-field-title">Categoria selecionada</div>
                    {requestCategory ? <button type="button" className="request-selected-category" aria-expanded={requestCategoryExpanded} onClick={() => setRequestCategoryExpanded(value => !value)}>
                      <span><small><span className="request-selected-line">Você selecionou <b className="request-selected-value">{requestCategory}</b></span>{requestCategory === 'Ar-condicionado' ? <>{requestSelectedServices.filter(item => item.startsWith('Aparelho: ')).map((item, index) => <span key={'aparelho-' + index} className="request-selected-line">Já tem o aparelho: <b className="request-selected-value">{item.replace(/^Aparelho: /, '')}</b></span>)}{requestSelectedServices.filter(item => item.startsWith('Equipamento: ')).map((item, index) => <span key={'equip-' + index} className="request-selected-line">Tipo de equipamento: <b className="request-selected-value">{item.replace(/^Equipamento: /, '')}</b></span>)}{requestSelectedServices.filter(item => item.startsWith('Serviço: ')).map((item, index) => <span key={'service-' + index} className="request-selected-line">Serviço: <b className="request-selected-value">{item.replace(/^Serviço: /, '')}</b></span>)}</> : requestSelectedServices.length ? requestSelectedServices.map((item, index) => <span key={index} className="request-selected-line"><b className="request-selected-value">{item.replace(/^Serviço: /, '')}</b></span>) : 'Nenhum serviço selecionado'}</small></span>
                      <span>{requestCategoryExpanded ? 'Fechar' : 'Alterar'} <Icon name="arrow" size={16}/></span>
                    </button> : <button type="button" className="request-selected-category" onClick={() => setRequestCategoryExpanded(true)}><b>Escolher categoria</b><span>Selecionar <Icon name="arrow" size={16}/></span></button>}
                    {requestCategoryExpanded && <div className="request-category-change" role="list">
                      {services.filter(s => s.active && s.dbAvailable).map(s => <button type="button" key={s.id} className={requestCategory === s.name ? 'selected' : ''} onClick={() => {setRequestCategory(s.name);setRequestSelectedServices([]);setRequestCategoryExpanded(false);setRequestOpen(false);setExpandedCategory(s.name);window.scrollTo({top:0,behavior:'smooth'})}}>
                        <b>{s.name}</b><small>{s.description}</small>
                      </button>)}
                    </div>}
                  </div>
                  {requestCategory && <div className="category-service-catalog">
                    <h4>O que você precisa?</h4>
                    <p>Selecione os serviços específicos para encontrarmos profissionais que atendam exatamente ao que você procura.</p>
                    <ServiceOptionsPicker category={requestCategory} value={requestSelectedServices} onChange={setRequestSelectedServices} idPrefix="request-service" showUnknownEquipment/>
                  </div>}
                </>}
                <label>Breve relato do serviço (opcional)
                  <textarea value={requestDescription} onChange={e => setRequestDescription(e.target.value)} placeholder="Se quiser, conte um pouco mais sobre o que precisa ser feito" rows="4" maxLength="1200"/>
                  <small>Se enviar uma descrição ou fotos, sua solicitação passará por análise antes de ser distribuída.</small>
                </label>
                <div className="request-upload">
                  <b>Fotos do serviço <small>(opcional)</small></b>
                  <small>Você pode anexar até 5 imagens, com até 5 MB cada. JPG, PNG, WebP e HEIC/HEIF.</small>
                  <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:10}}>
                    <button type="button" onClick={openRequestCameraCapture}>Tirar foto</button>
                    <button type="button" onClick={() => { requestPhotoPickerReturnGuardRef.current = false; if (requestPhotoPickerGuardTimerRef.current) window.clearTimeout(requestPhotoPickerGuardTimerRef.current); requestPhotoPickerActiveRef.current = true; document.getElementById('request-photos')?.click() }}>Escolher da galeria</button>
                  </div>
                  <input id="request-photos" aria-label="Adicionar fotos do serviço (opcional)" type="file" accept="image/*" multiple style={{display:'none'}} onChange={handleRequestPhotoSelection} onCancel={cancelRequestPhotoPicker}/>
                  {requestPhotos.length > 0 && <div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:12}}>
                    {requestPhotos.map((file,index) => <div key={file.name + file.lastModified + index} style={{position:'relative',width:104}}>
                      <img src={URL.createObjectURL(file)} alt={'Foto selecionada '+(index+1)} style={{width:104,height:104,objectFit:'cover',borderRadius:10,border:'1px solid #e2e8f0'}}/>
                      <button type="button" onClick={() => removeRequestPhoto(index)} aria-label={'Remover foto '+(index+1)} title="Remover foto" style={{position:'absolute',top:-8,right:-8,width:26,height:26,borderRadius:'50%',border:0,background:'#dc2626',color:'#fff',fontWeight:800,cursor:'pointer'}}>×</button>
                    </div>)}
                  </div>}
                </div>
                {requestCameraOpen && <div role="dialog" aria-modal="true" aria-label="Câmera do serviço" style={{position:'fixed',inset:0,zIndex:12000,background:'#0b1220',display:'flex',flexDirection:'column',justifyContent:'center',alignItems:'center',padding:'max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom))'}}>
                  <div style={{width:'100%',maxWidth:560,display:'flex',justifyContent:'space-between',alignItems:'center',color:'#fff',marginBottom:12}}>
                    <strong style={{fontSize:17}}>Tirar foto do serviço</strong>
                    <button type="button" onClick={() => setRequestCameraOpen(false)} aria-label="Fechar câmera" style={{border:0,borderRadius:999,width:42,height:42,background:'rgba(255,255,255,.16)',color:'#fff',fontSize:27,lineHeight:1}}>×</button>
                  </div>
                  <video ref={requestCameraVideoRef} autoPlay muted playsInline style={{width:'100%',maxWidth:560,maxHeight:'68vh',objectFit:'contain',borderRadius:14,background:'#000'}}/>
                  {requestCameraError && <p role="alert" style={{width:'100%',maxWidth:560,color:'#fff',background:'#7f1d1d',padding:12,borderRadius:10,lineHeight:1.45}}>{requestCameraError}</p>}
                  <div style={{width:'100%',maxWidth:560,display:'flex',justifyContent:'center',gap:12,marginTop:16}}>
                    <button type="button" onClick={() => setRequestCameraOpen(false)} style={{padding:'13px 18px',borderRadius:999,border:'1px solid rgba(255,255,255,.35)',background:'transparent',color:'#fff',fontWeight:650}}>Cancelar</button>
                    <button type="button" onClick={captureRequestCameraPhoto} disabled={!requestCameraReady || Boolean(requestCameraError)} style={{padding:'13px 24px',border:0,borderRadius:999,background:'#25845a',color:'#fff',fontWeight:750,opacity:requestCameraError ? .5 : 1}}>Capturar foto</button>
                  </div>
                </div>}
                {!isAuthenticated && <div className="request-two-cols">
                  <label>Nome<input type="text" name="request-person-label" value={requestName} onChange={e => setRequestName(e.target.value)} placeholder="Digite seu nome" autoComplete="off" required/></label>
                  <label>Telefone<input type="tel" inputMode="tel" name="request-phone-local" value={requestPhone} onChange={e => handleRequestPhoneChange(e.target.value)} placeholder="(11) 99999-9999" maxLength="20" autoComplete="tel" autoCapitalize="off" spellCheck={false} aria-invalid={Boolean(requestPhoneError)} aria-describedby="request-phone-help" required/></label>{requestPhoneError && <small id="request-phone-help" role="alert" style={{color:'var(--danger, #c62828)'}}>{requestPhoneError}</small>}
                </div>}
                {isAuthenticated && <p className="form-help">Seus dados de contato serão utilizados diretamente do seu cadastro.</p>}
                <div className="request-location-field request-cep-field">
                  <label htmlFor="request-cep">CEP do local do serviço</label>
                  <input id="request-cep" type="text" name="service-cep" inputMode="numeric" value={requestCep} onChange={e => { const digits = e.target.value.replace(/\D/g, '').slice(0, 8); const value = digits.length > 5 ? digits.slice(0, 5) + '-' + digits.slice(5) : digits; setRequestCep(value); setRequestCepResult(null); setRequestCepError(''); setRequestStreet(''); setRequestAddress(''); setRequestAddressNumber(''); setRequestAddressComplement(''); setRequestNotice(''); if (digits.length === 8) lookupRequestCep(value) }} onBlur={() => { if (requestCep.replace(/\D/g, '').length === 8 && !requestCepResult && !requestCepLoading) lookupRequestCep() }} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (!requestCepResult && !requestCepLoading) lookupRequestCep() } }} placeholder="00000-000" autoComplete="postal-code" maxLength={9} aria-describedby="request-cep-help" required/>
                  <small id="request-cep-help">Informe o CEP do endereço onde o serviço será realizado. Pode ser sua casa, uma empresa ou o endereço de outra pessoa; não precisa ser seu endereço residencial.</small>
                  {requestCepLoading && <small role="status">Consultando CEP...</small>}
                  {requestCepError && <small className="request-cep-error" role="alert">{requestCepError}</small>}
                  {requestCepResult && requestCepResult.allowed && <>
                    <div className="request-cep-result is-allowed" role="status"><strong>Endereço localizado</strong></div>
                    <label htmlFor="request-address-street">Rua / avenida</label>
                    <input id="request-address-street" type="text" value={requestStreet || 'Logradouro não informado pelo CEP'} readOnly aria-readonly="true" style={{background:'#f1f5f9',color:'#64748b',opacity:1,cursor:'not-allowed'}}/>
                    <label htmlFor="request-address-number">Número</label>
                    <input id="request-address-number" type="text" value={requestAddressNumber} onChange={e => setRequestAddressNumber(e.target.value)} placeholder="Número do imóvel" autoComplete="address-line2" required/>
                    <label htmlFor="request-address-complement">Complemento (opcional)</label>
                    <input id="request-address-complement" type="text" value={requestAddressComplement} onChange={e => setRequestAddressComplement(e.target.value)} placeholder="Apartamento, bloco, casa..."/>
                  </>}
                  {requestCepResult && !requestCepResult.allowed && <div className="request-cep-result is-blocked" role="status"><strong>Fora da área de atendimento</strong><span>{requestCepResult.neighborhood || 'Bairro não informado pela busca'} — {requestCepResult.city}/{requestCepResult.state}</span></div>}
                </div>
                <label className="terms-accept"><input type="checkbox" checked={requestTermsAccepted} onChange={e => setRequestTermsAccepted(e.target.checked)} required/> <span>Ao continuar, confirmo que li e concordo com os <a className="terms-link" href="/termos-de-uso.html" target="_blank" rel="noreferrer">Termos de Uso</a> e a <a className="terms-link" href="/politica-de-privacidade.html" target="_blank" rel="noreferrer">Política de Privacidade</a>.</span></label>
                {requestNotice && <div className="request-notice" role="status">{requestNotice}</div>}
                <button className="request-submit" type="submit" disabled={requestBusy}>{requestBusy ? 'Enviando...' : 'Enviar solicitação'} <Icon name="arrow" size={18}/></button>
              </form>
            </>}
            {requestStep === 'verify' && <div className="request-confirm">
              <span className="request-confirm-icon"><Icon name="mail" size={28}/></span><span className="section-kicker">VALIDAÇÃO DO PEDIDO</span>
              <h2>Valide seu pedido por e-mail</h2><p>Enviamos um link para <b>{requestEmail}</b>. Clique nele para confirmar seu endereço de e-mail e validar sua solicitação.</p>
              {requestNotice && <div className="request-notice" role="status">{requestNotice}</div>}
              <p className="request-final-note">Se você não confirmar seu e-mail, seu pedido não será enviado aos profissionais. Confira também a pasta de spam caso a mensagem não apareça na caixa de entrada.</p>
            </div>}
            {requestStep === 'complete' && <div className="request-confirm">
              <span className="request-confirm-icon"><Icon name="check" size={28}/></span><span className="section-kicker">E-MAIL CONFIRMADO</span>
              <h2>Seu acesso está pronto!</h2>
              <p>Recebemos sua solicitação. Ela ficará em análise pela equipe do Serviço Certo e só será exibida aos profissionais depois da aprovação.</p>
              {clientRequest && <div className="request-summary"><b>{clientRequest.category}</b><p>{clientRequest.description}</p><small>Protocolo #{clientRequest.requestId} · Em análise</small></div>}
              <button className="request-submit" onClick={() => setRequestOpen(false)}>Voltar ao Serviço Certo</button>
            </div>}
          </section>
        </div>}

        <section className="clean-categories" id="categorias">
          <div className="clean-section-heading"><div><h2>Selecione o que você precisa</h2></div></div>
          {expandedCategory ? (
            <div className="photo-category-page">
              <button type="button" className="photo-category-back" onClick={returnToCategorySelection}>← Voltar às categorias</button>
              {services.filter(service=>normalizeServiceName(service.name)===normalizeServiceName(expandedCategory)).map(service=>(
                <article className="photo-category-detail-page" key={service.id}>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                  <div className="category-service-catalog"><h4>O que você precisa?</h4><p>Selecione os serviços específicos para encontrarmos profissionais que atendam exatamente ao que você procura.</p><ServiceOptionsPicker category={service.name} value={requestSelectedServices} onChange={setRequestSelectedServices} idPrefix="client-service" showUnknownEquipment/></div>
                  {requestNotice && expandedCategory === service.name && <div className="request-notice" role="alert">{requestNotice}</div>}
                  <button type="button" onClick={()=>chooseCategory(service)}>Continuar com estes serviços <Icon name="arrow" size={15}/></button>
                </article>
              ))}
                        </div>
          ) : (
            <>
              <div className="photo-category-grid">
                {services.filter(service=>service.active).slice(0,8).map((service,index)=>(
                  <div key={service.id} className="photo-category-item">
                    <button type="button" className="photo-category-card" onClick={()=>{setExpandedCategory(service.name);window.scrollTo({top:document.getElementById('categorias')?.offsetTop||0,behavior:'smooth'})}} aria-label={`Ver serviços de ${service.name}`}>
                      <img src={service.image} alt={`Profissional realizando serviço de ${service.name}`} loading={index < 2 ? "eager" : "lazy"} decoding="async" fetchPriority={index < 2 ? "high" : "auto"} width="800" height="600"/>
                      <span className="photo-category-name">{service.name}</span>
                    </button>
                  </div>
                ))}
              </div>
              
            </>
          )}
        </section>


        {!expandedCategory && !requestOpen && !authMode && <section className="professional-invite"><span>É profissional?</span><button onClick={() => {startProfessionalArea();window.scrollTo(0,0)}}>Conheça a área para profissionais <Icon name="arrow" size={17}/></button></section>}

        <section className={`access-section ${authMode ? 'modal-host' : 'modal-hidden'}`} id="acesso">
          <div className="access-heading"><span className="section-kicker">ACESSO</span><h2>Entre na sua conta.</h2></div>
          <div className="access-layout">
            <div className="account-choice">
              <button className={account === 'client' ? 'choice-card selected' : 'choice-card'} onClick={() => {setAccount('client');setSelectedCategory(null)}}><span className="choice-number">01</span><span><b>Quero contratar</b><small>Estou procurando um profissional.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              <button className={account === 'professional' ? 'choice-card selected' : 'choice-card'} onClick={() => setAccount('professional')}><span className="choice-number">02</span><span><b>Quero trabalhar</b><small>Quero oferecer meus serviços.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              <button className={account === 'both' ? 'choice-card selected' : 'choice-card'} onClick={() => setAccount('both')}><span className="choice-number">03</span><span><b>Quero os dois</b><small>Contratar e também trabalhar.</small></span><span className="choice-check"><Icon name="check" size={16}/></span></button>
              {(account === 'professional' || account === 'both') && <label className="category-select">Sua especialidade<select value={selectedCategory?.id || ''} onChange={e => setSelectedCategory(services.find(s => s.id === Number(e.target.value)) || null)}><option value="">Selecione uma categoria</option>{services.filter(s => s.active && s.dbAvailable).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
              {!authMode && <button className="access-primary" onClick={() => {if(account === 'client'){setAuthMode(null);setCurrentPage('home');window.setTimeout(() => document.getElementById('categorias')?.scrollIntoView({behavior:'smooth'}), 80)}else{openAuth('signup')}}}>Criar minha conta <Icon name="arrow" size={18}/></button>}
              {!authMode && <button className="access-login" onClick={() => openAuth('login')}>Já tenho uma conta. <b>Entrar</b></button>}
            </div>
            {authMode && currentPage !== 'auth-return' && !(new URLSearchParams(window.location.search).has('sc_resume_category') && new URLSearchParams(window.location.search).has('sc_resume_services')) && <div className="auth-modal-backdrop" onClick={() => {sessionStorage.removeItem('servico-certo-professional-signup-draft');setAuthMode(null);setMessage('');setMessageType('')}}>
            <div className="auth-modal" role="dialog" aria-modal="true" aria-label={authMode === 'signup' ? 'Cadastro no Serviço Certo' : 'Entrar no Serviço Certo'} onClick={e => e.stopPropagation()}>
              <button className="auth-modal-close" aria-label="Fechar" onClick={() => {sessionStorage.removeItem('servico-certo-professional-signup-draft');setAuthMode(null);setMessage('');setMessageType('')}}>×</button>
              <div className="auth-panel">
              <div className="auth-panel-heading"><span className="section-kicker">{authMode === 'signup' ? 'NOVO CADASTRO' : 'BEM-VINDO DE VOLTA'}</span><h3>{authMode === 'signup' ? 'Crie seu acesso.' : 'Entre na sua conta.'}</h3><p>{authMode === 'signup' ? 'Seus dados ficam protegidos e sua conta é única.' : 'Informe seu e-mail e receba um link seguro para entrar, sem senha.'}</p></div>
              {pendingVerification ? <div className="auth-form">
                <div className="form-subtitle">{pendingOtpPurpose === 'signup' ? 'CONFIRME SEU E-MAIL' : 'LINK DE ACESSO ENVIADO'}</div>
                <p className="form-help">Enviamos um link seguro para <b>{email}</b>. Abra sua caixa de entrada e toque em “Confirmar e acessar meus pedidos”. Confira também o spam.</p>
                <button type="button" className="access-primary" onClick={handleResendOtp} disabled={loading}>{loading ? 'Enviando...' : 'Reenviar link de acesso'} <Icon name="arrow" size={18}/></button>
  
              </div> : <form className="auth-form" onSubmit={authMode === 'signup' && (account === 'professional' || account === 'both') ? handleProfessionalSignupStep : authMode === 'signup' ? handleSignup : handleLogin}>
                {authMode === 'signup' && (account === 'professional' || account === 'both') && <>
                  {professionalSignupStep === 0 && <div className="professional-signup-invite" style={{padding:'14px 16px',marginBottom:16,border:'1px solid #cfe8dc',borderRadius:12,background:'#f2faf6',color:'#204b38'}}><strong style={{display:'block',fontSize:16,marginBottom:5}}>Cansado de pagar caro por clientes?</strong><span>Também somos profissionais. Sabemos dos desafios de quem trabalha por conta própria.</span><strong style={{display:'block',marginTop:7}}>Preços justos. Oportunidades reais.</strong><small style={{display:'block',marginTop:7,color:'#28734f'}}>Desbloqueios grátis durante os testes. Cresça com a gente!</small></div>}
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,margin:'4px 0 16px'}}><span className="form-subtitle">ETAPA {professionalSignupStep + 1} DE 7</span><span style={{fontSize:12,color:'#64748b'}}>{['Celular','Seu nome','E-mail','Perfil profissional','Dados pessoais','Endereço','Confirmação'][professionalSignupStep]}</span></div>
                  <div aria-hidden="true" style={{height:5,background:'#e8edf0',borderRadius:99,overflow:'hidden',marginBottom:18}}><div style={{height:'100%',width:((professionalSignupStep + 1) / 7 * 100) + '%',background:'#25845a',transition:'width .2s'}}/></div>
                  {professionalSignupStep === 0 && <><label>Celular / WhatsApp<input type="text" name="phone" value={phone} onChange={e => handleSignupPhoneChange(e.target.value)} onBlur={checkProfessionalSignupPhone} placeholder="(11) 99999-9999" autoComplete="tel" inputMode="tel" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={15} required aria-invalid={Boolean(phoneError)}/></label>{phoneError && <small role="alert" style={{color:"var(--danger, #c62828)"}}>{phoneError}</small>}<small>Informe seu número com DDD. As próximas informações serão solicitadas nas etapas seguintes.</small></>}
                  {professionalSignupStep === 1 && <label>Nome completo<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Seu nome" autoComplete="name" autoCapitalize="words" required/></label>}
                  {professionalSignupStep === 2 && <label>E-mail<input type="text" inputMode="text" name="account-contact-address" id="account-contact-address" value={email} onChange={e => {setEmail(e.target.value);setSignupEmailError('')}} onBlur={checkProfessionalSignupEmail} placeholder="seuemail@exemplo.com" autoComplete="off" autoCapitalize="none" required/></label>}
                  {professionalSignupStep === 3 && <>
                    <div className="form-select-field" style={{display:'grid',gap:7,position:'relative',minWidth:0}}><span className="form-field-label">Profissão / especialidade</span><button type="button" className="form-select-trigger" style={{width:'100%',display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 14px',border:'1px solid #d8dce2',borderRadius:10,background:'#fff',color:'#20242a',textAlign:'left',font:'inherit'}} aria-expanded={categoryMenuOpen} onClick={() => {setCategoryMenuOpen(v => !v);setExperienceMenuOpen(false)}}>{selectedCategory?.name || 'Selecione sua especialidade'} <span aria-hidden="true">⌄</span></button>{categoryMenuOpen && <div className="form-select-options" style={{display:'grid',gap:2,maxHeight:220,overflowY:'auto',padding:6,border:'1px solid #d8dce2',borderRadius:10,background:'#fff',boxShadow:'0 8px 24px rgba(0,0,0,.10)',zIndex:5}} role="listbox" aria-label="Especialidades">{services.filter(s => s.active && s.dbAvailable).map(s => <button type="button" style={{padding:'10px 12px',border:0,borderRadius:7,background:'#fff',color:'#20242a',textAlign:'left',font:'inherit'}} role="option" aria-selected={selectedCategory?.id === s.id} key={s.id} onClick={() => {setSelectedCategory(s);setCategoryMenuOpen(false)}}>{s.name}</button>)}</div>}</div>
                    <div className="form-select-field" style={{display:'grid',gap:7,position:'relative',minWidth:0}}><span className="form-field-label">Tempo de experiência</span><button type="button" className="form-select-trigger" style={{width:'100%',display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 14px',border:'1px solid #d8dce2',borderRadius:10,background:'#fff',color:'#20242a',textAlign:'left',font:'inherit'}} aria-expanded={experienceMenuOpen} onClick={() => {setExperienceMenuOpen(v => !v);setCategoryMenuOpen(false)}}>{({'0':'Menos de 1 ano','1':'1 a 2 anos','3':'3 a 5 anos','6':'6 a 10 anos','11':'Mais de 10 anos'})[yearsExperience] || 'Selecione'} <span aria-hidden="true">⌄</span></button>{experienceMenuOpen && <div className="form-select-options" style={{display:'grid',gap:2,maxHeight:220,overflowY:'auto',padding:6,border:'1px solid #d8dce2',borderRadius:10,background:'#fff',boxShadow:'0 8px 24px rgba(0,0,0,.10)',zIndex:5}} role="listbox" aria-label="Tempo de experiência">{[['0','Menos de 1 ano'],['1','1 a 2 anos'],['3','3 a 5 anos'],['6','6 a 10 anos'],['11','Mais de 10 anos']].map(([value,label]) => <button type="button" style={{padding:'10px 12px',border:0,borderRadius:7,background:'#fff',color:'#20242a',textAlign:'left',font:'inherit'}} role="option" aria-selected={yearsExperience === value} key={value} onClick={() => {setYearsExperience(value);setExperienceMenuOpen(false)}}>{label}</button>)}</div>}</div>
                    {selectedCategory && <div className="professional-service-selection"><div className="form-subtitle">Serviços que você realiza em {selectedCategory.name}</div><p className="form-help">Marque os serviços que você realmente atende nesta profissão.</p><ServiceOptionsPicker category={selectedCategory.name} value={professionalSelectedServices} onChange={setProfessionalSelectedServices} idPrefix="professional-service" showAirConditionerQuestion={false}/></div>}
                    {additionalProfessionalSelections.map((selection,index) => <div key={selection.category.id} className="professional-service-selection" style={{marginTop:16,padding:14,border:'1px solid #dbe4ea',borderRadius:12,background:'#fbfdff'}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,marginBottom:10}}><strong>{selection.category.name}</strong><button type="button" className="auth-cancel" onClick={() => setAdditionalProfessionalSelections(current => current.filter((_,i) => i !== index))} aria-label={'Remover '+selection.category.name} style={{color:'#b91c1c'}}>Remover ×</button></div>
                      <div className="form-select-field" style={{display:'grid',gap:7,position:'relative',minWidth:0,marginBottom:14}}><span className="form-field-label">Tempo de experiência em {selection.category.name}</span><select value={selection.yearsExperience} onChange={e => setAdditionalProfessionalSelections(current => current.map((item,i) => i === index ? {...item,yearsExperience:e.target.value} : item))} style={{width:'100%',padding:'12px 14px',border:'1px solid #d8dce2',borderRadius:10,background:'#fff',color:'#20242a',font:'inherit'}} required><option value="">Selecione</option><option value="0">Menos de 1 ano</option><option value="1">1 a 2 anos</option><option value="3">3 a 5 anos</option><option value="6">6 a 10 anos</option><option value="11">Mais de 10 anos</option></select></div>
                      <div className="form-subtitle">Serviços que você realiza em {selection.category.name}</div><p className="form-help">Selecione os serviços desta profissão.</p>
                      <ServiceOptionsPicker category={selection.category.name} value={selection.selectedServices} onChange={next => setAdditionalProfessionalSelections(current => current.map((item,i) => i === index ? {...item,selectedServices:next} : item))} idPrefix={'professional-service-extra-'+selection.category.id}/>
                    </div>)}
                    <div style={{display:'grid',gap:8,marginTop:12}}>
                      <button type="button" className="auth-cancel" style={{width:'100%',border:'1px dashed #25845a',color:'#176b48',padding:12,borderRadius:10}} onClick={() => {setAdditionalCategoryMenuOpen(value => !value);setCategoryMenuOpen(false);setExperienceMenuOpen(false)}}>＋ Adicionar outra profissão ou conhecimento</button>
                      {additionalCategoryMenuOpen && <div className="form-select-options" style={{display:'grid',gap:2,maxHeight:220,overflowY:'auto',padding:6,border:'1px solid #d8dce2',borderRadius:10,background:'#fff',boxShadow:'0 8px 24px rgba(0,0,0,.10)'}} role="listbox" aria-label="Adicionar profissão">{services.filter(s => s.active && s.dbAvailable && s.id !== selectedCategory?.id && !additionalProfessionalSelections.some(item => item.category.id === s.id)).map(s => <button type="button" key={s.id} style={{padding:'10px 12px',border:0,borderRadius:7,background:'#fff',color:'#20242a',textAlign:'left',font:'inherit'}} onClick={() => {setAdditionalProfessionalSelections(current => [...current,{category:s,selectedServices:[],yearsExperience:''}]);setAdditionalCategoryMenuOpen(false)}}>{s.name}</button>)}</div>}
                      <small style={{color:'#64748b'}}>Você pode cadastrar uma profissão ou várias. Selecione pelo menos uma para continuar.</small>
                    </div>
                  </>}
                  {professionalSignupStep === 4 && <>
                    <label>Data de nascimento<input className="professional-personal-input" type="text" inputMode="numeric" value={birthDate} onChange={e => setBirthDate(formatProfessionalBirthDate(e.target.value))} placeholder="DD/MM/AAAA" maxLength={10} autoComplete="bday" required/></label>
                    <label>CPF<input className="professional-personal-input" type="text" inputMode="numeric" value={cpf} onChange={e => setCpf(formatProfessionalCpf(e.target.value))} placeholder="000.000.000-00" maxLength={14} autoComplete="off" required/></label>
                  </>}
                  {professionalSignupStep === 5 && <>
                    <label>CEP<input inputMode="text" autoComplete="postal-code" value={postalCode} onChange={e => {setPostalCode(e.target.value.replace(/\D/g,'').slice(0,8).replace(/(\d{5})(\d)/,'$1-$2'));setProfessionalCepVerified(false);setClientSignupCepError('')}} onBlur={e => {if(e.target.value.replace(/\D/g,'').length===8) lookupProfessionalSignupCep(e.target.value)}} placeholder="00000-000" maxLength={9} required/></label>
                    <button type="button" className="auth-cancel" onClick={() => lookupProfessionalSignupCep()} disabled={loading}>Consultar CEP</button>
                    {clientSignupCepError && <small role="alert" style={{color:'#b91c1c'}}>{clientSignupCepError}</small>}
                    <label>Rua / avenida<input value={street} onChange={e => setStreet(e.target.value)} autoComplete="street-address" placeholder="Nome da rua ou avenida" required/></label>
                    <div className="form-two-cols"><label>Número<input value={addressNumber} onChange={e => setAddressNumber(e.target.value)} placeholder="Número" required/></label><label>Complemento (opcional)<input value={addressComplement} onChange={e => setAddressComplement(e.target.value)} placeholder="Apto., bloco, casa..."/></label></div>
                    <div className="request-location-field"><label htmlFor="professional-neighborhood">Bairro onde mora</label><input id="professional-neighborhood" value={neighborhood} onChange={e => handleProfessionalNeighborhoodChange(e.target.value)} placeholder="Digite seu bairro" autoComplete="off" autoCapitalize="words" onBlur={handleProfessionalNeighborhoodBlur} required/>{professionalNeighborhoodSuggestions.length > 0 && <div className="request-location-suggestions" role="listbox" aria-label="Sugestões de bairros">{professionalNeighborhoodSuggestions.map(item => <button type="button" role="option" key={item.id} onMouseDown={e => e.preventDefault()} onClick={() => {setNeighborhood(item.name);setProfessionalNeighborhoodId(item.id);setProfessionalNeighborhoodSuggestions([])}}>{item.name}</button>)}</div>}<small>Digite e selecione um bairro da lista para vincular seu perfil à região correta.</small></div>
                     <div style={{border:'1px solid #dbe7e0',borderRadius:12,padding:14,background:'#f8fcf9',display:'grid',gap:9}}>
                       <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}><strong>A quantos quilômetros do seu endereço você gostaria de receber oportunidades de trabalho?</strong><strong style={{fontSize:18,color:'#176b48',whiteSpace:'nowrap'}}>{professionalRadiusKm} km</strong></div>
                       <input aria-label="Distância para receber oportunidades de trabalho em quilômetros" type="range" min="1" max="25" step="1" value={professionalRadiusKm} onChange={e => setProfessionalRadiusKm(Number(e.target.value))} style={{width:'100%',accentColor:'#25845a'}}/>
                     </div>
                    <label>Código de indicação (opcional)<input value={referralCode} onChange={e => setReferralCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24))} placeholder="Código de quem indicou" autoCapitalize="characters" maxLength={24}/></label>
                  </>}
                  {professionalSignupStep === 6 && <label className="terms-accept"><input type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} required/> <span>Confirmo que li e concordo com os <a className="terms-link" href="/termos-de-uso.html" target="_blank" rel="noreferrer">Termos de Uso</a>, o <a className="terms-link" href="/regulamento-profissional.html" target="_blank" rel="noreferrer">Regulamento do Profissional</a> e a <a className="terms-link" href="/politica-de-privacidade.html" target="_blank" rel="noreferrer">Política de Privacidade</a>.</span></label>}
                </>}
                {authMode === 'signup' && account === 'client' && <>
                  <label>Nome<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Seu nome" autoComplete="name" required/></label>
                  <label>Celular / WhatsApp<input type="text" name="phone" value={phone} onChange={e => handleSignupPhoneChange(e.target.value)} placeholder="(11) 99999-9999" autoComplete="tel" inputMode="tel" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={15} required aria-invalid={Boolean(phoneError)}/></label>{phoneError && <small id="signup-phone-help" role="alert" style={{color:"var(--danger, #c62828)"}}>{phoneError}</small>}
                  <div style={{borderTop:'1px solid #e2e8f0',paddingTop:14,marginTop:4}}><strong>Seu endereço</strong><small style={{display:'block',color:'#64748b',marginTop:4}}>Usamos o CEP para localizar oportunidades na sua região. Seu endereço completo não será exibido aos profissionais.</small></div>
                  <label>CEP<input inputMode="text" autoComplete="postal-code" value={postalCode} onChange={e => {const formatted=e.target.value.replace(/\D/g,'').slice(0,8).replace(/(\d{5})(\d)/,'$1-$2');const digits=formatted.replace(/\D/g,'');clientSignupCepLookupSequence.current += 1;setPostalCode(formatted);setClientSignupCepVerified(false);setClientSignupCepError(digits.length === 8 ? 'Consultando CEP...' : '');setStreet('');setNeighborhood('');setClientSignupCity('');setClientSignupState('');setAddressNumber('');setAddressComplement('');if(digits.length === 8) lookupClientSignupCep(formatted)}} placeholder="00000-000" maxLength={9} required/></label>
                  {clientSignupCepError && <small role="alert" style={{color:'#b91c1c'}}>{clientSignupCepError}</small>}
                  {clientSignupCepVerified && <>
                    <div style={{padding:'12px 14px',border:'1px solid #cfe8dc',borderRadius:10,background:'#f2faf6',display:'grid',gap:5}}>
                      <strong>Endereço localizado</strong>
                      <span>{street || 'Logradouro não informado pelo CEP'}</span>
                      <span>{neighborhood || 'Bairro não informado pelo CEP'} · {clientSignupCity}/{clientSignupState}</span>
                    </div>
                    <div className="form-two-cols"><label>Número<input value={addressNumber} onChange={e => setAddressNumber(e.target.value)} placeholder="Número" required/></label><label>Complemento (opcional)<input value={addressComplement} onChange={e => setAddressComplement(e.target.value)} placeholder="Apto., bloco, casa..."/></label></div>
                  </>}
                  <label>Código de indicação (opcional)<input value={referralCode} onChange={e => setReferralCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24))} placeholder="Digite o código de quem indicou" autoCapitalize="characters" maxLength={24}/></label>
                  <label>E-mail<input type="text" inputMode="text" name="account-contact-address" id="account-contact-address" value={email} onChange={e => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="off" autoCapitalize="none" autoCorrect="on" spellCheck={true} data-lpignore="true" data-1p-ignore="true" required/></label>
                  <label className="terms-accept"><input type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} required/> <span>Confirmo que li e concordo com os <a className="terms-link" href="/termos-de-uso.html" target="_blank" rel="noreferrer">Termos de Uso</a> e com a <a className="terms-link" href="/politica-de-privacidade.html" target="_blank" rel="noreferrer">Política de Privacidade</a>.</span></label>
                </>}
                {authMode === 'login' && <><label>E-mail<input type="text" inputMode="text" name="servico-certo-login-email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="off" autoCapitalize="none" required/></label><button type="button" className="auth-cancel" onClick={() => {setEmail('');setMessage('');setMessageType('')}} style={{marginTop:-4,alignSelf:'flex-start'}}>Usar outro e-mail</button></>}
                {authMode === 'signup' && (account === 'professional' || account === 'both') ? <div style={{display:'flex',gap:10,marginTop:8}}>
                  {professionalSignupStep > 0 && <button type="button" className="auth-cancel" onClick={() => {setProfessionalSignupStep(step => Math.max(step - 1, 0));setMessage('')}} disabled={loading}>Voltar</button>}
                  <button className="access-primary" type="submit" disabled={loading}>{loading ? 'Enviando...' : professionalSignupStep === 6 ? 'Enviar link de confirmação' : 'Continuar'} <Icon name="arrow" size={18}/></button>
                </div> : <button className="access-primary" type="submit" disabled={loading}>{loading ? 'Enviando acesso...' : authMode === 'signup' ? 'Enviar link de confirmação' : 'Enviar link para entrar'} <Icon name="arrow" size={18}/></button>}
              </form>}
              {message && <div className={`auth-message ${messageType}`} role="status">{message}{message.includes('suporte@servicocerto.tec.br') && <div style={{marginTop:10}}><a href="mailto:suporte@servicocerto.tec.br?subject=Revis%C3%A3o%20de%20bloqueio" style={{fontWeight:750,color:'#176b48',textDecoration:'underline'}}>Enviar e-mail ao suporte</a></div>}</div>}
              <div className="auth-footer">{authMode === 'signup' ? <>Já tem cadastro? <button onClick={() => openAuth('login',account,null)}>Entrar</button></> : <>Ainda não tem conta? <button onClick={() => {setAuthMode(null);setMessage('');setMessageType('');setCurrentPage('home');window.setTimeout(() => document.getElementById('categorias')?.scrollIntoView({behavior:'smooth'}), 80)}}>Cadastre-se</button></>}</div>
              <button className="auth-cancel" onClick={() => {sessionStorage.removeItem('servico-certo-professional-signup-draft');setAuthMode(null);setMessage('');setMessageType('')}}>Fechar</button>
            </div></div></div>}
          </div>
        </section>
        </> : professionalAreaNotice ? <section className="professional-page" style={{minHeight:'65vh',display:'grid',placeItems:'start center',padding:'48px 20px'}}>
          <div className="auth-message success" role="status" style={{width:'100%',maxWidth:720,margin:'0 auto',textAlign:'center'}}>{professionalAreaNotice}</div>
          <button type="button" className="access-primary" style={{marginTop:16}} onClick={() => {setCurrentPage('professional-setup');window.scrollTo(0,0)}}>Configurar profissões e raio de atendimento</button>
        </section> : <section className="professional-page">
          <div className="pro-page-hero"><div className="pro-headline-equal"><h1>Cansado de pagar caro</h1><h1>por clientes?</h1></div><p><strong>Também somos profissionais.</strong> Sabemos dos desafios de quem trabalha por conta própria.</p><p>Preços justos. Oportunidades reais.</p><button onClick={() => {setCurrentPage('home');openAuth('signup','professional',null)}}>Quero me cadastrar <Icon name="arrow" size={18}/></button><small>Desbloqueios grátis durante os testes. Cresça com a gente!</small></div>
          <div className="pro-benefits"><article><span>01</span><h3>Oportunidades compatíveis</h3><p>Receba pedidos relacionados à sua especialidade e região.</p></article><article><span>02</span><h3>Pedidos moderados</h3><p>A equipe analisa as solicitações antes da distribuição.</p></article><article><span>03</span><h3>Contato direto</h3><p>Desbloqueie o contato e negocie diretamente com o cliente por WhatsApp, telefone ou e-mail.</p></article></div>
          <div className="pro-page-bottom"><h2>Encontre oportunidades.<br/><em>Organize seus atendimentos.</em></h2><button onClick={() => {setCurrentPage('home');window.scrollTo(0,0);openAuth('signup','professional',null)}}>Sou profissional — fazer cadastro <Icon name="arrow" size={18}/></button></div>
        </section>}
      </main>

      {pendingModeration && <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !adminLoading) setPendingModeration(null) }} style={{position:'fixed',inset:0,zIndex:10000,background:'rgba(15,23,42,.48)',display:'grid',placeItems:'center',padding:20}}>
        <section role="dialog" aria-modal="true" aria-labelledby="publish-confirm-title" style={{width:'min(100%,420px)',background:'#fff',borderRadius:18,padding:'24px 22px',boxShadow:'0 24px 70px rgba(15,23,42,.24)'}}>
          <div style={{width:42,height:42,borderRadius:12,background:'#eaf6ef',color:'#18794e',display:'grid',placeItems:'center',fontSize:22,marginBottom:14}}>✓</div>
          <h2 id="publish-confirm-title" style={{fontSize:20,lineHeight:1.3,margin:'0 0 9px',color:'#17212b'}}>Confirmar publicação</h2>
          <p style={{margin:'0 0 22px',color:'#526171',lineHeight:1.55}}>{pendingModeration.message} O pedido ficará disponível aos profissionais compatíveis.</p>
          <div style={{display:'flex',justifyContent:'flex-end',gap:10,flexWrap:'wrap'}}>
            <button type="button" className="auth-cancel" disabled={adminLoading} onClick={() => setPendingModeration(null)}>Cancelar</button>
            <button type="button" className="access-primary" disabled={adminLoading} onClick={confirmPendingModeration}>{adminLoading ? 'Publicando...' : 'Sim, publicar'}</button>
          </div>
        </section>
      </div>}
      {!(currentPage === 'professional' && professionalAreaNotice) && <footer className="site-footer"><div className="footer-bottom"><span>© 2026 Serviço Certo. Todos os direitos reservados.</span><span>Feito para facilitar a vida.</span></div></footer>}

      {currentPage === 'home' && !expandedCategory && <nav className="mobile-nav clean-mobile-nav" aria-label="Acesso rápido"><button type="button" onClick={()=>{setExpandedCategory('');if(currentPage!=='home'){setCurrentPage('home');window.setTimeout(()=>document.getElementById('categorias')?.scrollIntoView({behavior:'smooth'}),80)}else{document.getElementById('categorias')?.scrollIntoView({behavior:'smooth'})}}}><Icon name="search" size={19}/>Quero contratar</button><button type="button" onClick={()=>{startProfessionalArea();window.scrollTo({top:0,behavior:'smooth'})}}><Icon name="user-round" size={19}/>Quero trabalhar</button></nav>}
    </div>
  )
}

export default App
