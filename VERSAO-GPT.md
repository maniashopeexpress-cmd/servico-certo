# Versão GPT — Serviço Certo

Versão independente do Projeto 2, mantida na branch `versao-gpt` para comparação com uma implementação Claude.

## Origem
- Repositório: maniashopeexpress-cmd/servico-certo
- Branch de origem: `projeto-2-vitrine-clean`
- Branch desta versão: `versao-gpt`
- Projeto 2 original e produção permanecem preservados.

## Cadastro profissional implementado nesta branch
O cadastro profissional agora avança em sete etapas:
1. Celular / WhatsApp (validação de formato; sem SMS).
2. Nome.
3. E-mail.
4. Especialidade, experiência e apresentação profissional.
5. Data de nascimento em DD/MM/AAAA e CPF.
6. CEP, endereço preenchido pelo ViaCEP, número, complemento e indicação.
7. Foto, senha e aceite dos documentos.

## Regras confirmadas
- Não ativar provedor de SMS nem gerar custos.
- Não disponibilizar consulta pública que revele se um telefone pertence a uma conta.
- CEP consulta ViaCEP e preenche logradouro e bairro quando disponíveis.
- Data de nascimento é convertida para ISO para validação interna.
- Não foram feitas alterações no Supabase nesta implementação.
- Não publicar em produção sem autorização expressa.

## Observações
- A checagem de duplicidade de telefone antes de SMS não foi implementada, para evitar enumeração de contas.
- O formulário progressivo está no front-end. A persistência segura de CPF, data de nascimento e endereço na tabela privada continua sendo uma etapa separada de integração.
