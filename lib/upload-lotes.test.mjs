import assert from "node:assert/strict";
import { test } from "node:test";
import {
  arquivoAceito,
  ENVIOS_SIMULTANEOS,
  enviarEmLotes,
  FOTOS_POR_LOTE,
  TAMANHO_MAXIMO_BYTES,
} from "./upload-lotes.ts";

const criarFotos = (quantidade) =>
  Array.from({ length: quantidade }, (_, i) => ({
    name: `foto-${i}.jpg`,
    type: "image/jpeg",
    size: 10,
  }));

function criarDeps(sobrescrever = {}) {
  const registradas = new Set();
  let maiorLote = 0;
  return {
    registradas,
    maiorLote: () => maiorLote,
    assinar: async (lote) => {
      maiorLote = Math.max(maiorLote, lote.length);
      return {
        success: true,
        uploads: lote.map(({ nome }) => ({ url: nome, key: `k/${nome}` })),
      };
    },
    enviar: async () => {},
    registrar: async (keys) => {
      keys.forEach((key) => registradas.add(key));
      return { success: true };
    },
    aoProgredir: () => {},
    esperar: async () => {},
    ...sobrescrever,
  };
}

test("envia 219 fotos em lotes, sem perder nenhuma", async () => {
  const deps = criarDeps();
  const resultado = await enviarEmLotes(criarFotos(219), [], deps);
  assert.equal(resultado.registradas, 219);
  assert.equal(deps.registradas.size, 219);
  assert.equal(deps.maiorLote(), FOTOS_POR_LOTE);
  assert.equal(resultado.erro, null);
});

test("links com validade curta não expiram na fila", async () => {
  // Relógio simulado: o tempo avança 10 s por envio e o link vale 900 s.
  let agora = 0;
  const deps = criarDeps({
    assinar: async (lote) => ({
      success: true,
      uploads: lote.map(({ nome }) => ({
        url: String(agora + 900),
        key: `k/${nome}`,
      })),
    }),
    enviar: async (url) => {
      if (agora > Number(url)) throw new Error("403");
      agora += 10;
    },
  });
  const resultado = await enviarEmLotes(criarFotos(1000), [], deps);
  assert.ok(agora > 900);
  assert.equal(resultado.registradas, 1000);
});

test("falha passageira é repetida sozinha", async () => {
  const vistas = new Set();
  const deps = criarDeps({
    enviar: async (url) => {
      if (!vistas.has(url)) {
        vistas.add(url);
        throw new Error("rede");
      }
    },
  });
  const resultado = await enviarEmLotes(criarFotos(30), [], deps);
  assert.equal(resultado.registradas, 30);
});

test("foto que falha sempre fica pendente e as outras são salvas", async () => {
  const deps = criarDeps({
    enviar: async (url) => {
      if (url === "foto-25.jpg") throw new Error("recusada");
    },
  });
  const resultado = await enviarEmLotes(criarFotos(50), [], deps);
  assert.equal(resultado.registradas, 49);
  assert.deepEqual(
    resultado.arquivosPendentes.map(({ name }) => name),
    ["foto-25.jpg"],
  );
  assert.equal(resultado.erro, "recusada");
});

test("falha no registro não reenvia o arquivo, só registra de novo", async () => {
  const falho = await enviarEmLotes(
    criarFotos(5),
    [],
    criarDeps({ registrar: async () => ({ success: false, error: "banco" }) }),
  );
  assert.equal(falho.keysPendentes.length, 5);
  assert.equal(falho.arquivosPendentes.length, 0);

  let envios = 0;
  const deps = criarDeps({ enviar: async () => void (envios += 1) });
  const repetido = await enviarEmLotes([], falho.keysPendentes, deps);
  assert.equal(repetido.registradas, 5);
  assert.equal(envios, 0);
});

test("sessão perdida no meio preserva o que já foi salvo", async () => {
  let lotes = 0;
  const base = criarDeps();
  const deps = {
    ...base,
    assinar: async (lote) =>
      ++lotes > 2
        ? { success: false, error: "Entre na sua conta" }
        : base.assinar(lote),
  };
  const resultado = await enviarEmLotes(criarFotos(100), [], deps);
  assert.equal(resultado.registradas, 2 * FOTOS_POR_LOTE);
  assert.equal(resultado.arquivosPendentes.length, 100 - 2 * FOTOS_POR_LOTE);
  assert.equal(resultado.erro, "Entre na sua conta");
});

test("só aceita formatos que o processamento suporta", () => {
  const foto = { type: "image/jpeg", size: 1000 };
  assert.ok(arquivoAceito(foto));
  assert.ok(!arquivoAceito({ ...foto, type: "image/heic" }));
  assert.ok(!arquivoAceito({ ...foto, type: "image/svg+xml" }));
  assert.ok(!arquivoAceito({ ...foto, type: "" }));
  assert.ok(!arquivoAceito({ ...foto, size: TAMANHO_MAXIMO_BYTES + 1 }));
});

test("uma foto lenta não segura as demais nem o registro dos outros lotes", async () => {
  let liberar;
  const lenta = new Promise((resolve) => (liberar = resolve));
  const deps = criarDeps({
    enviar: async (url) => {
      if (url === "foto-0.jpg") await lenta;
    },
  });
  const envio = enviarEmLotes(criarFotos(100), [], deps);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(deps.registradas.size, 80);
  liberar();
  assert.equal((await envio).registradas, 100);
});

test("respeita o limite de envios simultâneos e não assina tudo de uma vez", async () => {
  let ativos = 0;
  let pico = 0;
  let assinadas = 0;
  let enviadas = 0;
  let maiorFila = 0;
  const base = criarDeps();
  const deps = {
    ...base,
    assinar: async (lote) => {
      assinadas += lote.length;
      maiorFila = Math.max(maiorFila, assinadas - enviadas);
      return base.assinar(lote);
    },
    enviar: async () => {
      pico = Math.max(pico, ++ativos);
      await new Promise((resolve) => setTimeout(resolve, 1));
      ativos -= 1;
      enviadas += 1;
    },
  };
  await enviarEmLotes(criarFotos(300), [], deps);
  assert.equal(pico, ENVIOS_SIMULTANEOS);
  assert.ok(maiorFila <= FOTOS_POR_LOTE + 2 * ENVIOS_SIMULTANEOS);
});
