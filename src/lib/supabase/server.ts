import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";

// Cliente para Server Components, Server Actions e Route Handlers.
export async function createClient() {
  const cookieStore = await cookies();
  // O supabase-js lê o relógio (Date.now) para checar a sessão: avisa o Next
  // que isso acontece por requisição, fora do esqueleto pré-renderizado.
  await io();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Chamado de um Server Component: pode ser ignorado,
            // o proxy já renova a sessão.
          }
        },
      },
    },
  );
}
