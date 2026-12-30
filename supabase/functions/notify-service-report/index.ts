import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
function getSecretKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) { try { const parsed = JSON.parse(raw); if (parsed.default) return parsed.default; } catch {} }
  return "";
}
function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]!));
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  const url = Deno.env.get("SUPABASE_URL") || "";
  const secret = getSecretKey();
  const publishable = (() => {
    const direct = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
    if (direct) return direct;
    const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    if (raw) { try { const parsed = JSON.parse(raw); if (parsed.default) return parsed.default; } catch {} }
    return "";
  })();
  if (!url || !secret || !publishable) return json({ error: "Configuração indisponível." }, 500);
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sessão não informada." }, 401);
  const caller = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await caller.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessão inválida." }, 401);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Requisição inválida." }, 400); }
  const reportId = Number(body.report_id);
  if (!Number.isSafeInteger(reportId) || reportId <= 0) return json({ error: "Denúncia inválida." }, 400);
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: report, error: reportError } = await admin.from("service_reports")
    .select("id,request_id,reporter_id,reported_user_id,reporter_role,description,evidence_paths,created_at")
    .eq("id", reportId).maybeSingle();
  if (reportError) return json({ error: "Não foi possível consultar a denúncia." }, 500);
  if (!report || report.reporter_id !== auth.user.id) return json({ error: "Denúncia não encontrada." }, 404);
  const [{ data: request }, { data: reporter }, { data: reported }, { data: category }, { data: reporterAuth }, { data: reportedAuth }] = await Promise.all([
    admin.from("service_requests").select("id,title,description,client_phone,client_email,photo_paths").eq("id", report.request_id).maybeSingle(),
    admin.from("profiles").select("full_name,phone").eq("id", report.reporter_id).maybeSingle(),
    admin.from("profiles").select("full_name,phone").eq("id", report.reported_user_id).maybeSingle(),
    admin.from("service_requests").select("category_id").eq("id", report.request_id).maybeSingle().then(async ({data}) => data?.category_id ? await admin.from("service_categories").select("name").eq("id",data.category_id).maybeSingle() : {data:null}),
    admin.auth.admin.getUserById(report.reporter_id),
    admin.auth.admin.getUserById(report.reported_user_id),
  ]);
  const reporterEmail = reporterAuth?.data?.user?.email || "";
  const reportedEmail = reportedAuth?.data?.user?.email || "";
  const reportPaths = Array.isArray(report.evidence_paths) ? report.evidence_paths : [];
  const requestPaths = Array.isArray(request?.photo_paths) ? request.photo_paths : [];
  const reportSigned = reportPaths.length ? await admin.storage.from("service-report-evidence").createSignedUrls(reportPaths, 60 * 60 * 24 * 7) : { data: [] as any[] };
  const requestSigned = requestPaths.length ? await admin.storage.from("service-request-photos").createSignedUrls(requestPaths, 60 * 60 * 24 * 7) : { data: [] as any[] };
  const evidenceLinks = (reportSigned.data || []).map((item: any, index: number) => item.signedUrl
    ? '<li><a href="' + escapeHtml(item.signedUrl) + '">Evidência da denúncia ' + (index + 1) + '</a></li>' : "").join("");
  const requestPhotoLinks = (requestSigned.data || []).map((item: any, index: number) => item.signedUrl
    ? '<li><a href="' + escapeHtml(item.signedUrl) + '">Foto original do pedido ' + (index + 1) + '</a></li>' : "").join("");
  const apiKey = Deno.env.get("RESEND_API_KEY") || "";
  if (!apiKey) return json({ ok: true, email_sent: false, email_status: "pending_configuration", message: "Denúncia registrada. O envio automático ao suporte depende da configuração da chave de e-mail." });
  const from = Deno.env.get("REPORT_FROM_EMAIL") || "Serviço Certo <nao-responda@auth.servicocerto.tec.br>";
  const html = `
    <h2>Nova denúncia — Serviço Certo</h2>
    <p><b>Protocolo:</b> #${report.id} · <b>Pedido:</b> #${report.request_id}</p>
    <p><b>Quem denunciou:</b> ${escapeHtml(reporter?.full_name || "Não informado")} (${escapeHtml(report.reporter_role === "client" ? "Cliente" : "Profissional")})<br>
    <b>E-mail:</b> ${escapeHtml(reporterEmail)}<br><b>Telefone:</b> ${escapeHtml(reporter?.phone || "")}</p>
    <p><b>Quem foi denunciado:</b> ${escapeHtml(reported?.full_name || "Não informado")}<br>
    <b>E-mail:</b> ${escapeHtml(reportedEmail)}<br><b>Telefone:</b> ${escapeHtml(reported?.phone || "")}</p>
    <p><b>Categoria:</b> ${escapeHtml(category?.data?.name || "Não informada")}<br><b>Solicitação:</b> ${escapeHtml(request?.title || "")}</p>
    <h3>Relato</h3><p style="white-space:pre-wrap">${escapeHtml(report.description)}</p>
    <h3>Descrição original do pedido</h3><p style="white-space:pre-wrap">${escapeHtml(request?.description || "Sem descrição")}</p>
    <h3>Evidências anexadas à denúncia</h3><ul>${evidenceLinks || "<li>Nenhum anexo</li>"}</ul>
    <h3>Fotos originais da solicitação</h3><ul>${requestPhotoLinks || "<li>Nenhuma foto no pedido original</li>"}</ul>
    <p>Enviado em: ${escapeHtml(new Date(report.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }))}</p>
    <p>Este e-mail contém dados pessoais e deve ser tratado somente pela equipe autorizada.</p>`;
  const send = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: ["suporte@servicocerto.tec.br"], subject: "Nova denúncia Serviço Certo — #" + report.id, html }),
  });
  if (!send.ok) {
    const details = await send.text();
    console.error("Resend report notification failed", send.status, details.slice(0, 500));
    return json({ ok: true, email_sent: false, email_status: "send_failed", message: "Denúncia registrada. O aviso por e-mail não foi enviado; ela permanece salva no painel." });
  }
  return json({ ok: true, email_sent: true, email_status: "sent" });
});