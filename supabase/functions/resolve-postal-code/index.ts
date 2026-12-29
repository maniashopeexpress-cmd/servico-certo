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
async function geocodeWithGoogle(cep: string, address: Record<string, unknown>, apiKey: string) {
  const street = String(address.street ?? address.logradouro ?? "").trim();
  const neighborhood = String(address.neighborhood ?? address.bairro ?? "").trim();
  const city = String(address.city ?? address.localidade ?? "São Paulo").trim();
  const state = String(address.state ?? address.uf ?? "SP").trim();
  const queries = [
    [street, neighborhood, city, state, cep, "Brasil"].filter(Boolean).join(", "),
    [cep, city, state, "Brasil"].join(", "),
    [cep.slice(0, 5) + "-" + cep.slice(5), neighborhood, city, state, "Brasil"].filter(Boolean).join(", "),
  ];
  let lastStatus = "NO_RESULT";
  for (const query of queries) {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("address", query);
    url.searchParams.set("components", `country:BR|postal_code:${cep}`);
    url.searchParams.set("region", "br");
    url.searchParams.set("key", apiKey);
    const response = await fetch(url);
    if (!response.ok) {
      lastStatus = `HTTP_${response.status}`;
      continue;
    }
    const payload = await response.json();
    lastStatus = String(payload.status || "UNKNOWN");
    if (payload.status !== "OK" || !Array.isArray(payload.results)) {
      console.warn("Google Geocoding did not resolve CEP", cep, lastStatus, payload.error_message || "");
      continue;
    }
    for (const result of payload.results) {
      const components = Array.isArray(result.address_components) ? result.address_components : [];
      const component = (type: string) => components.find((item: any) => item.types?.includes(type))?.long_name ?? "";
      const country = component("country");
      const admin1 = component("administrative_area_level_1");
      const locality = component("locality") || component("postal_town") || component("administrative_area_level_2");
      const returnedPostalCode = component("postal_code");
      const location = result.geometry?.location;
      if (country !== "Brasil" && country !== "Brazil") continue;
      if (admin1 !== "São Paulo" && admin1 !== "Sao Paulo") continue;
      if (!isSaoPauloCapital(locality, "SP")) continue;
      if (returnedPostalCode && returnedPostalCode.replace(/\D/g, "") !== cep) continue;
      if (!validCoordinates(location?.lat, location?.lng)) continue;
      const lat = Number(location.lat), lng = Number(location.lng);
      if (lat < -24.1 || lat > -23.3 || lng < -46.9 || lng > -46.3) continue;
      return { latitude: lat, longitude: lng };
    }
  }
  console.warn("Google Geocoding exhausted CEP query variants", cep, lastStatus);
  return null;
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
  for (const query of queries) {
    const url = new URL("https://api.geoapify.com/v1/geocode/search");
    url.searchParams.set("text", query);
    url.searchParams.set("format", "json");
    url.searchParams.set("lang", "pt");
    url.searchParams.set("type", "postcode");
    url.searchParams.set("filter", "countrycode:br");
    url.searchParams.set("limit", "5");
    url.searchParams.set("apiKey", apiKey);
    const response = await fetch(url);
    if (!response.ok) {
      console.warn("Geoapify Geocoding HTTP error", cep, response.status);
      continue;
    }
    const payload = await response.json();
    for (const result of Array.isArray(payload.results) ? payload.results : []) {
      const countryCode = String(result.country_code ?? "").toLowerCase();
      const stateName = normalize(result.state);
      const cityName = normalize(result.city);
      const returnedPostcode = String(result.postcode ?? "").replace(/\\D/g, "");
      const latitude = Number(result.lat), longitude = Number(result.lon);
      if (countryCode !== "br") continue;
      if (stateName !== "sao paulo" || cityName !== "sao paulo") continue;
      if (returnedPostcode && returnedPostcode !== cep) continue;
      if (!validCoordinates(latitude, longitude)) continue;
      if (latitude < -24.1 || latitude > -23.3 || longitude < -46.9 || longitude > -46.3) continue;
      return { latitude, longitude };
    }
  }
  console.warn("Geoapify Geocoding exhausted CEP query variants", cep);
  return null;
}
async function resolveAndCache(admin: any, cep: string, geoapifyKey?: string, googleKey?: string) {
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
  if (googleKey) {
    const pointFromGoogle = await geocodeWithGoogle(cep, address, googleKey);
    if (pointFromGoogle) {
      const { error } = await admin.rpc("cache_cep_geolocation", {
        p_cep: cep, p_latitude: pointFromGoogle.latitude, p_longitude: pointFromGoogle.longitude, p_source: "google_geocoding",
      });
      if (error) throw error;
      return { found: true, cached: false, source: "google_geocoding" };
    }
  }
  return { found: false, reason: geoapifyKey || googleKey ? "not_found" : "no_geocoder_key_configured" };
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
    const googleKey = Deno.env.get("GOOGLE_MAPS_API_KEY") || undefined;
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
      let processed = 0, failed = 0, brasilapi = 0, geoapify = 0, google = 0, cachedCount = 0;
      const failureReasons: Record<string, number> = {};
      for (const code of batch) {
        try {
          const result = await resolveAndCache(admin, code, geoapifyKey, googleKey);
          if (result.found) {
            processed++;
            if (result.source === "brasilapi") brasilapi++;
            else if (result.source === "geoapify") geoapify++;
            else if (result.source === "google_geocoding") google++;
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
        success: true, processed, failed, brasilapi, geoapify, google, cached: cachedCount,
        geoapify_key_configured: Boolean(geoapifyKey), google_key_configured: Boolean(googleKey), total_distinct_ceps: ceps.length,
        has_more: offset + batch.length < ceps.length, next_offset: offset + batch.length,
        failure_reasons: failureReasons,
      }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const cep = String(body?.cep ?? "").replace(/\D/g, "");
    if (!/^\d{8}$/.test(cep)) return new Response(JSON.stringify({ error: "Informe um CEP com 8 números." }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
    const result = await resolveAndCache(admin, cep, geoapifyKey, googleKey);
    if (!result.found) return new Response(JSON.stringify({
      success: false, cep, coordinates_available: false, reason: result.reason,
    }), { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    return new Response(JSON.stringify({
      success: true, cep, coordinates_available: true, cached: result.cached,
      source: result.source, geoapify_key_configured: Boolean(geoapifyKey), google_key_configured: Boolean(googleKey),
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("resolve-postal-code error", error);
    return new Response(JSON.stringify({ error: "Não foi possível registrar a localização deste CEP." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});