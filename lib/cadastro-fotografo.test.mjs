import assert from "node:assert/strict";
import { test } from "node:test";
import { validarCadastro } from "./cadastro-fotografo.ts";

const base = { nome: "Ana Souza", whatsapp: "(35) 99853-4504", portfolio: "" };

test("normaliza WhatsApp e portfólio", () => {
  assert.deepEqual(
    validarCadastro({
      ...base,
      whatsapp: "+55 35 99853-4504",
      portfolio: "instagram.com/ana",
    }).dados,
    {
      nome: "Ana Souza",
      whatsapp: "35998534504",
      portfolio: "https://instagram.com/ana",
    },
  );
  assert.equal(validarCadastro(base).dados.portfolio, null);
});

test("DDD 55 não é confundido com o código do país", () => {
  const { dados } = validarCadastro({ ...base, whatsapp: "55 99853-4504" });
  assert.equal(dados.whatsapp, "55998534504");
});

test("recusa dados inválidos e links perigosos", () => {
  for (const ruim of [
    null,
    { ...base, nome: " a " },
    { ...base, whatsapp: "123" },
    { ...base, portfolio: "javascript:alert(1)" },
    { ...base, portfolio: "data:text/html,oi" },
    { ...base, portfolio: "nada" },
  ]) {
    assert.equal(validarCadastro(ruim).success, false);
  }
});
