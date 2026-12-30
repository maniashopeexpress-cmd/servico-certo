import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getSecretKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try { const keys = JSON.parse(raw); if (keys.default) return keys.default; } catch {}
  }
  return "";
}

function getPublishableKey() {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try { const keys = JSON.parse(raw); if (keys.default) return keys.default; } catch {}
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const secret = getSecretKey();
  const publishable = getPublishableKey();
  if (!url || !secret || !publishable) return json({ error: "Configuração administrativa indisponível." }, 500);

  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sessão não informada." }, 401);

  const callerClient = createClient(url, publishable, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await callerClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessão inválida." }, 401);

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  // This existing RPC enforces the authenticated administrator allowlist.
  const { error: permissionError } = await callerClient.rpc("admin_list_service_requests");
  if (permissionError) return json({ error: "Acesso restrito à equipe administrativa." }, 403);

  try {
    const body = await req.json();
    const action = String(body.action || "list");

    if (action === "list") {
      const allUsers: any[] = [];
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        const batch = data.users || [];
        allUsers.push(...batch);
        if (batch.length < 1000) break;
      }
      const ids = allUsers.map((u: any) => u.id);
      const { data: profiles, error: profilesError } = ids.length
        ? await admin.from("profiles").select("id,full_name,phone,account_type,is_active,created_at").in("id", ids)
        : { data: [], error: null };
      if (profilesError) throw profilesError;
      const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
      const [professionalRowsResult, clientRowsResult] = await Promise.all([
        admin.from("professional_private_profiles").select("user_id,cpf,birth_date,street,street_number,address_complement,postal_code,city,state,verification_status").in("user_id", ids),
        admin.schema("private").from("client_private_details").select("user_id,postal_code,city,state,street,address_number,address_complement,neighborhood").in("user_id", ids),
      ]);
      if (professionalRowsResult.error) throw professionalRowsResult.error;
      if (clientRowsResult.error) throw clientRowsResult.error;
      const professionalMap = new Map((professionalRowsResult.data || []).map((row: any) => [row.user_id, row]));
      const clientMap = new Map((clientRowsResult.data || []).map((row: any) => [row.user_id, row]));
      const { data: bannedRows, error: bannedRowsError } = await admin.from("admin_banned_users").select("user_id");
      if (bannedRowsError) throw bannedRowsError;
      const bannedIds = new Set((bannedRows || []).map((row: any) => row.user_id));
      const users = await Promise.all(allUsers.map(async (u: any) => {
        const profile: any = profileMap.get(u.id) || {};
        const [{ data: isAdmin, error: adminError }, { data: impact, error: impactError }] = await Promise.all([
          admin.rpc("admin_user_is_admin", { p_user_id: u.id }),
          admin.rpc("admin_user_impact_counts", { p_user_id: u.id }),
        ]);
        if (adminError) throw adminError;
        if (impactError) throw impactError;
        return {
          id: u.id,
          email: u.email || "",
          full_name: profile.full_name || u.user_metadata?.full_name || u.user_metadata?.name || "",
          phone: profile.phone || u.phone || "",
          cpf: professionalMap.get(u.id)?.cpf || u.user_metadata?.cpf || "",
          birth_date: professionalMap.get(u.id)?.birth_date || "",
          professional_address: professionalMap.get(u.id) || {},
          client_address: clientMap.get(u.id) || {},
          account_type: profile.account_type || "client",
          is_active: profile.is_active !== false,
          created_at: u.created_at,
          is_admin: Boolean(isAdmin),
          is_banned: bannedIds.has(u.id),
          impact: impact || {},
        };
      }));
      users.sort((a: any, b: any) => String(a.email).localeCompare(String(b.email)));
      return json({ users });
    }

    if (action === "bulk_ban" || action === "bulk_delete") {
      const ids = [...new Set((Array.isArray(body.user_ids) ? body.user_ids : []).map((id: any) => String(id)))];
      if (!ids.length || ids.length > 100 || ids.some((id: string) => !/^[0-9a-f-]{36}$/i.test(id))) {
        return json({ error: "Selecione entre 1 e 100 usuários válidos." }, 400);
      }
      const verb = action === "bulk_ban" ? "BANIR" : "EXCLUIR";
      if (String(body.confirm_phrase || "") !== `${verb} ${ids.length}`) {
        return json({ error: `Confirme digitando exatamente: ${verb} ${ids.length}` }, 400);
      }
      const authUsers: any[] = [];
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        authUsers.push(...(data.users || []));
        if ((data.users || []).length < 1000) break;
      }
      const results: any[] = [];
      for (const id of ids) {
        try {
          if (id === auth.user.id) { results.push({ user_id:id,status:"skipped",reason:"Sua própria conta é protegida." }); continue; }
          const { data: isAdmin, error: adminError } = await admin.rpc("admin_user_is_admin", { p_user_id:id });
          if (adminError) throw adminError;
          if (isAdmin) { results.push({ user_id:id,status:"skipped",reason:"Conta administrativa protegida." }); continue; }
          const target = authUsers.find((u:any)=>u.id===id);
          if (!target) { results.push({ user_id:id,status:"skipped",reason:"Usuário não encontrado." }); continue; }
          if (action === "bulk_ban") {
            const { error: banError } = await callerClient.rpc("admin_ban_user", { p_user_id:id, p_reason:String(body.reason||"").slice(0,1000) });
            if (banError) throw banError;
            const { error: authBanError } = await admin.auth.admin.updateUserById(id,{ban_duration:"876000h"});
            if (authBanError) throw authBanError;
            results.push({user_id:id,status:"success"});
          } else {
            const { data: impact, error: impactError } = await admin.rpc("admin_user_impact_counts",{p_user_id:id});
            if (impactError) throw impactError;
            const protectedKeys=["service_requests","photo_submissions","request_activity","private_request_details","professional_unlocks","professional_followups","contracts","conversations","proposals","reviews","service_completions"];
            const blockers=protectedKeys.filter((key)=>Number(impact?.[key]||0)>0);
            if (blockers.length) { results.push({user_id:id,status:"skipped",reason:"Possui histórico operacional; exclusão bloqueada."}); continue; }
            const cleanup = await Promise.all([
              admin.from("professional_service_options").delete().eq("professional_id",id),
              admin.from("professional_services").delete().eq("professional_id",id),
              admin.from("professional_private_profiles").delete().eq("user_id",id),
              admin.from("professional_public_stats").delete().eq("professional_id",id),
              admin.from("profiles").delete().eq("id",id),
              admin.schema("private").from("client_private_details").delete().eq("user_id",id),
            ]);
            const cleanupError=cleanup.find((r:any)=>r.error)?.error;
            if(cleanupError) throw cleanupError;
            const {error:deleteError}=await admin.auth.admin.deleteUser(id);
            if(deleteError) throw deleteError;
            results.push({user_id:id,status:"success"});
          }
        } catch (err) {
          results.push({user_id:id,status:"error",reason:err instanceof Error?err.message:"Falha inesperada."});
        }
      }
      return json({ok:true,action,results,success_count:results.filter(r=>r.status==="success").length,skipped_count:results.filter(r=>r.status==="skipped").length,error_count:results.filter(r=>r.status==="error").length});
    }

    const userId = String(body.user_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(userId)) return json({ error: "Usuário inválido." }, 400);
    if (userId === auth.user.id) return json({ error: "Sua própria conta não pode ser editada ou excluída por esta tela." }, 403);
    const { data: targetIsAdmin, error: targetAdminError } = await admin.rpc("admin_user_is_admin", { p_user_id: userId });
    if (targetAdminError) throw targetAdminError;
    if (targetIsAdmin) return json({ error: "Contas administrativas são protegidas contra alteração e exclusão por esta tela." }, 403);

    if (action === "update") {
      const fullName = String(body.full_name || "").trim().slice(0, 160);
      const phone = String(body.phone || "").trim().slice(0, 40);
      const email = String(body.email || "").trim().toLowerCase();
      if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json({ error: "Informe nome e e-mail válidos." }, 400);
      }
      const { error: authUpdateError } = await admin.auth.admin.updateUserById(userId, {
        email,
        email_confirm: email === String(body.current_email || "").trim().toLowerCase(),
        user_metadata: { ...(body.user_metadata || {}), full_name: fullName, phone },
      });
      if (authUpdateError) throw authUpdateError;
      const { error: profileUpdateError } = await admin.from("profiles").update({
        full_name: fullName,
        phone,
        updated_at: new Date().toISOString(),
      }).eq("id", userId);
      if (profileUpdateError) throw profileUpdateError;
      const cpf = String(body.cpf || "").replace(/\\D/g, "");
      if (cpf && cpf.length !== 11) return json({ error: "CPF deve conter 11 dígitos ou ficar vazio para remoção." }, 400);
      const { data: privateProfile, error: privateProfileReadError } = await admin.from("professional_private_profiles").select("user_id").eq("user_id", userId).maybeSingle();
      if (privateProfileReadError) throw privateProfileReadError;
      if (privateProfile) {
        const privateUpdate: any = { cpf: cpf || null, updated_at: new Date().toISOString() };
        if (body.birth_date) privateUpdate.birth_date = body.birth_date;
        for (const [key, value] of Object.entries(body.professional_address || {})) {
          if (["street","street_number","address_complement","postal_code","city","state"].includes(key)) privateUpdate[key] = value;
        }
        const { error } = await admin.from("professional_private_profiles").update(privateUpdate).eq("user_id", userId);
        if (error) throw error;
      } else if (cpf) {
        return json({ error: "Este cadastro ainda não possui ficha profissional para armazenar CPF." }, 400);
      }
      const clientAddress = body.client_address || {};
      const { data: clientDetails, error: clientReadError } = await admin.schema("private").from("client_private_details").select("user_id").eq("user_id", userId).maybeSingle();
      if (clientReadError) throw clientReadError;
      if (clientDetails) {
        const allowed = ["postal_code","city","state","street","address_number","address_complement","neighborhood"];
        const patch: any = { updated_at: new Date().toISOString() };
        for (const key of allowed) if (clientAddress[key] !== undefined) patch[key] = clientAddress[key];
        const { error } = await admin.schema("private").from("client_private_details").update(patch).eq("user_id", userId);
        if (error) throw error;
      }
      return json({ ok: true, message: "Cadastro atualizado." });
    }

    if (action === "ban") {
      const { data: targetUsers, error: targetUsersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (targetUsersError) throw targetUsersError;
      let target: any = (targetUsers.users || []).find((u: any) => u.id === userId);
      if (!target) {
        for (let page = 2; page <= 20 && !target; page++) {
          const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
          if (error) throw error;
          target = (data.users || []).find((u: any) => u.id === userId);
          if ((data.users || []).length < 1000) break;
        }
      }
      if (!target) return json({ error: "Usuário não encontrado." }, 404);
      if (String(body.confirm_email || "").trim().toLowerCase() !== String(target.email || "").toLowerCase()) {
        return json({ error: "Confirme digitando exatamente o e-mail do usuário." }, 400);
      }
      const { data: banResult, error: banError } = await callerClient.rpc("admin_ban_user", {
        p_user_id: userId,
        p_reason: String(body.reason || "").slice(0, 1000),
      });
      if (banError) throw banError;
      const { error: authBanError } = await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
      if (authBanError) throw authBanError;
      return json({ ok: true, message: "Usuário banido. O acesso foi bloqueado e o histórico foi preservado.", address_review_fingerprint_saved: Boolean(banResult?.address_review_fingerprint_saved) });
    }

    if (action === "delete") {
      const { data: usersData, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (usersError) throw usersError;
      let target: any = usersData.users.find((u: any) => u.id === userId);
      if (!target) {
        for (let page = 2; page <= 20 && !target; page++) {
          const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
          if (error) throw error;
          target = (data.users || []).find((u: any) => u.id === userId);
          if ((data.users || []).length < 1000) break;
        }
      }
      if (!target) return json({ error: "Usuário não encontrado." }, 404);
      if (String(body.confirm_email || "").trim().toLowerCase() !== String(target.email || "").toLowerCase()) {
        return json({ error: "Confirme digitando exatamente o e-mail do usuário." }, 400);
      }
      const { data: impact, error: impactError } = await admin.rpc("admin_user_impact_counts", { p_user_id: userId });
      if (impactError) throw impactError;
      const protectedKeys = [
        "service_requests","photo_submissions","request_activity","private_request_details",
        "professional_unlocks","professional_followups","contracts","conversations",
        "proposals","reviews","service_completions"
      ];
      const blockers = protectedKeys.filter((key) => Number(impact?.[key] || 0) > 0);
      if (blockers.length) return json({ error: "Este usuário possui histórico operacional. Desative o acesso ou preserve o cadastro; a exclusão definitiva está bloqueada para evitar perda de histórico.", impact }, 409);

      // Remove only setup/private profile data after confirming there is no operational history.
      const cleanup = [
        admin.from("professional_service_options").delete().eq("professional_id", userId),
        admin.from("professional_services").delete().eq("professional_id", userId),
        admin.from("professional_private_profiles").delete().eq("user_id", userId),
        admin.from("professional_public_stats").delete().eq("professional_id", userId),
        admin.from("profiles").delete().eq("id", userId),
        admin.schema("private").from("client_private_details").delete().eq("user_id", userId),
      ];
      const cleanupResults = await Promise.all(cleanup);
      const cleanupError = cleanupResults.find((result: any) => result.error)?.error;
      if (cleanupError) throw cleanupError;
      const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
      if (deleteError) throw deleteError;
      return json({ ok: true, message: "Conta excluída. Nenhum pedido ou histórico operacional estava vinculado a ela." });
    }

    return json({ error: "Ação não reconhecida." }, 400);
  } catch (error) {
    console.error("admin-manage-users failed", error);
    return json({ error: error instanceof Error ? error.message : "Não foi possível concluir a operação." }, 500);
  }
});
