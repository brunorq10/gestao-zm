import { cookies } from "next/headers";
import { EstruturaSistema } from "@/components/estrutura/estrutura-sistema";
import { pode } from "@/lib/auth/permissoes";
import { exigirUsuario } from "@/lib/auth/sessao";
import { COOKIE_MENU, lerMenuRecolhido, MENU } from "@/lib/navegacao";
import { hojeEmSaoPaulo } from "@/lib/formatacao";
import { COOKIE_TEMA, lerTema } from "@/lib/tema";
import { contadoresDoMenu } from "./_inicio/contadores";

// Toda rota dentro de (sistema) exige usuário ativo, relido do banco (RN-94).
export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  // RN-94: só aparece o que o perfil pode usar; grupo vazio some.
  // Números no menu (30/11/2026): trocas atrasadas, onboardings travados, parcelas vencidas.
  const contadores = await contadoresDoMenu(usuario, hojeEmSaoPaulo());
  const menu = MENU.map((grupo) => ({
    ...grupo,
    itens: grupo.itens
      .filter((item) => !item.permissao || pode(usuario.perfil, item.permissao))
      .map((item) => ({ ...item, contador: contadores[item.icone] })),
  })).filter((grupo) => grupo.itens.length > 0);
  const preferencias = await cookies();
  const tema = lerTema(preferencias.get(COOKIE_TEMA)?.value);
  const recolhido = lerMenuRecolhido(preferencias.get(COOKIE_MENU)?.value);

  return (
    <EstruturaSistema usuario={{ nome: usuario.nome, email: usuario.email }} menu={menu} tema={tema} recolhido={recolhido}>
      {children}
    </EstruturaSistema>
  );
}
