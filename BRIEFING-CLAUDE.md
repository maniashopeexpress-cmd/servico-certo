# BRIEFING PARA CLAUDE — SERVIÇO CERTO
## Instrução de trabalho para criar uma implementação independente (Versão Claude)

Leia este documento inteiro antes de editar qualquer arquivo. O objetivo não é fazer uma landing page genérica: é evoluir o produto Serviço Certo como uma plataforma real de conexão entre clientes e prestadores, preservando o modelo operacional abaixo.

---

# 1. OBJETIVO E ISOLAMENTO OBRIGATÓRIO

Você está trabalhando no repositório:
- GitHub: https://github.com/maniashopeexpress-cmd/servico-certo
- Projeto Vercel: `servico-certo`
- Versão de referência: branch `versao-gpt`
- Preview de referência: https://servico-certo-63xjea3zi-servico-certo.vercel.app

**Crie uma branch nova chamada `versao-claude` a partir de `versao-gpt`.**
Não edite, não faça push, não renomeie e não sobrescreva `versao-gpt`. Não altere `projeto-2-vitrine-clean`, Projeto 1, `main` ou qualquer branch de produção.

Ao terminar:
1. Faça commit de todas as mudanças somente em `versao-claude`.
2. Espere o Preview automático da Vercel terminar.
3. Verifique que o deployment está READY e que corresponde à branch/commit corretos.
4. Faça testes funcionais e visuais no Preview.
5. Entregue ao usuário o link do Preview e o link da branch GitHub.
6. Atualize/crie `VERSAO-CLAUDE.md` com o que foi realmente implementado, o que foi testado, o que ficou pendente e o SHA final.
7. Envie também o link deste briefing e o Preview para o usuário compartilhar com o ChatGPT, para comparação técnica.

**PROIBIDO:** publicar em produção, promover deployment, alterar alias de produção, fazer merge em main, alterar secrets/env vars, mexer em autenticação do projeto ou realizar mudanças no banco Supabase sem autorização explícita do usuário. Não ativar SMS, não enviar SMS e não gerar custos. Não sobrescrever a versão GPT.

Antes de começar, confira o HEAD atual de `versao-gpt`, o conteúdo real dos arquivos e o deployment de referência. Não confie cegamente neste texto se o código tiver divergido; reporte a divergência e preserve o que já funciona.

---

# 2. VISÃO DO PRODUTO E MODELO DE NEGÓCIO

Serviço Certo é uma plataforma brasileira que aproxima pessoas que precisam de serviços de profissionais autônomos/empresas prestadoras. O produto deve transmitir confiança, simplicidade, velocidade, transparência e preço justo.

A plataforma é intermediadora de conexão. Ela não executa o serviço, não é empregadora do profissional e não garante que cliente e profissional fecharão negócio ou que o serviço será executado sem problemas. A comunicação jurídica deve ser equilibrada: não prometer exclusão absoluta de responsabilidade e respeitar deveres legais aplicáveis, inclusive CDC e LGPD.

## Papéis
- **Cliente:** cria conta, informa o que precisa, publica uma solicitação e acompanha seu status.
- **Profissional/prestador:** cria conta profissional, informa dados, especialidades e regiões atendidas, recebe oportunidades compatíveis e decide se quer desbloquear uma oportunidade.
- **Administrador:** modera solicitações, aprova, recusa ou pede ajustes, com histórico auditável das decisões; acompanha cadastros e operação.

Não criar diretório/vitrine pública de profissionais para clientes escolherem livremente. Não criar fluxo em que o cliente escolhe um prestador em catálogo público ou envia pedido direto a um perfil. O modelo é pedido do cliente → moderação → distribuição de oportunidade compatível.

