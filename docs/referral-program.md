# Programa Indique e Ganhe — Serviço Certo

## Objetivo
Ajudar a adquirir profissionais e clientes por indicação, oferecendo crédito interno de R$ 5,00 a quem indicar um novo usuário elegível.

## Experiência
- Cada conta terá um código de indicação único, gerado no servidor.
- A área da conta exibirá o código e um link compartilhável no formato `/?indique=CODIGO`.
- O cadastro aceita o código manualmente e preenche automaticamente quando a pessoa chega pelo link.
- O código de quem indicou será associado ao novo cadastro no servidor; o navegador nunca concede crédito.

## Regra de crédito
- Recompensa: R$ 5,00 em crédito interno no Serviço Certo.
- Crédito não sacável, não transferível e utilizável apenas em serviços/cobranças futuras da plataforma, quando a cobrança for ativada.
- Durante a fase gratuita, o crédito fica registrado como saldo promocional pendente/disponível, sem gerar pagamento ou saque.
- Liberar o crédito somente após validação do cadastro indicado: e-mail confirmado, telefone validado e checagem de duplicidade/abuso. Para perfis profissionais, considerar também a aprovação do cadastro profissional pela moderação.
- Um cadastro não pode indicar a si próprio; bloquear duplicidade por conta, e-mail, telefone e demais sinais de fraude disponíveis.
- Registrar indicação, status, motivo de validação/recusa, data e lançamento de crédito em trilha de auditoria.

## Implementação segura necessária no backend
1. Criar código único por usuário no servidor, com índice UNIQUE.
2. Armazenar a relação indicador/indicado uma única vez, com restrição UNIQUE para o usuário indicado.
3. Criar carteira/ledger imutável de créditos; não manter saldo editável diretamente pelo cliente.
4. Validar indicação e lançar R$ 5,00 por função/trigger confiável após os critérios de elegibilidade.
5. Aplicar RLS para que o usuário leia apenas o próprio código, indicações e saldo; nenhum usuário pode criar ou alterar lançamentos de crédito diretamente.
6. Criar ferramentas administrativas para consultar, aprovar, recusar e auditar indicações suspeitas.

## Estado desta etapa
O formulário de cadastro no frontend captura o código opcional e aceita o parâmetro `indique` na URL. O código é enviado em metadados de cadastro como `referral_code_entered`, ainda não gera crédito. A geração dos códigos, validação, carteira e recompensa dependem de implementação backend e autorização para alterar o Supabase.