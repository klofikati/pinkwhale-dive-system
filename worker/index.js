const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const encoder = new TextEncoder();
let jwksCache = { expires: 0, keys: null };

function reply(data, status=200, headers={}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}
function fail(status, code, message) { return reply({ error: code, message }, status); }
function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(x=>x.trim()).filter(Boolean);
  return allowed.includes(origin) ? origin : null;
}
function corsHeaders(origin) {
  return origin ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'authorization,content-type', 'vary': 'Origin' } : {};
}
function b64url(text) {
  const s = text.replace(/-/g,'+').replace(/_/g,'/');
  return atob(s + '='.repeat((4-s.length%4)%4));
}
function decodePart(part) { return JSON.parse(b64url(part)); }
async function getJwks(env) {
  if (jwksCache.keys && jwksCache.expires > Date.now()) return jwksCache.keys;
  if (!env.JWKS_URL) throw new Error('OIDC JWKS_URL is not configured');
  const response = await fetch(env.JWKS_URL, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error('Could not load identity provider signing keys');
  const data = await response.json();
  if (!Array.isArray(data.keys)) throw new Error('Identity provider returned invalid signing keys');
  jwksCache = { keys: data.keys, expires: Date.now()+5*60*1000 };
  return data.keys;
}
async function verifyToken(request, env) {
  const raw = request.headers.get('Authorization') || '';
  if (!raw.startsWith('Bearer ')) return null;
  const token = raw.slice(7).trim(), parts = token.split('.');
  if (parts.length !== 3 || token.length > 12000) return null;
  try {
    const header = decodePart(parts[0]), claims = decodePart(parts[1]);
    if (header.alg !== 'RS256' || !header.kid || !env.JWT_ISSUER || !env.JWT_AUDIENCE) return null;
    const keys = await getJwks(env), jwk = keys.find(k=>k.kid===header.kid && k.kty==='RSA' && (!k.use || k.use==='sig'));
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name:'RSASSA-PKCS1-v1_5', hash:'SHA-256' }, false, ['verify']);
    const signature = Uint8Array.from(b64url(parts[2]), c=>c.charCodeAt(0));
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, encoder.encode(parts[0]+'.'+parts[1]));
    const now = Math.floor(Date.now()/1000);
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!valid || claims.iss !== env.JWT_ISSUER || !audience.includes(env.JWT_AUDIENCE) || !claims.sub || !claims.exp || claims.exp <= now || (claims.nbf && claims.nbf > now)) return null;
    return { issuer: claims.iss, subject: String(claims.sub), email: typeof claims.email==='string' ? claims.email.slice(0,254) : null };
  } catch (e) { return null; }
}
async function requireAccount(request, env) {
  const identity = await verifyToken(request, env);
  if (!identity) return null;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO accounts (id,auth_issuer,auth_subject,email,created_at,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(auth_issuer,auth_subject) DO NOTHING')
    .bind(id, identity.issuer, identity.subject, identity.email, now, now).run();
  return await env.DB.prepare('SELECT id,email FROM accounts WHERE auth_issuer=? AND auth_subject=?').bind(identity.issuer,identity.subject).first();
}
async function readJson(request, max=4096) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > max) throw new Error('Request body is too large');
  const text = await request.text();
  if (text.length > max) throw new Error('Request body is too large');
  try { return JSON.parse(text || '{}'); } catch (e) { throw new Error('Invalid JSON body'); }
}
function cleanWords(value, fallback, max=18) {
  const s = String(value || fallback).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,max).replace(/-$/,'');
  return s || fallback;
}
function codeSuffix() {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return Array.from(bytes,b=>b.toString(36).padStart(2,'0')).join('').slice(0,5).toUpperCase();
}
async function reserveDiverId(request, env, account) {
  const body = await readJson(request);
  const displayName = String(body.displayName || '').trim().slice(0,60);
  const favouriteAnimal = String(body.favouriteAnimal || '').trim().slice(0,40);
  if (!displayName || !favouriteAnimal) return fail(400,'PROFILE_FIELDS_REQUIRED','Choose a display name and favourite marine animal.');
  const existing = await env.DB.prepare('SELECT p.display_name,p.favourite_animal,i.public_code FROM diver_profiles p JOIN diver_public_ids i ON i.account_id=p.account_id WHERE p.account_id=? AND i.retired_at IS NULL').bind(account.id).first();
  if (existing) return reply({ status:'issued', publicId:existing.public_code, displayName:existing.display_name, favouriteAnimal:existing.favourite_animal });
  const now = new Date().toISOString();
  await env.DB.prepare('INSERT INTO diver_profiles(account_id,display_name,favourite_animal,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(account_id) DO NOTHING')
    .bind(account.id,displayName,favouriteAnimal,now,now).run();
  const profile = await env.DB.prepare('SELECT display_name,favourite_animal FROM diver_profiles WHERE account_id=?').bind(account.id).first();
  const name = cleanWords(profile.display_name,'DIVER',14), animal = cleanWords(profile.favourite_animal,'OCEAN',12);
  for (let attempt=0;attempt<12;attempt++) {
    const publicCode = [name,animal,'REEF',codeSuffix()].join('-');
    const result = await env.DB.prepare('INSERT INTO diver_public_ids(id,account_id,public_code,issued_at) VALUES(?,?,?,?) ON CONFLICT DO NOTHING')
      .bind(crypto.randomUUID(),account.id,publicCode,now).run();
    const issued = await env.DB.prepare('SELECT public_code FROM diver_public_ids WHERE account_id=? AND retired_at IS NULL').bind(account.id).first();
    if (issued) return reply({ status:'issued', publicId:issued.public_code, displayName:profile.display_name, favouriteAnimal:profile.favourite_animal });
    if (result.meta && result.meta.changes === 0) continue;
  }
  return fail(503,'ID_RESERVATION_RETRY','Could not reserve a unique diver ID right now. Please try again.');
}
async function me(env, account) {
  const profile = await env.DB.prepare('SELECT p.display_name,p.favourite_animal,i.public_code FROM diver_profiles p LEFT JOIN diver_public_ids i ON i.account_id=p.account_id AND i.retired_at IS NULL WHERE p.account_id=?').bind(account.id).first();
  return reply({ account: { authenticated:true, email:account.email }, diver: profile || null });
}
export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request,env), cors = corsHeaders(origin);
    if (request.headers.has('Origin') && !origin) return fail(403,'ORIGIN_NOT_ALLOWED','This app origin is not allowed.');
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers:{...cors,'access-control-max-age':'86400'}});
    const url = new URL(request.url), path = url.pathname;
    try {
      if (path==='/api/v1/health' && request.method==='GET') return reply({ ok:true, service:'pinkwhale-dive-api', version:1 },200,cors);
      if (path==='/api/v1/me' && request.method==='GET') {
        if (!env.DB) return fail(503,'DATABASE_NOT_CONFIGURED','The shared database is not configured.');
        const account=await requireAccount(request,env); if(!account)return fail(401,'AUTH_REQUIRED','Sign in to continue.');
        const r=await me(env,account); return new Response(r.body,{status:r.status,headers:{...Object.fromEntries(r.headers),...cors}});
      }
      if (path==='/api/v1/diver-id' && request.method==='POST') {
        if (!env.DB) return fail(503,'DATABASE_NOT_CONFIGURED','The shared database is not configured.');
        const account=await requireAccount(request,env); if(!account)return fail(401,'AUTH_REQUIRED','Sign in to reserve your diver ID.');
        const r=await reserveDiverId(request,env,account); return new Response(r.body,{status:r.status,headers:{...Object.fromEntries(r.headers),...cors}});
      }
      if (path.startsWith('/api/')) return fail(404,'NOT_FOUND','API endpoint not found.');
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return fail(404,'NOT_FOUND','Not found.');
    } catch (error) {
      if (String(error.message).includes('body is too large')) return fail(413,'BODY_TOO_LARGE',error.message);\n      if (String(error.message).includes('Invalid JSON body')) return fail(400,'INVALID_JSON','Send a valid JSON request body.');
      return fail(500,'INTERNAL_ERROR','The request could not be completed.');
    }
  }
};