## Fluxo do cliente
1. Cliente cria conta.
2. Publica pedido com categoria, descrição, fotos quando aplicável, localização e dados de contato.
3. A solicitação começa privada/pendente e não é distribuída imediatamente.
4. Administrador analisa e pode aprovar, recusar ou pedir ajustes. Registrar status, data, responsável e justificativa.
5. Só pedidos aprovados são distribuídos aos profissionais compatíveis com a categoria e região.
6. Cliente deve consentir claramente com o compartilhamento dos dados de contato com os profissionais que desbloquearem a oportunidade.
7. Depois que cliente aceita um profissional/proposta, os dados de contato do profissional são liberados ao cliente, conforme o fluxo de aceite.

## Fluxo do profissional
1. Cadastro e criação de perfil profissional.
2. Informa categoria(s)/especialidade(s), experiência, descrição, foto e regiões atendidas.
3. Recebe oportunidades aprovadas que correspondem à categoria e área de atendimento.
4. Vê informações suficientes para avaliar a oportunidade, mas os dados de contato do cliente permanecem bloqueados.
5. Desbloqueia a oportunidade para revelar os dados autorizados do cliente.
6. O profissional consente que seus dados de contato sejam compartilhados com o cliente após o aceite.
7. Após a liberação dos contatos, cliente e profissional negociam diretamente por WhatsApp ou telefone.

## Distribuição e limite de desbloqueios
- Distribuir cada solicitação para um grupo pequeno e compatível.
- Meta operacional: **3 profissionais por solicitação**, com limite absoluto de **4 desbloqueios**. Não deixar oportunidades serem desbloqueadas indefinidamente.
- Ao atingir o limite configurado, bloquear novos desbloqueios e mostrar estado claro de oportunidade encerrada/limite atingido.
- O limite deve ser imposto no backend/banco com operação atômica, não apenas escondendo o botão no front-end. Não implementar alteração de banco sem autorização; se a arquitetura atual não suportar isso, documentar exatamente a necessidade e não simular segurança no cliente.

## Cobrança
- **Durante a fase inicial de testes, os desbloqueios são gratuitos.**
- Implementar experiência que simule o fluxo futuro de desbloqueio pago, mas sem cobrar, sem cartão e sem transação financeira real.
- Mostrar texto curto e transparente, por exemplo: “Desbloqueio grátis durante os testes. No futuro, o preço será informado antes da confirmação.”
- No futuro, o profissional deve ver o preço exato antes de confirmar o desbloqueio. A cobrança deve ser justa, competitiva e transparente.
- Não fazer cobrança automática, não integrar gateway de pagamento, não pedir dados de cartão e não ativar cobrança real sem autorização expressa.
- Preparar arquitetura visual/estados para preço futuro, mas manter cobrança desativada.

## Comunicação e avaliação
- **Não haverá chat interno.** Remover qualquer chat demonstrativo, mensagens fictícias, caixa de entrada ou promessa de negociação dentro da plataforma. Não apagar notificações legítimas ou histórico administrativo que não sejam chat.
- A negociação acontece fora da plataforma por WhatsApp/telefone, depois que os contatos forem liberados conforme as regras.
- Não prometer mediação de conversas ou suporte como árbitro de negociação.
- Avaliação só pode ser enviada depois de conclusão de um serviço vinculado a uma solicitação real. Evitar avaliações abertas/falsas.
- Não criar perfil público/vitrine de profissionais para navegação de clientes.

## Programa de indicação
- Cada usuário pode ter um código próprio.
- Cadastro com código válido atribui a indicação ao usuário que convidou.
- Não inventar recompensas, bônus, dinheiro ou regras ainda não aprovadas. Apenas preparar atribuição e exibição do código, se já suportado.

---

# 3. EXPERIÊNCIA VISUAL — PADRÃO DE STARTUPS 2026

