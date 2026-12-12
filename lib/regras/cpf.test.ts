import { describe, expect, it } from "vitest";
import { cpfValido, formatarCpf, limparCpf, mascararCpf } from "./cpf";

describe("cpfValido", () => {
  it.each(["529.982.247-25", "52998224725", "111.444.777-35", " 111 444 777 35 "])("aceita %j", (cpf) => {
    expect(cpfValido(cpf)).toBe(true);
  });

  it.each([
    ["dígito verificador errado", "529.982.247-24"],
    ["segundo dígito errado", "111.444.777-36"],
    ["curto", "5299822472"],
    ["longo", "529982247251"],
    ["sequência repetida", "111.111.111-11"],
    ["zeros", "00000000000"],
    ["vazio", ""],
    ["letras", "abc.def.ghi-jk"],
  ])("recusa %s", (_, cpf) => {
    expect(cpfValido(cpf)).toBe(false);
  });
});

describe("formatação", () => {
  it("limpa a máscara", () => expect(limparCpf("529.982.247-25")).toBe("52998224725"));
  it("formata", () => expect(formatarCpf("52998224725")).toBe("529.982.247-25"));
  it("mascara para listagem", () => expect(mascararCpf("52998224725")).toBe("***.***.247-25"));
  it("não inventa formato para CPF inválido", () => {
    expect(formatarCpf("123")).toBe("123");
    expect(mascararCpf("123")).toBe("***");
  });
});
