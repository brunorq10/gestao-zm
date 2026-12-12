import { describe, expect, it } from "vitest";
import { formatarWhatsapp, normalizarWhatsapp } from "./whatsapp";

describe("normalizarWhatsapp", () => {
  it.each([
    ["(27) 99999-8888", "BR", "5527999998888"],
    ["27 9999-8888", "BR", "552799998888"], // fixo, 8 dígitos
    ["+55 27 99999-8888", "BR", "5527999998888"],
    ["5527999998888", "BR", "5527999998888"],
    ["+351 912 345 678", "PT", "351912345678"],
    ["+1 (305) 555-0123", "US", "13055550123"],
  ])("%j (%s) → %s", (texto, pais, esperado) => {
    expect(normalizarWhatsapp(texto, pais)).toBe(esperado);
  });

  it.each([
    ["", "BR"],
    ["123", "BR"],
    ["55 27 9999", "BR"], // começa com 55 mas não tem DDD + número completo
    ["+1234567890123456", "US"], // mais de 15 dígitos
  ])("recusa %j (%s)", (texto, pais) => {
    expect(normalizarWhatsapp(texto, pais)).toBeNull();
  });

  it("fora do Brasil exige o + com código do país (e nunca acrescenta 55)", () => {
    expect(normalizarWhatsapp("912 345 678", "PT")).toBeNull();
    expect(normalizarWhatsapp("27999998888", "PT")).toBeNull();
    expect(normalizarWhatsapp("+55 27 99999-8888", "PT")).toBe("5527999998888");
  });
});

describe("formatarWhatsapp", () => {
  it("celular brasileiro", () => expect(formatarWhatsapp("5527999998888")).toBe("+55 (27) 99999-8888"));
  it("fixo brasileiro", () => expect(formatarWhatsapp("552799998888")).toBe("+55 (27) 9999-8888"));
  it("outro país", () => expect(formatarWhatsapp("351912345678")).toBe("+351912345678"));
});
