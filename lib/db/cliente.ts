// Cliente Prisma SEM auditoria. Uso restrito a este diretório e ao seed.
// O resto do sistema importa de "@/lib/db", que só expõe o cliente auditado
// para escrita (RN-88).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

function criarCliente() {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) {
    throw new Error("DATABASE_URL não definida no ambiente.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// Em desenvolvimento, o hot reload do Next recria módulos; reaproveitar a
// instância evita abrir um pool de conexões novo a cada recarga.
const globalParaPrisma = globalThis as unknown as {
  prismaBase?: ReturnType<typeof criarCliente>;
};

export const prismaBase = globalParaPrisma.prismaBase ?? criarCliente();

if (process.env.NODE_ENV !== "production") {
  globalParaPrisma.prismaBase = prismaBase;
}