Crie uma interface contemporânea, refinada e responsiva, comparável a produtos digitais de startups maduras em 2026:
- Visual clean, hierarquia tipográfica clara, espaços consistentes, superfícies discretas, bordas suaves e estados de interação bem desenhados.
- Mobile-first de verdade; testar larguras de celular e desktop.
- Formulários progressivos curtos, com uma pergunta/assunto principal por tela, progresso visível e voltar sem perder dados.
- Feedback imediato, loading, erros específicos, sucesso e estados vazios.
- Acessibilidade: labels associados, foco visível, contraste adequado, navegação por teclado, mensagens de erro acessíveis.
- Microinterações leves e rápidas; não usar animações pesadas que atrapalhem.
- Não redesenhar por capricho áreas que não fazem parte do escopo nem remover funcionalidades existentes.
- **Remodelar também as imagens da home e as imagens já existentes no projeto.** O usuário autorizou expressamente essa etapa para a Versão Claude. Faça uma revisão visual geral da home, escolha imagens fotográficas reais/realistas, coerentes com os serviços e com aparência profissional; substitua imagens antigas, genéricas, inadequadas ou repetidas. Não usar ilustrações vetoriais, clipart ou imagens artificiais com aparência de banco genérico. Manter boa composição, cortes responsivos e carregamento otimizado. Não alterar imagens de perfil enviadas por usuários nem dados reais. Se precisar buscar imagens, use fontes licenciadas/permitidas e não use imagens protegidas sem autorização.
- Fotos de perfil e fotos reais enviadas pelos usuários são diferentes de ilustrações promocionais; tratar uploads conforme a seção de fotos.
- Evitar telas longas e excesso de campos de uma só vez.
- Não usar textos apelativos exagerados nem prometer crescimento/contratação garantida.

Copy de referência para profissionais:
“Cansado de pagar caro por clientes? Também somos profissionais. Sabemos dos desafios de quem trabalha por conta própria. Preços justos. Oportunidades reais. Desbloqueios grátis durante os testes. Cresça com a gente!”
Manter curto, empático e sem garantir resultados.

---

# 4. CADASTRO PROFISSIONAL — IMPLEMENTAR TELA A TELA

A branch `versao-gpt` já contém uma primeira implementação front-end com sete etapas. Inspecione-a e melhore-a, não a descarte sem motivo. Preserve todos os dados e validações já existentes.

## Etapa 1 — Celular / WhatsApp
- Primeira tela do cadastro profissional.
- Campo com máscara brasileira, DDD e celular; normalizar para dígitos/E.164 conforme arquitetura.
- Validar DDD e regras de numeração celular brasileira. Não aceitar telefone incompleto ou inválido.
- Não enviar SMS. Não ativar provedor. Não gerar custos.
- Não criar endpoint público que responda livremente “este telefone já existe”, pois isso permite enumeração de contas.
- Sem SMS, não existe prova de posse do número. Pode validar formato e fazer checagem de duplicidade apenas no momento seguro de criação da conta, com resposta genérica que não permita descobrir a conta de outra pessoa. Se a checagem antecipada for impossível com segurança, explicar isso no UX em vez de inventar validação.
- Não afirmar que o telefone foi verificado se não houve OTP ou outro mecanismo real.
- Permitir editar/voltar sem perder o número.

## Etapa 2 — Nome
- Nome completo, auto-capitalização apropriada.
- Validar conteúdo mínimo sem ser excessivamente restritivo.

## Etapa 3 — E-mail
- Validar sintaxe.
- Evitar autofill incorreto de navegador; usar autocomplete adequado.
- Não expor se um e-mail pertence a outra conta antes de fluxo seguro.

## Etapa 4 — Perfil profissional
- Especialidade/categoria escolhida a partir das categorias reais do banco já usadas pelo projeto.
- Tempo de experiência e breve apresentação/descrição profissional.
- Manter valores e IDs consistentes com os dados atuais; não inventar IDs ou categorias.
- Não eliminar bio, experiência ou campos já existentes.
- Se múltiplas categorias forem suportadas pelo modelo atual, respeitar isso; não alterar schema sem autorização.

