import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function getSecretKey() {
  // The legacy service-role value is a JWT and works with supabase-js Authorization.
  // Prefer it when present; keep the newer secret-key fallback for projects migrating keys.
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (keys.default) return keys.default;
    } catch {
      // Missing or malformed key configuration is handled by the caller.
    }
  }
  return "";
}

function getPublishableKey() {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (keys.default) return keys.default;
    } catch {
      // Fall through to the legacy publishable key.
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || "";
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function openAiJson(prompt: string, imageUrls: string[], apiKey: string) {
  const content: Record<string, unknown>[] = [{ type: "text", text: prompt }];
  for (const url of imageUrls) {
    content.push({ type: "image_url", image_url: { url, detail: "high" } });
  }
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Você é um avaliador conservador de solicitações de serviços residenciais no Brasil. Analise apenas adequação ao marketplace e coerência entre texto, categoria, serviço e imagens. Não infira identidade, saúde, raça, religião ou outros atributos pessoais. Aprove somente quando a solicitação for legítima, clara e coerente e as imagens forem pertinentes. Em qualquer ambiguidade, baixa qualidade, contradição ou dúvida, use review. Nunca recuse automaticamente. Responda somente JSON com decision ('approve' ou 'review'), confidence (0 a 1) e reason (frase curta em português).",
        },
        { role: "user", content },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`Falha na análise de compatibilidade (HTTP ${response.status}).`);
  const payload = await response.json();
  const raw = payload.choices?.[0]?.message?.content;
  if (!raw) throw new Error("A análise de compatibilidade não retornou resultado.");
  const parsed = JSON.parse(raw);
  const confidence = Number(parsed.confidence);
  return {
    decision: parsed.decision === "approve" ? "approve" : "review",
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0,
    reason: String(parsed.reason || "A solicitação precisa de conferência humana.").slice(0, 500),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Método não permitido." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const secretKey = getSecretKey();
  const publishableKey = getPublishableKey();
  const openAiKey = Deno.env.get("OPENAI_API_KEY") || "";
  if (!supabaseUrl || !secretKey || !publishableKey || !openAiKey) {
    return jsonResponse({ error: "Configuração de moderação incompleta no servidor." }, 500);
  }

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return jsonResponse({ error: "Sessão não informada." }, 401);

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return jsonResponse({ error: "Sessão inválida." }, 401);

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let requestId: number | null = null;
  let photoPath: string | null = null;
  let mode = "request";
  let photoSubmissionId: number | null = null;

  try {
    const body = await req.json();
    requestId = Number(body.request_id);
    mode = body.mode === "photo" ? "photo" : "request";
    photoPath = typeof body.photo_path === "string" ? body.photo_path : null;
    if (!Number.isSafeInteger(requestId) || requestId <= 0) {
      return jsonResponse({ error: "Solicitação inválida." }, 400);
    }

    const { data: request, error: requestError } = await admin
      .from("service_requests")
      .select("id,client_id,category_id,title,description,status,photo_paths")
      .eq("id", requestId)
      .eq("client_id", authData.user.id)
      .maybeSingle();
    if (requestError) throw requestError;
    if (!request) return jsonResponse({ error: "Solicitação não encontrada." }, 404);
    if (request.status !== "pending_review" && mode === "request") {
      return jsonResponse({ ok: true, skipped: true, reason: "A solicitação já saiu da fila inicial." });
    }

    let selectedPhotoPaths: string[] = Array.isArray(request.photo_paths) ? request.photo_paths : [];
    if (mode === "photo") {
      if (!photoPath || !photoPath.startsWith(authData.user.id + "/pedido-" + requestId + "/")) {
        return jsonResponse({ error: "Foto inválida." }, 400);
      }
      const { data: submission, error: submissionError } = await admin
        .from("service_request_photo_submissions")
        .select("id,photo_path,status")
        .eq("request_id", requestId)
        .eq("client_id", authData.user.id)
        .eq("photo_path", photoPath)
        .eq("status", "pending_review")
        .maybeSingle();
      if (submissionError) throw submissionError;
      if (!submission) return jsonResponse({ ok: true, skipped: true, reason: "Foto já processada ou não encontrada." });
      photoSubmissionId = Number(submission.id);
      selectedPhotoPaths = [photoPath];
    }

    const [{ data: category, error: categoryError }, { data: optionRows, error: optionError }] = await Promise.all([
      admin.from("service_categories").select("name").eq("id", request.category_id).maybeSingle(),
      admin.from("service_request_options").select("service_options(name)").eq("request_id", requestId),
    ]);
    if (categoryError) throw categoryError;
    if (optionError) throw optionError;
    const serviceNames = (optionRows || [])
      .map((row: any) => row.service_options?.name)
      .filter(Boolean);
    const contextText = [
      "Categoria: " + (category?.name || "não informada"),
      "Serviços selecionados: " + (serviceNames.join(", ") || "não informados"),
      "Descrição do cliente: " + String(request.description || ""),
      mode === "photo" ? "Esta análise é de uma foto adicional enviada após a publicação." : "Esta é a análise inicial da solicitação.",
    ].join("\n");

    const signedUrls: string[] = [];
    for (const path of selectedPhotoPaths) {
      const { data: signed, error: signedError } = await admin.storage
        .from("service-request-photos")
        .createSignedUrl(path, 600);
      if (signedError || !signed?.signedUrl) throw signedError || new Error("Não foi possível acessar uma imagem.");
      signedUrls.push(signed.signedUrl);
    }

    const moderationInput: Record<string, unknown>[] = [{ type: "text", text: contextText }];
    for (const url of signedUrls) {
      moderationInput.push({ type: "image_url", image_url: { url } });
    }
    const moderationResponse = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { Authorization: `Bearer ${openAiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "omni-moderation-latest", input: moderationInput }),
      signal: AbortSignal.timeout(45000),
    });
    if (!moderationResponse.ok) throw new Error(`Falha na análise de segurança (HTTP ${moderationResponse.status}).`);
    const moderationPayload = await moderationResponse.json();
    const moderation = moderationPayload.results?.[0];
    if (!moderation) throw new Error("A análise de segurança não retornou resultado.");

    let decision: "approve" | "review" = "review";
    let confidence = 0;
    let reason = "A solicitação foi encaminhada para conferência humana.";
    let model = "omni-moderation-latest + gpt-4.1-mini";
    const categories = moderation.categories || {};

    if (!moderation.flagged) {
      const compatibility = await openAiJson(
        "Avalie esta solicitação para um marketplace de profissionais de serviços residenciais.\n" +
        contextText + "\n" +
        "Verifique se a descrição pede um serviço real e permitido, se corresponde à categoria e aos serviços selecionados, e se cada imagem mostra contexto compatível com o serviço. Imagens genéricas, sem contexto suficiente, ou qualquer incerteza devem resultar em review. Não exija que a foto mostre o serviço já concluído; ela pode mostrar o local, equipamento ou problema.",
        signedUrls,
        openAiKey,
      );
      confidence = compatibility.confidence;
      reason = compatibility.reason;
      if (compatibility.decision === "approve" && confidence >= 0.92) {
        decision = "approve";
      } else {
        decision = "review";
      }
    } else {
      reason = "A análise automática identificou conteúdo que precisa de conferência humana.";
    }

    const now = new Date().toISOString();
    const aiStatus = decision === "approve" ? "approved" : "review_required";
    if (mode === "photo" && photoSubmissionId) {
      const { error: updateError } = await admin
        .from("service_request_photo_submissions")
        .update({
          status: decision === "approve" ? "approved" : "pending_review",
          ai_status: aiStatus,
          ai_decision: decision,
          ai_confidence: confidence,
          ai_reason: reason,
          ai_model: model,
          ai_checked_at: now,
          ai_moderation_categories: categories,
          reviewed_at: decision === "approve" ? now : null,
          reviewed_by: null,
        })
        .eq("id", photoSubmissionId)
        .eq("status", "pending_review");
      if (updateError) throw updateError;
    } else {
      const { error: updateError } = await admin
        .from("service_requests")
        .update({
          status: decision === "approve" ? "open" : "pending_review",
          ai_status: aiStatus,
          ai_decision: decision,
          ai_confidence: confidence,
          ai_reason: reason,
          ai_model: model,
          ai_checked_at: now,
          ai_moderation_categories: categories,
        })
        .eq("id", requestId)
        .eq("client_id", authData.user.id)
        .eq("status", "pending_review");
      if (updateError) throw updateError;
    }

    return jsonResponse({
      ok: true,
      mode,
      decision,
      confidence,
      status: aiStatus,
      message: decision === "approve" ? "Análise concluída e conteúdo aprovado." : "Conteúdo encaminhado para conferência humana.",
    });
  } catch (error) {
    const reason = "A análise automática não foi concluída. O conteúdo permanece aguardando revisão humana.";
    if (mode === "photo" && photoPath && requestId) {
      await admin.from("service_request_photo_submissions").update({
        ai_status: "error",
        ai_decision: "review",
        ai_reason: reason,
        ai_model: "omni-moderation-latest + gpt-4.1-mini",
        ai_checked_at: new Date().toISOString(),
      }).eq("request_id", requestId).eq("photo_path", photoPath).eq("status", "pending_review");
    } else if (requestId) {
      await admin.from("service_requests").update({
        ai_status: "error",
        ai_decision: "review",
        ai_reason: reason,
        ai_model: "omni-moderation-latest + gpt-4.1-mini",
        ai_checked_at: new Date().toISOString(),
      }).eq("id", requestId).eq("status", "pending_review");
    }
    console.error("AI moderation failed", error);
    return jsonResponse({ error: reason }, 502);
  }
});
