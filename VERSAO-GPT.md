# Versão GPT — Serviço Certo

Snapshot independente do Projeto 2, criado em 11/12/2026 para servir de base de comparação com uma implementação feita pelo Claude.

## Origem
- Repositório: maniashopeexpress-cmd/servico-certo
- Branch de origem: `projeto-2-vitrine-clean`
- Branch desta versão: `versao-gpt`
- Escopo: cópia do estado do Projeto 2 no momento da criação desta branch, sem alterações em produção e sem alterações no Supabase.

## Decisões confirmadas para o cadastro profissional
- Não usar SMS nesta etapa.
- Não ativar provedor de SMS nem gerar custos.
- Não disponibilizar consulta pública que revele se um telefone pertence a uma conta.
- Cadastro progressivo desejado: telefone primeiro, depois nome, e-mail e demais informações em etapas curtas.
- CEP deve consultar ViaCEP e preencher logradouro, bairro, cidade e UF; usuário complementa número e complemento.
- Data de nascimento deve ser digitada no formato DD/MM/AAAA, com máscara automática, e convertida para ISO para validação/armazenamento.

## Estado desta snapshot
Esta branch preserva o código de origem do Projeto 2. As decisões acima registram o escopo aprovado para a próxima implementação; não significam que o formulário progressivo ou a integração ViaCEP já estejam implementados nesta snapshot.

## Regras de segurança e publicação
- Não alterar produção.
- Não alterar o banco Supabase sem autorização específica.
- Não configurar SMS.
- Manter esta branch como referência GPT; a implementação Claude deve ser feita em outra branch para comparação.
