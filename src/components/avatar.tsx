import type { Perfil } from "@/lib/dados";

export function Avatar({ perfil, tamanho = 40 }: { perfil: Pick<Perfil, "display_name" | "avatar">; tamanho?: number }) {
  const { photo_url, emoji, color } = perfil.avatar ?? {};
  const estilo = { width: tamanho, height: tamanho, fontSize: tamanho * 0.45 };

  if (photo_url && !emoji) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo_url} alt="" style={estilo} className="rounded-full object-cover" referrerPolicy="no-referrer" />;
  }
  return (
    <span
      style={{ ...estilo, backgroundColor: color ?? "#e0e7ff" }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-indigo-900"
    >
      {emoji ?? perfil.display_name.charAt(0).toUpperCase()}
    </span>
  );
}
