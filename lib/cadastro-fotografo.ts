export type CadastroFotografo = {
  nome: string;
  whatsapp: string;
  portfolio: string;
};

type Resultado =
  | {
      success: true;
      dados: { nome: string; whatsapp: string; portfolio: string | null };
    }
  | { success: false; error: string };

export function validarCadastro(entrada: CadastroFotografo): Resultado {
  if (
    typeof entrada?.nome !== "string" ||
    typeof entrada.whatsapp !== "string" ||
    typeof entrada.portfolio !== "string"
  ) {
    return { success: false, error: "Preencha os dados corretamente." };
  }

  const nome = entrada.nome.trim();
  if (nome.length < 3 || nome.length > 100) {
    return { success: false, error: "Informe seu nome completo." };
  }

  const whatsapp = entrada.whatsapp.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (!/^\d{10,11}$/.test(whatsapp)) {
    return { success: false, error: "Informe o WhatsApp com DDD." };
  }

  const texto = entrada.portfolio.trim();
  if (!texto) {
    return { success: true, dados: { nome, whatsapp, portfolio: null } };
  }

  // O link é aberto pelo dono da plataforma: só http(s), nunca `javascript:`.
  const completo = /^[a-z][a-z0-9+.-]*:/i.test(texto) ? texto : `https://${texto}`;
  const url = URL.canParse(completo) ? new URL(completo) : null;
  if (
    !url ||
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname.includes(".") ||
    url.href.length > 300
  ) {
    return { success: false, error: "Informe um link de portfólio válido." };
  }

  return { success: true, dados: { nome, whatsapp, portfolio: url.href } };
}
