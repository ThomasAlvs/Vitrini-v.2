# Vitrini

Marketplace de fotografia esportiva. Código de domínio, interface e respostas em português (pt-BR).

@AGENTS.md

## Comandos

- Instalar: `npm ci`
- Gerar cliente Prisma e tipos de rotas (antes do typecheck): `npx prisma generate && npx next typegen`
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint` (os avisos de `no-img-element` já existiam)
- Build: `npm run build`. Exige `DATABASE_URL` definida, mas uma URL fictícia basta.
- Testes: `npm test` (runner nativo do Node, arquivos `*.test.mjs` ao lado do código). Um só: `node --test lib/upload-lotes.test.mjs`

## Decisões de negócio

Prevalecem sobre `prd_v2.md` quando houver conflito.

- Só fotógrafos aprovados pelo dono da plataforma podem criar eventos e vender.
- O pagamento entra na conta Stripe da plataforma, que retém 9% de cada venda. A tarifa do Stripe sai desses 9%, não do fotógrafo: cerca de 5% das vendas são no cartão, em geral acima de R$ 50. O foco é Pix.
- O restante vira saldo do fotógrafo, que ele pode sacar na próxima 00:00.
- O dono da plataforma adianta esses repasses do próprio bolso, porque o Stripe libera o dinheiro depois. O sistema precisa mostrar quanto repassar e para quem. O Pix é feito manualmente, fora do sistema, que só registra o repasse.
- Reembolso ou contestação desconta do saldo do fotógrafo, que pode ficar negativo.
- O preço é único por evento, não por foto.

## Regras

- Dinheiro: use `Decimal` ou centavos inteiros, nunca `float`. Calcule preço, comissão e saldo sempre no servidor.
- Toda Server Action valida a entrada e confere login e participação no evento. O `proxy.ts` sozinho não protege as actions.
- Criar, publicar ou enviar fotos exige `podeVender()` de `lib/acesso.ts`. O dono é quem tem o e-mail verificado em `ADMIN_EMAILS` (variável da Vercel, separada por vírgula); sem ela, ninguém aprova.
- Nunca apague do S3 o original de uma foto que esteja em algum pedido, mesmo pendente. Ela é ocultada com `excluida_em`, então toda listagem ou venda de fotos filtra `excluida_em: null`; a entrega de pedidos não filtra.
- Mudança no banco sempre por migração em `prisma/migrations`, nunca `db push`. Aplique no banco antes de publicar o código que depende dela.
- Originais só saem por URL assinada, e apenas para quem pagou ou participa do evento.
- Prévias: cada foto tem `watermarks/{id}.webp` e `watermarks/{id}-mini.webp`. Assine com `assinarPreview` (URL estável, aproveita o cache e reduz o custo do S3).

## Armadilhas

- O servidor de produção não tem fontes: `<text>` em SVG processado pelo `sharp` vira quadradinhos, embora funcione no Windows. Desenhe letras como `<path>`.
- A configuração do Prisma fica em `prisma7.config.ts`, não em `prisma.config.ts`. O nome é reconhecido pela CLI.
- `lib/site.ts` tem o domínio de produção fixo: depois do checkout local, o Stripe volta para o site real.

## Git

- Trabalhe em branch. Commit e push na branch estão liberados.
- Nunca faça push nem merge direto na `main` sem o dono pedir.
