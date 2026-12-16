import assert from "node:assert/strict";
import { test } from "node:test";
import { interpretarCarrinho } from "./carrinho.ts";

test("lê o carrinho salvo, sem repetidas", () => {
  assert.deepEqual(interpretarCarrinho('["a","b","a"]'), ["a", "b"]);
});

test("conteúdo inválido vira carrinho vazio em vez de quebrar a página", () => {
  for (const valor of ["", "{", "null", '{"a":1}', "42"]) {
    assert.deepEqual(interpretarCarrinho(valor), []);
  }
  assert.deepEqual(interpretarCarrinho('["a",1,null]'), ["a"]);
});
