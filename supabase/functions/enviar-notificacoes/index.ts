// Envia por Web Push as notificações pendentes (pushed_at nulo).
// Chamada a cada minuto pelo pg_cron (private.dispatch_push) com o header x-cron-secret.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type Notificacao = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  data: { url?: string; task_id?: string } | null;
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function destino(n: Notificacao) {
  if (n.data?.url) return n.data.url;
  if (n.data?.task_id) return `/tarefas/${n.data.task_id}`;
  if (n.type.startsWith("partner")) return "/perfil";
  return "/";
}

async function config() {
  const { data, error } = await supabase.rpc("get_push_config");
  if (error) throw error;
  return (data ?? {}) as Record<string, string>;
}

Deno.serve(async (req) => {
  let cfg = await config();
  if (!cfg.cron_secret || req.headers.get("x-cron-secret") !== cfg.cron_secret) {
    return json({ erro: "não autorizado" }, 401);
  }

  // Primeira execução: cria o par de chaves VAPID e guarda no Vault.
  if (!cfg.vapid_private_key) {
    const k = webpush.generateVAPIDKeys();
    await supabase.rpc("store_vapid_keys", { p_public: k.publicKey, p_private: k.privateKey });
    cfg = await config();
  }
  webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public_key, cfg.vapid_private_key);

  // "Reserva" as pendentes de forma atômica (evita envio duplicado se duas execuções se cruzarem).
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: pendentes } = await supabase
    .from("notifications")
    .select("id")
    .is("pushed_at", null)
    .gt("created_at", desde)
    .order("created_at")
    .limit(200);
  if (!pendentes?.length) return json({ notificacoes: 0 });

  const { data: notifs } = await supabase
    .from("notifications")
    .update({ pushed_at: new Date().toISOString() })
    .in("id", pendentes.map((p) => p.id))
    .is("pushed_at", null)
    .select("id, user_id, type, title, body, data")
    .returns<Notificacao[]>();
  if (!notifs?.length) return json({ notificacoes: 0 });

  const usuarios = [...new Set(notifs.map((n) => n.user_id))];
  const { data: aparelhos } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", usuarios);

  let enviadas = 0;
  let falhas = 0;
  const expiradas = new Set<string>();

  await Promise.all(
    notifs.flatMap((n) =>
      (aparelhos ?? [])
        .filter((a) => a.user_id === n.user_id)
        .map(async (a) => {
          try {
            await webpush.sendNotification(
              { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
              JSON.stringify({ title: n.title, body: n.body ?? "", url: destino(n), tag: n.id }),
              { TTL: 60 * 60 * 12, urgency: "normal" },
            );
            enviadas++;
          } catch (e) {
            falhas++;
            const status = (e as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) expiradas.add(a.id); // aparelho desinscrito
            else console.error("falha no push", status, (e as Error).message);
          }
        }),
    ),
  );

  if (expiradas.size) await supabase.from("push_subscriptions").delete().in("id", [...expiradas]);

  return json({ notificacoes: notifs.length, enviadas, falhas, aparelhos_removidos: expiradas.size });
});
