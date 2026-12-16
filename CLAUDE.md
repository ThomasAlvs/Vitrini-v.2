# Vitrini

Marketplace de fotografia esportiva. Código de domínio, interface e respostas em português (pt-BR).

@AGENTS.md

## Comandos

- Instalar: `npm ci`
- Gerar cliente Prisma e tipos de rotas (antes do typecheck): `npx prisma generate && npx next typegen`
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint` (os avisos de `no-img-element` já existiam)
- Build: `npm run build`. Exige `DATABASE_URL` definida, mas uma URL fictícia basta.
- Ainda não há testes automatizados.

## Decisões de negócio

Prevalecem sobre `prd_v2.md` quando houver conflito.

- Só fotógrafos aprovados pelo dono da plataforma podem criar eventos e vender.
- O pagamento entra na conta Stripe da plataforma, que retém 9% de cada venda.
- O restante vira saldo do fotógrafo, que ele pode sacar na próxima 00:00.
- O dono da plataforma adianta esses repasses do próprio bolso, porque o Stripe libera o dinheiro depois. O sistema precisa mostrar quanto repassar e para quem. O Pix é feito manualmente, fora do sistema, que só registra o repasse.
- Reembolso ou contestação desconta do saldo do fotógrafo, que pode ficar negativo.
- O preço é único por evento, não por foto.

## Regras

- Dinheiro: use `Decimal` ou centavos inteiros, nunca `float`. Calcule preço, comissão e saldo sempre no servidor.
- Toda Server Action valida a entrada e confere login e participação no evento. O `proxy.ts` sozinho não protege as actions.
- Nunca apague do S3 o original de uma foto que esteja em algum pedido.
- Originais só saem por URL assinada, e apenas para quem pagou ou participa do evento.

## Armadilhas

- O servidor de produção não tem fontes: `<text>` em SVG processado pelo `sharp` vira quadradinhos, embora funcione no Windows. Desenhe letras como `<path>`.
- A configuração do Prisma fica em `prisma7.config.ts`, não em `prisma.config.ts`. O nome é reconhecido pela CLI.
- `app/actions/checkout.ts` usa o domínio de produção fixo: depois do checkout local, o Stripe volta para o site real.

## Git

- Trabalhe em branch. Commit e push na branch estão liberados.
- Nunca faça push nem merge direto na `main` sem o dono pedir.
