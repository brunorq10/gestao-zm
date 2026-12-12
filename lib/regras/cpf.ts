// CPF da aluna (RN-21, RN-22). Guardado só com os 11 dígitos; exibido com
// máscara. Nas listagens, mascarado (RN-95: dado pessoal exposto só no
// necessário).

/** Remove tudo que não é dígito. */
export function limparCpf(texto: string): string {
  return texto.replace(/\D/g, "");
}

/** Confere tamanho, sequências repetidas e os dois dígitos verificadores. */
export function cpfValido(texto: string): boolean {
  const cpf = limparCpf(texto);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digitos = cpf.split("").map(Number);
  const verificador = (quantidade: number) => {
    let soma = 0;
    for (let i = 0; i < quantidade; i++) soma += digitos[i]! * (quantidade + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return verificador(9) === digitos[9] && verificador(10) === digitos[10];
}

/** "52998224725" → "529.982.247-25". */
export function formatarCpf(cpf: string): string {
  const d = limparCpf(cpf);
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** "52998224725" → "***.***.247-25": suficiente para distinguir homônimas. */
export function mascararCpf(cpf: string): string {
  const d = limparCpf(cpf);
  if (d.length !== 11) return "***";
  return `***.***.${d.slice(6, 9)}-${d.slice(9)}`;
}