## Etapa 5 — Dados pessoais
- Data de nascimento em formato brasileiro **DD/MM/AAAA**, com máscara automática ao digitar. Placeholder discreto: `01/10/1990`.
- Aceitar digitação com ou sem barras.
- Validar data real, calendário, não aceitar datas futuras ou idade inferior a 18 anos.
- Converter para ISO `YYYY-MM-DD` para validação e persistência.
- CPF com máscara e validação matemática dos dígitos verificadores; rejeitar sequências repetidas. Não afirmar que foi verificado na Receita Federal.
- CPF nunca deve ir para `user_metadata`, logs, analytics, URLs ou resposta pública. É dado privado.

## Etapa 6 — CEP e endereço
- **Não pedir bairro em campo digitável separado.**
- CEP brasileiro com máscara `00000-000`, aceitar 8 dígitos.
- Ao completar 8 dígitos, consultar ViaCEP em `https://viacep.com.br/ws/{CEP}/json/`.
- Tratar loading, CEP inexistente (`erro: true`), falha de rede, timeout e resposta incompleta.
- Preencher automaticamente logradouro, bairro, cidade e UF.
- Usuário só complementa número e complemento (complemento opcional).
- Não preencher endereço com dados de CEP anterior depois que usuário trocar o CEP. Cancelar/ignorar resposta assíncrona antiga para evitar race condition.
- Não bloquear a pessoa quando ViaCEP não tiver logradouro/bairro; oferecer edição manual do logradouro como fallback e informar que não foi possível localizar.
- Preservar CEP e endereço sem apagar o que foi digitado indevidamente.
- Região/bairro precisa ser associado aos registros existentes de forma consistente. Inspecione tabela e lógica já existentes. Não invente neighborhood_id. Se não houver correspondência, guardar/encaminhar bairro textual conforme suporte existente e deixar pendência clara; não fazer migração ou mudança no banco sem autorização.
- Validar CEP, número, cidade e UF antes de avançar.
- Não assumir que todo CEP é de São Paulo: respeitar cidade/UF retornados pelo ViaCEP.

## Etapa 7 — Foto, senha e consentimentos
- Upload ou câmera/galeria para foto de perfil; mostrar preview antes de concluir.
- Permitir substituir/remover a foto antes do envio.
- Validar MIME real e tamanho; limitar a 5 MB conforme bucket privado existente.
- Preferir recorte quadrado com preview, compressão adequada (WebP/JPEG) e imagem leve sem distorcer.
- O bucket já criado para imagens privadas de profissionais chama-se `professional-private-avatars`, privado. O caminho planejado é `<auth.uid()>/<uuid>.webp`. Não criar URL pública para arquivo privado.
- **Não alterar Supabase/storage nem fazer upload para bucket sem autorização adicional.** Se a integração existente estiver ausente, implementar apenas UX local de preview e registrar a integração pendente; não fingir persistência.
- Senha com mínimo de 6 caracteres se esse for o requisito real configurado no Auth; confirmação idêntica. Não enfraquecer política de senha.
- Checkbox obrigatório com links para Termos de Uso, Regulamento do Profissional e Política de Privacidade.
- Consentimentos sobre compartilhamento de dados precisam ser claros e específicos, não escondidos em texto genérico. Registrar consentimento no backend só se a arquitetura já suportar; não alterar banco sem autorização.
- CPF, nascimento e endereço são dados privados e não podem aparecer no perfil público nem em metadados públicos.

## Regras de estado e validação entre telas
- Cada etapa valida apenas os campos necessários para avançar.
- Erros aparecem perto do campo correspondente.
- Botão voltar mantém todos os dados.
- Indicador de progresso deve refletir etapa real.
- Prevenir duplo clique e submissão duplicada.
- Não perder estado se houver erro de rede.
- O submit final deve reaproveitar o fluxo real de autenticação existente, não criar um segundo sistema de cadastro.
- Preservar fluxo de OTP de e-mail existente se o projeto já o utiliza.
- Se Supabase signup não devolver sessão antes de confirmação de e-mail, não tentar inserir dados privados usando sessão inexistente nem service_role no navegador. Documentar e desenhar continuação segura após login/verificação.
- Não mover CPF/data/endereço para `user_metadata`.

