import { createClient } from "npm:@supabase/supabase-js@2.49.1";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const normalize = (value: unknown) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const isSaoPauloCapital = (city: unknown, state: unknown) => normalize(city) === "sao paulo" && String(state ?? "").toUpperCase().trim() === "SP";
const validCoordinates = (lat: unknown, lng: unknown) => {
  const latitude = Number(lat), longitude = Number(lng);
  return Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 &&
    longitude >= -180 && longitude <= 180 && !(latitude === -23.5475 && longitude === -46.63611);
};
async function fetchBrasilApi(cep: string) {
  const response = await fetch(`https://brasilapi.com.br/api/cep/v2/${cep}`, { headers: { Accept: "application/json" } });
  if (!response.ok) return null;
  return await response.json();
}
async function fetchViaCep(cep: string) {
  const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!response.ok) return null;
  const result = await response.json();
  return result?.erro ? null : result;
}
async function geocodeWithGeoapify(cep: string, address: Record<string, unknown>, apiKey: string) {
  const street = String(address.street ?? address.logradouro ?? "").trim();
  const neighborhood = String(address.neighborhood ?? address.bairro ?? "").trim();
  const city = String(address.city ?? address.localidade ?? "São Paulo").trim();
  const state = String(address.state ?? address.uf ?? "SP").trim();
  const queries = [
    [street, neighborhood, city, state, cep, "Brasil"].filter(Boolean).join(", "),
    [cep.slice(0, 5) + "-" + cep.slice(5), city, state, "Brasil"].join(", "),
    [cep, "São Paulo", "SP", "Brasil"].join(", "),
  ];
  // Execute the fallback variants concurrently: avoid three serial network round-trips per CEP.
  const responses = await Promise.all(queries.map(async (query, index) => {
    const url = new URL("https://api.geoapify.com/v1/geocode/search");
    url.searchParams.set("text", query);
    url.searchParams.set("format", "json");
    url.searchParams.set("lang", "pt");
    url.searchParams.set("type", "postcode");
    url.searchParams.set("filter", "countrycode:br");
    url.searchParams.set("limit", "5");
    url.searchParams.set("apiKey", apiKey);
    try {
      const response = await fetch(url);
      if (!response.ok) {
        console.warn("Geoapify HTTP error", cep, "variant", index + 1, "status", response.status);
        return [];
      }
      const payload = await response.json();
      const results = Array.isArray(payload.results) ? payload.results : [];
      console.info("Geoapify response", cep, "variant", index + 1, "results", results.length);
      return results;
    } catch (error) {
      console.warn("Geoapify request failed", cep, "variant", index + 1, error);
      return [];
    }
  }));
  let candidates = 0;
  let rejectedCountry = 0, rejectedCity = 0, rejectedPostcode = 0, rejectedCoordinates = 0;
  for (const results of responses) {
    for (const result of results) {
      candidates++;
      const countryCode = String(result.country_code ?? "").toLowerCase();
      const stateName = normalize(result.state);
      const cityName = normalize(result.city);
      const returnedPostcode = String(result.postcode ?? "").replace(/\D/g, "");
      const latitude = Number(result.lat), longitude = Number(result.lon);
      if (countryCode !== "br") { rejectedCountry++; continue; }
      if (stateName !== "sao paulo" || cityName !== "sao paulo") { rejectedCity++; continue; }
      if (returnedPostcode && returnedPostcode !== cep) { rejectedPostcode++; continue; }
      if (!validCoordinates(latitude, longitude) || latitude < -24.1 || latitude > -23.3 || longitude < -46.9 || longitude > -46.3) {
        rejectedCoordinates++; continue;
      }
      return { latitude, longitude };
    }
  }
  console.warn("Geoapify no valid match", cep, {
    candidates, rejectedCountry, rejectedCity, rejectedPostcode, rejectedCoordinates,
    keyConfigured: Boolean(apiKey),
  });
  return null;
}
async function resolveAndCache(admin: any, cep: string, geoapifyKey?: string) {
  const { data: cached, error: cacheError } = await admin.rpc("get_cached_cep_geolocation", { p_cep: cep });
  if (cacheError) throw cacheError;
  const point = Array.isArray(cached) ? cached[0] : null;
  if (point && validCoordinates(point.latitude, point.longitude)) return { found: true, cached: true, source: "cache" };
  let address: Record<string, unknown> = {};
  try {
    const brasil = await fetchBrasilApi(cep);
    if (brasil) {
      address = brasil;
      const latitude = brasil.location?.coordinates?.latitude, longitude = brasil.location?.coordinates?.longitude;
      if (isSaoPauloCapital(brasil.city, brasil.state) && validCoordinates(latitude, longitude)) {
        const { error } = await admin.rpc("cache_cep_geolocation", {
          p_cep: cep, p_latitude: Number(latitude), p_longitude: Number(longitude), p_source: "brasilapi",
        });
        if (error) throw error;
        return { found: true, cached: false, source: "brasilapi" };
      }
      if (!isSaoPauloCapital(brasil.city, brasil.state)) return { found: false, reason: "outside_service_area" };
    }
  } catch (error) { console.error("BrasilAPI lookup failed", cep, error); }
  if (!address.street && !address.neighborhood) {
    try { const via = await fetchViaCep(cep); if (via) address = { ...address, ...via }; }
    catch (error) { console.error("ViaCEP lookup failed", cep, error); }
  }
  if (geoapifyKey) {
    const pointFromGeoapify = await geocodeWithGeoapify(cep, address, geoapifyKey);
    if (pointFromGeoapify) {
      const { error } = await admin.rpc("cache_cep_geolocation", {
        p_cep: cep, p_latitude: pointFromGeoapify.latitude, p_longitude: pointFromGeoapify.longitude, p_source: "geoapify",
      });
      if (error) throw error;
      return { found: true, cached: false, source: "geoapify" };
    }
  }
  return { found: false, reason: geoapifyKey ? "not_found" : "no_geocoder_key_configured" };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Método não permitido." }), {
    status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
  try {
    const body = await req.json();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const geoapifyKey = Deno.env.get("GEOAPIFY_API_KEY") || undefined;
    if (!supabaseUrl || !serviceKey) throw new Error("Configuração interna indisponível.");
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (body?.mode === "backfill") {
      const collectPostalCodes = async (table: string) => {
        const values: string[] = [];
        for (let start = 0; ; start += 1000) {
          const { data, error } = await admin.from(table).select("postal_code").not("postal_code", "is", null).range(start, start + 999);
          if (error) throw error;
          values.push(...(data || []).map((row: { postal_code: string }) => String(row.postal_code || "").replace(/\D/g, "")));
          if (!data || data.length < 1000) break;
        }
        return values;
      };
      const [requestCeps, professionalCeps] = await Promise.all([
        collectPostalCodes("service_requests"), collectPostalCodes("professional_private_profiles"),
      ]);
      const ceps = [...new Set([...requestCeps, ...professionalCeps].filter((value) => /^\d{8}$/.test(value)))].sort();
      const offset = Math.max(0, Number(body?.offset) || 0);
      const batch = ceps.slice(offset, offset + 25);
      let processed = 0, failed = 0, brasilapi = 0, geoapify = 0, cachedCount = 0;
      const failureReasons: Record<string, number> = {};
      for (const code of batch) {
        try {
          const result = await resolveAndCache(admin, code, geoapifyKey);
          if (result.found) {
            processed++;
            if (result.source === "brasilapi") brasilapi++;
            else if (result.source === "geoapify") geoapify++;
            else cachedCount++;
          } else {
            failed++;
            const reason = result.reason || "unknown";
            failureReasons[reason] = (failureReasons[reason] || 0) + 1;
          }
        } catch (error) {
          failed++;
          failureReasons.database_or_provider_error = (failureReasons.database_or_provider_error || 0) + 1;
          console.error("CEP processing failed", code, error);
        }
      }
      return new Response(JSON.stringify({
        success: true, processed, failed, brasilapi, geoapify, cached: cachedCount,
        geoapify_key_configured: Boolean(geoapifyKey), total_distinct_ceps: ceps.length,
        has_more: offset + batch.length < ceps.length, next_offset: offset + batch.length,
        failure_reasons: failureReasons,
      }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const cep = String(body?.cep ?? "").replace(/\D/g, "");
    if (!/^\d{8}$/.test(cep)) return new Response(JSON.stringify({ error: "Informe um CEP com 8 números." }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
    const result = await resolveAndCache(admin, cep, geoapifyKey);
    if (!result.found) return new Response(JSON.stringify({
      success: false, cep, coordinates_available: false, reason: result.reason,
    }), { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    return new Response(JSON.stringify({
      success: true, cep, coordinates_available: true, cached: result.cached,
      source: result.source, geoapify_key_configured: Boolean(geoapifyKey),
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("resolve-postal-code error", error);
    return new Response(JSON.stringify({ error: "Não foi possível registrar a localização deste CEP." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});