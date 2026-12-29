# Belarmino Hub

Central de gestão interna da belarmino agency.

- **Endereço:** https://belarminoagency.github.io/hub/
- **Banco e login:** Supabase, projeto `belarmino-hub` (região São Paulo, plano gratuito), organização "belarmino agency catalogos"
- **Hospedagem:** GitHub Pages (este repositório)

## Segurança
- `config.js` tem só a chave **publicável** (anon). Ela pode ficar pública.
- A `service_role` / secret key **nunca** entra neste repositório.
- Toda tabela tem Row Level Security (RLS):
  - Quem não foi liberado pelo administrador não lê nem grava nada.
  - Financeiro: toda a equipe vê; só o administrador lança, edita, exclui e autoriza distribuições.
  - Operação Belarmino 2027 (dados pessoais do Kaique): só o administrador.
  - Excluir empresas, clientes, contratos e reuniões: só o administrador.
  - Ninguém altera o próprio papel ou a própria liberação. O sistema sempre mantém um administrador.
- Funções internas ficam no schema `private`, fora da API.
- Todas as alterações vão para a tabela `auditoria` (Registro de atividades).

## Automação
- `pg_cron`: toda segunda às 00h05 e toda quarta às 12h (Brasília), a função `hub_garantir_reuniao()` cria a pauta da semana. A reunião é marcada para quarta, 20h.
- Ao abrir o app, se a pauta da semana ainda não existir, ela é criada.
- Mover uma empresa de etapa no CRM gera a atividade comercial do dia. Índices únicos impedem a contagem duplicada.

## Preservar os dados em atualizações
- Mudanças no banco: sempre por **migração nova** (`alter table … add column …`). Nunca `drop` ou `truncate` em tabela com dados.
- O app só lê e grava pelo Supabase, então trocar os arquivos deste diretório não apaga nada.
- O plano gratuito não tem backup automático. Use **Relatórios → Baixar backup completo (JSON)** uma vez por mês.

## Limites do plano gratuito
- O projeto é pausado após 7 dias sem uso. Para reativar: painel do Supabase → Restore. Nenhum dado é perdido.
- 500 MB de banco.
- 2 projetos ativos por organização.
- Poucos e-mails de autenticação por hora.

## Tudo configurável (Ajustes)
Metas (tabela `tipos_meta`), etapas do funil (`etapas`), categorias financeiras (`categorias`), divisão do lucro, tipos de evento, perguntas da reunião e nomes/visibilidade das abas (`config.modulos`) são editados pelo administrador em Ajustes. Itens com histórico são arquivados, nunca apagados. Funcionários são convidados/excluídos pela Edge Function `equipe-admin` (a chave secreta fica só no servidor do Supabase).