---

# 5. FOTOS E IMAGENS DO PEDIDO DO CLIENTE

- Cliente poderá anexar fotos relacionadas ao pedido quando fizer sentido.
- Exibir preview, permitir remover/substituir antes de publicar.
- Validar tipos e tamanho, mostrar progresso e falhas de upload.
- Fotos de pedidos devem ser acessíveis somente conforme as regras de privacidade/autorização do pedido; não tornar buckets privados públicos.
- Não adicionar fotos fictícias a pedidos reais ou demonstrações que possam ser confundidas com dados reais.
- Atualizar e harmonizar as imagens da home como parte da remodelação geral, priorizando fotografia realista e adequada ao Serviço Certo; evitar vetores/clipart e garantir responsividade.
- Para foto profissional, não presumir que o bucket privado já está integrado: inspecionar código e estado real antes de afirmar persistência.

---

# 6. PRIVACIDADE, CONSENTIMENTO E SEGURANÇA

- Cliente autoriza expressamente que os dados de contato necessários sejam compartilhados com profissionais que desbloquearem sua solicitação, conforme os limites apresentados.
- Profissional autoriza que seus dados de contato sejam compartilhados com cliente depois do aceite.
- CPF nunca é compartilhado com a outra parte.
- Não expor telefone, e-mail ou endereço completo em oportunidade bloqueada.
- Minimização de dados: mostrar ao profissional apenas o necessário para decidir se tem interesse antes do desbloqueio.
- Não colocar dados pessoais em logs, mensagens de erro, analytics ou URLs.
- Nunca usar `service_role` no frontend.
- RLS deve ser respeitado; não contornar políticas com chaves privilegiadas no browser.
- Não fazer alterações no Supabase, schema, policies, triggers, functions, buckets, auth providers ou secrets sem autorização explícita.
- Se detectar falha de segurança no banco, reportar com evidência e recomendação; não corrigir unilateralmente.
- Documentos legais já existem como minutas em:
  - `/termos-de-uso.html`
  - `/regulamento-profissional.html`
  - `/politica-de-privacidade.html`
  Preserve os links. São minutas que exigem revisão jurídica e preenchimento dos dados oficiais antes de lançamento; não afirmar que constituem parecer jurídico.

---

# 7. ÁREA DO CLIENTE, PROFISSIONAL E ADMINISTRADOR

Inspecione o código e preserve as telas/funcionalidades existentes. Não invente que uma área está conectada ao backend se for apenas demonstração.

## Cliente
- Cadastro/login.
- Criar pedido com categoria, descrição, fotos, CEP/endereço e contato.
- Mostrar status: rascunho/pendente de moderação, ajustes solicitados, aprovado/distribuído, recusado, em contato/aceite e concluído, conforme o que o backend realmente suportar.
- Exibir de forma clara que o pedido passa por análise antes de chegar aos profissionais.
- Mostrar profissionais/contatos apenas quando as regras de aceite/liberação permitirem.
- Não incluir catálogo público de prestadores.
- Não incluir chat.

## Profissional
- Cadastro e perfil.
- Especialidades/categorias.
- Regiões atendidas.
- Oportunidades compatíveis, com detalhes não sensíveis.
- Estado bloqueado e explicação do desbloqueio.
- Desbloqueio gratuito na fase de testes; simular fluxo de confirmação, sem cobrança.
- Histórico de oportunidades desbloqueadas e contatos liberados se suportado pelo backend.
- Notificações úteis sobre novas oportunidades e mudanças de status, se já suportadas.
- Não inventar oportunidades reais nem dados de cliente fictícios sem identificar como demonstração.

