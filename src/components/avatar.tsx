import { acessorio, moldura, type AvatarDados } from "@/lib/avatar";

type Props = {
  perfil: { display_name: string; avatar: AvatarDados | null };
  tamanho?: number;
};

export function Avatar({ perfil, tamanho = 40 }: Props) {
  const a = perfil.avatar ?? {};
  const usarFoto = !!a.photo_url && (a.use_photo ?? !a.emoji);
  const aro = moldura(a.frame);
  const item = acessorio(a.accessory);
  const borda = aro ? Math.max(2, Math.round(tamanho * 0.07)) : 0;
  const interno = tamanho - borda * 2;

  return (
    <span className="relative inline-flex shrink-0" style={{ width: tamanho, height: tamanho }}>
      <span
        className="flex size-full items-center justify-center rounded-full"
        style={{ background: aro?.estilo, padding: borda }}
      >
        {usarFoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={a.photo_url}
            alt=""
            width={interno}
            height={interno}
            className="rounded-full object-cover"
            style={{ width: interno, height: interno }}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            className="flex items-center justify-center rounded-full font-semibold text-slate-700"
            style={{ width: interno, height: interno, backgroundColor: a.color ?? "#dbeafe", fontSize: interno * 0.5 }}
          >
            {a.emoji ?? perfil.display_name.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      {item && (
        <span
          aria-hidden
          className="absolute leading-none drop-shadow-sm"
          style={{ fontSize: tamanho * 0.38, right: -tamanho * 0.08, top: -tamanho * 0.1 }}
        >
          {item.emoji}
        </span>
      )}
    </span>
  );
}
