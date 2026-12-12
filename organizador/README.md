# Organizador

Planejador pessoal (dia, semana e mês) com tarefas, compromissos e hábitos. Funciona offline como PWA e, opcionalmente, sincroniza entre aparelhos via Supabase (login por link mágico).

## Desenvolvimento

```bash
npm install
npm run dev
```

Sem variáveis de ambiente o app roda em modo somente local (dados no navegador).

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha:

- `VITE_SUPABASE_URL`: URL do projeto Supabase
- `VITE_SUPABASE_ANON_KEY`: chave anônima (anon) do projeto

## Banco de dados (Supabase)

Aplique as migrações de `supabase/migrations/` em ordem, pelo SQL Editor do painel ou com `supabase db push`. Em Authentication, habilite o login por e-mail (link mágico) e adicione a URL do site em Redirect URLs.

## Testes

```bash
TZ=America/Sao_Paulo npm test        # unitários (vitest)
npx playwright test --trace off      # e2e (modo local)
npx playwright test -c playwright.pwa.config.ts --trace off   # PWA offline (build de produção)
```

## Publicação (Netlify)

O `netlify.toml` já define o build (`npm run build`), a pasta publicada (`dist`) e o redirecionamento SPA. Conecte o repositório no Netlify, defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em Site settings > Environment variables e publique.

Para regenerar os ícones: `node scripts/make-icons.mjs`.