## Administrador
- Painel de moderação de pedidos.
- Aprovar, recusar, solicitar ajuste e justificar decisões.
- Histórico auditável (quem, quando, decisão e motivo).
- Visão de cadastros e operação, respeitando permissões.
- Como o proprietário também atua como profissional, evitar qualquer mecanismo de favorecimento oculto. Se houver acesso do administrador a pedidos que também pode atender como profissional, a regra de conflito de interesse deve ser transparente e auditável.
- Não criar bypass de RLS ou permissões administrativas no frontend.

---

# 8. REGRAS DE DESIGN E CONTEÚDO

- Português brasileiro natural.
- Linguagem objetiva, acolhedora, profissional.
- Evitar textos extensos, juridiquês em telas operacionais e alertas alarmistas.
- Preço futuro sempre explícito antes da confirmação.
- Não prometer que o cliente encontrará profissional ou que o profissional conseguirá clientes.
- Não prometer “segurança total”, “garantia” ou “responsabilidade zero”.
- Sem chat, sem mensagens internas, sem botão de enviar mensagem dentro da plataforma.
- Contato externo por WhatsApp/telefone após liberação.
- A home deve receber uma revisão visual das imagens existentes e substituição/atualização das que estiverem fracas, com fotografia realista, coerente com o negócio e responsiva.
- Manter identidade do Serviço Certo e evitar redesenhar tudo de modo irreconhecível. Melhorar consistência e acabamento.

---

# 9. TESTES E CRITÉRIOS DE ACEITE

Não basta compilar. Execute e relate testes concretos:

### Cadastro profissional
- Navegação etapa a etapa em mobile e desktop.
- Avançar/voltar sem perder campos.
- Telefone válido e inválido; sem SMS.
- Nome vazio; e-mail inválido.
- Categoria e experiência obrigatórias.
- Data válida, inválida, futura e menor de 18 anos.
- CPF válido/inválido e sequências repetidas.
- CEP válido, inexistente, incompleto, erro de rede e troca rápida de CEP.
- ViaCEP preenchendo logradouro/bairro/cidade/UF.
- Número obrigatório e complemento opcional.
- Foto válida, formato não aceito, acima do limite e remoção da prévia.
- Senhas diferentes e aceite obrigatório.
- Fluxo de cadastro real conforme estado de sessão/Auth.

### Produto e regressões
- Cadastro/login do cliente preservados.
- Pedido do cliente e upload de fotos preservados, se já implementados.
- Moderação e estados preservados.
- Área profissional e oportunidades preservadas.
- Desbloqueio sem cobrança real.
- Limite de desbloqueios não pode ser declarado seguro se não estiver imposto no backend.
- Contatos não aparecem antes de autorização/desbloqueio/aceite.
- Nenhum chat ou catálogo público de profissionais.
- Documentos legais abrem.
- Layout responsivo sem overflow horizontal.
- Console sem erros críticos e build sem erros.

Não declare teste que não executou. Diferencie: implementado, testado manualmente, verificado por build, não testado e pendente.

---

# 10. ENTREGA OBRIGATÓRIA

Quando concluir:
- Branch: `versao-claude`.
- Arquivo `VERSAO-CLAUDE.md` com:
  - resumo de mudanças;
  - arquitetura e decisões;
  - arquivos alterados;
  - testes executados e resultados;
  - pendências conhecidas;
  - confirmação de que Supabase não foi alterado;
  - confirmação de que produção não foi alterada;
  - commit SHA final.
- Preview Vercel READY correspondente ao último commit.
- Link do Preview e da branch GitHub.
- Não fazer merge nem produção.

Se não conseguir concluir algo sem acesso ou autorização, não improvise: deixe documentado e explique o bloqueio.

**Critério principal:** criar uma alternativa genuinamente melhor e moderna, mas fiel ao modelo de negócio e às regras acima. Não trocar o modelo de negócio por uma vitrine de profissionais, não adicionar chat e não sacrificar segurança/funcionalidades existentes para deixar a interface aparentemente mais simples.
