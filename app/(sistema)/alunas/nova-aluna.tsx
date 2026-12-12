import { Plus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// O cadastro abre em página própria (decisão de 28/09/2026).
export function NovaAluna({ rotulo = "Novo aluno" }: { rotulo?: string }) {
  return (
    <Button asChild>
      <Link href="/alunas/nova">
        <Plus /> {rotulo}
      </Link>
    </Button>
  );
}
