import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function sair(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}

// POST: botão "Sair da conta".
export const POST = sair;
// GET: usado quando a sessão aponta para uma conta que não existe mais.
export const GET = sair;
