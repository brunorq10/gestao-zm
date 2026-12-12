// Marca do sistema: monograma ZM no índigo de destaque.
export function Logotipo({ grande }: { grande?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center bg-linear-to-br from-indigo-400 to-indigo-600 font-bold tracking-tight text-white ring-1 ring-white/15 ${grande ? "size-10 rounded-xl text-sm shadow-md" : "size-8 rounded-lg text-xs shadow-sm"}`}
    >
      ZM
    </span>
  );
}
