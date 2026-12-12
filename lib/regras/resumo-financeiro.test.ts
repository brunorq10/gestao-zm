import { describe, expect, it } from "vitest";
import { lerDiaCalendario } from "./dia-calendario";
import { resumoFinanceiro } from "./resumo-financeiro";

const d = (t: string) => lerDiaCalendario(t)!;
const hoje = d("2026-09-29");

describe("resumo financeiro da venda", () => {
  it("em atraso: soma o vencido, maior atraso e faixa; próximo vencimento é o da parcela a vencer", () => {
    const r = resumoFinanceiro(
      {
        parcelas: [
          { valor: "500.00", vencimento: d("2026-08-20"), recebido: "200.00" }, // 40 dias
          { valor: "500.00", vencimento: d("2026-09-20"), recebido: "0" }, // 9 dias
          { valor: "500.00", vencimento: d("2026-10-20"), recebido: "0" },
          { valor: "500.00", vencimento: d("2026-11-20"), recebido: "0" },
        ],
        recebimentos: [{ data: d("2026-08-25"), tipo: "baixa", liquido: "198.00", estornada: false }],
      },
      hoje,
    );
    expect(r.devido.toFixed(2)).toBe("2000.00");
    expect(r.pago.toFixed(2)).toBe("200.00");
    expect(r.falta.toFixed(2)).toBe("1800.00");
    expect(r.vencido.toFixed(2)).toBe("800.00");
    expect(r.parcelasVencidas).toBe(2);
    expect(r.diasAtraso).toBe(40);
    expect(r.faixa).toBe("suspensao");
    expect(r.situacao).toBe("em_atraso");
    expect(r.proximoVencimento?.data.toISOString().slice(0, 10)).toBe("2026-10-20");
    expect(r.liquido.toFixed(2)).toBe("198.00");
    expect(r.ultimoPagamento?.toISOString().slice(0, 10)).toBe("2026-08-25");
  });

  it("baixa estornada não conta como último pagamento; líquido desconta o estorno", () => {
    const r = resumoFinanceiro(
      {
        parcelas: [{ valor: "300.00", vencimento: d("2026-10-10"), recebido: "0" }],
        recebimentos: [
          { data: d("2026-09-01"), tipo: "baixa", liquido: "300.00", estornada: true },
          { data: d("2026-09-02"), tipo: "estorno", liquido: "300.00", estornada: false },
        ],
      },
      hoje,
    );
    expect(r.ultimoPagamento).toBeNull();
    expect(r.liquido.toFixed(2)).toBe("0.00");
    expect(r.situacao).toBe("em_dia");
  });

  it("quitado quando não falta nada", () => {
    const r = resumoFinanceiro({ parcelas: [{ valor: "1200.00", vencimento: d("2026-08-01"), recebido: "1200.00" }], recebimentos: [] }, hoje);
    expect(r.situacao).toBe("quitado");
    expect(r.proximoVencimento).toBeNull();
  });

  it("venda sem parcelas", () => {
    expect(resumoFinanceiro({ parcelas: [], recebimentos: [] }, hoje).situacao).toBe("sem_parcelas");
  });
});
