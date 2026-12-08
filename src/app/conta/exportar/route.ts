import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// LGPD art. 18, II e V: acesso e portabilidade dos dados, em JSON.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: sessao } = await supabase.auth.getClaims();
  if (!sessao) return NextResponse.redirect(new URL("/login", request.url));

  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return NextResponse.json({ erro: "Não foi possível gerar a exportação." }, { status: 500 });

  const dia = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="nossas-tarefas-meus-dados-${dia}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
