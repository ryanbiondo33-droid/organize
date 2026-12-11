# Organizador diário, semanal e mensal — Design

## Intenção e porquê
Um app pessoal de organização que a pessoa realmente queira abrir. Hoje ela não usa nenhum
organizador porque não se sente confortável com as interfaces existentes. O sucesso é medido
por conforto: uma tela calma, que mostra só o essencial e que dá vontade de usar todo dia.

## Objetivos
- Três visões: **Dia**, **Semana** e **Mês**, trocadas por abas no topo.
- Três tipos de item no mesmo app:
  - **Compromissos**: com horário.
  - **Tarefas**: com caixa de marcar como feita.
  - **Hábitos**: acompanhamento diário, mostrado como bolinhas preenchidas ou vazias.
- **Tudo arrastável**: reordenar itens e mover um item entre dias, nas três visões, com
  mouse no computador e com o dedo no celular.
- Uso no **celular e no computador**, com os mesmos dados sincronizados.
- **Repetição** (pedido de quem vai usar): compromissos e tarefas podem se repetir.
- **Hábitos com frequência** (pedido de quem vai usar): diários, em dias fixos da semana ou
  "N vezes por semana".
- **Lembretes** (pedido de quem vai usar): avisos no celular e no computador antes de
  compromissos e de tarefas com horário.

## Não-objetivos (por enquanto)
- Publicação na App Store ou na Play Store.
- Compartilhar a agenda com outras pessoas.
- Integração com Google Agenda ou outros calendários.

## Anti-objetivos
- Uma interface lotada, colorida demais ou cheia de opções. Isso seria um fracasso mesmo
  que tudo funcione, porque é justamente o que afastou a pessoa de outros apps.

## Abordagem escolhida
Foram consideradas três opções:
1. **Site instalável (PWA) com login e sincronização na nuvem.** Escolhida: é um único
   app para os dois aparelhos, mais rápido de construir e de ajustar.
2. Apps nativos para celular e um site para o computador. Descartada: custo, revisão das
   lojas e trabalho duplicado.
3. Página dentro do Claude. Descartada: não vira um app de verdade no celular e limita o
   visual.

## Visual (decidido)
- Estilo **A · Calmo e limpo**, conforme o mockup
  (https://claude.ai/artifact/2k3DnNyVwchB5yCrFeXSBr).
- Fundo branco, texto quase preto e um único acento suave (verde-sálvia).
- Pouquíssimas bordas: separadores finos. Seções rotuladas em cinza: Compromissos, Tarefas
  e Hábitos.
- Idioma: português do Brasil.
- **Modo escuro** (pedido de quem vai usar): segue o tema do aparelho, com opção de trocar à mão.
- Refinamento aprovado (https://claude.ai/artifact/Jst45wxQue9Jmww7GGwoAg): fonte Lexend; número
  do dia grande e fino (peso 200) como único destaque; claro `#ffffff`/`#23262b`, sálvia
  `#6f9e86`; escuro `#1b1e22`/`#e6e7e3`, sálvia `#8cbca2`; caixas de marcar redondas.

## Decisões do Claude (quem vai usar deixou a parte técnica comigo)
- **Tecnologia:** React + Vite + TypeScript, PWA instalável. Dados e login no Supabase
  (login por e-mail com link mágico). Arrastar com dnd-kit, que funciona com mouse e com
  toque.
- **Offline:** o app abre e mostra os dados mesmo sem internet. As edições feitas offline
  são enviadas quando a conexão volta.
- **Visão Semana:** sete colunas no computador e uma lista vertical por dia no celular.
  Arrastar entre dias muda a data do item.
- **Visão Mês:** grade do mês com no máximo três itens por dia e um "+N". Tocar num dia
  abre a visão Dia. Arrastar um item para outro dia muda a data dele.
- **Arrastar um compromisso** para outro dia mantém o horário. Na visão Dia, a ordem
  vertical segue o horário.
- **Tarefa sem data** fica numa caixa de entrada que dá para arrastar para um dia.
- **Hospedagem:** gratuita (Vercel ou Netlify).
- **Regras de repetição:** todo dia; dias escolhidos da semana; todo mês no dia N; a cada
  N dias. Opcionalmente com uma data de término.
- **Arrastar um item repetido:** o app pergunta "Só este" ou "Este e os próximos".
  Marcar uma ocorrência como feita afeta só aquele dia.
- **Hábitos:** não são arrastáveis entre dias, porque são marcados por dia. Dá para
  reordenar a lista. Na visão Dia aparecem como bolinhas para marcar. Na visão Mês
  aparecem só como um pequeno indicador de progresso por dia.
- **Lembretes:** padrão de 15 minutos antes, ajustável por item ou desligável. Usam Web
  Push, com uma função agendada no Supabase que envia os avisos. No iPhone, só funcionam
  com o app instalado na tela inicial (iOS 16.4 ou mais novo). Isso aparece explicado no
  app quando a pessoa ativa os lembretes.
- **Conflito de edição entre aparelhos:** vale a última edição.
- **Arrastar na visão Dia:** os compromissos ficam sempre em ordem de horário, e só as
  tarefas mudam de ordem. Mover um compromisso para outro dia mantém o horário.
- **Telas de Semana, Mês e celular:** seguem o estilo A. Os esboços delas são mostrados
  antes de começar a construção.
- **Ordem de construção:** (1) Dia, Semana e Mês com arrastar e sincronização; (2)
  repetição e hábitos com frequência; (3) lembretes.

## Deixado para o construtor
Estrutura de pastas, esquema do banco, testes e detalhes de animação.
