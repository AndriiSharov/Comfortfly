import https from 'https';
import { execFile } from 'child_process';
import {
  getPois,
  getFlights,
  getLiveRadarPlanes,
  getPassportControlAvailability,
  lookupLuggage
} from './fraService.js';
import { getFlightsForUser } from './db.js';

function postJsonViaNodeHttps(urlStr, headers, bodyStr, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: 'POST',
        headers: {
          ...headers,
          'Content-Length': Buffer.byteLength(bodyStr)
        }
      },
      res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8') }));
      }
    );
    req.setTimeout(timeoutMs, () => req.destroy(new Error('HTTPS request timeout')));
    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

function postJsonViaCurl(urlStr, apiKey, bodyStr, timeoutSec = 30) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'curl',
      [
        '-sS',
        '--max-time',
        String(timeoutSec),
        '-w',
        '\n__HTTP_CODE__:%{http_code}',
        '-H',
        'Content-Type: application/json',
        '-H',
        'Accept: application/json',
        '-H',
        `Authorization: Bearer ${apiKey}`,
        '--data-binary',
        '@-',
        urlStr
      ],
      { maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        if (err && !stdout) return reject(err);
        const idx = stdout.lastIndexOf('\n__HTTP_CODE__:');
        if (idx === -1) return resolve({ status: 200, body: stdout });
        const body = stdout.slice(0, idx);
        const status = parseInt(stdout.slice(idx + 15).trim(), 10) || 0;
        resolve({ status, body });
      }
    );
    child.stdin.write(bodyStr);
    child.stdin.end();
  });
}

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function buildAirportContext(userMessage, user) {
  const msg = String(userMessage || '').trim();
  const qLower = msg.toLowerCase();
  const pois = getPois();
  const actions = [];
  const contextBlocks = [];

  // 1. Check user's saved cabinet flights if signed in
  if (user) {
    const saved = getFlightsForUser(user.id);
    if (saved.length > 0) {
      contextBlocks.push(
        `User FRA-ID Cabinet (${user.name}, Passport: ${user.passportGroup}) Saved Flights:\n` +
          saved
            .slice(0, 4)
            .map(
              f =>
                `- ${f.flightNumber} (${f.airline}) ${f.origin} -> ${f.destination} | Terminal ${f.terminal}, Gate ${f.gate} | Status: ${f.status} | Ticket: ${f.ticketCode} | Bag: ${f.baggageLocationText}`
            )
            .join('\n')
      );
    }
  }

  // 2. Match flight numbers or ticket codes mentioned
  const flightTokens = msg.match(/\b([A-Z]{2}\s?\d{2,4}|FRA-[A-Z0-9-]+|EK-[A-Z0-9-]+|AI-[A-Z0-9-]+|\d{10})\b/gi) || [];
  const matchedFlights = [];
  if (flightTokens.length > 0) {
    for (const tok of flightTokens.slice(0, 3)) {
      const lug = lookupLuggage(tok);
      if (lug?.found) {
        contextBlocks.push(
          `Luggage/Flight Lookup for "${tok}": ${lug.flightNumber} (${lug.airline}), ${lug.origin} -> ${lug.destination}, Terminal ${lug.terminal} Pier ${lug.concourse}, Gate ${lug.gate}, Belt ${lug.baggageBelt}, Status: ${lug.flightStatus}, Bag Location Right Now: ${lug.currentLocationText}`
        );
        actions.push({ type: 'luggage', label: `Track Bag (${tok})`, query: tok });
        if (lug.mapPoi) {
          actions.push({ type: 'map', label: `Show ${lug.mapPoi.name} on Map`, poi: lug.mapPoi });
        }
      }
    }
  }

  // 3. Live flight punctuality (late/on-time/delayed) & radar planes context
  const flightSummary = await getFlights({});
  const allFlights = flightSummary.flights || [];
  if (flightTokens.length > 0) {
    for (const tok of flightTokens.slice(0, 3)) {
      const cleanTok = tok.replace(/\s+/g, '').toLowerCase();
      const matched = allFlights.find(f => f.flightNumber.replace(/\s+/g, '').toLowerCase() === cleanTok);
      if (matched) {
        contextBlocks.push(
          `Live Flight Telemetry for ${matched.flightNumber}: ${matched.airline} | ${
            matched.direction === 'dep' ? `FRA -> ${matched.city}` : `${matched.city} -> FRA`
          } | Scheduled: ${matched.scheduledTime} | Estimated/Actual: ${matched.actualTime || matched.estimatedTime} | Punctuality: ${
            matched.punctualityLabel
          } | State: ${matched.statusLabel} | Terminal ${matched.terminal}, Gate ${matched.gate}${
            matched.registration ? ` | Reg ${matched.registration} (${matched.aircraft})` : ''
          }`
        );
      }
    }
  }

  if (/flight|delay|late|on time|ontime|depart|arriv|plane|radar|sky|landing|airspace|cancel/.test(qLower)) {
    const st = flightSummary.stats || {};
    const delayedSamples = allFlights
      .filter(f => f.punctuality === 'DELAYED' || f.punctuality === 'CANCELLED')
      .slice(0, 5);
    const activeSamples = allFlights
      .filter(f => ['inapproach', 'onblock', 'bagclaimstarted', 'landed'].includes(String(f.status || '').toLowerCase()))
      .slice(0, 4);
    const radar = await getLiveRadarPlanes({ refresh: false }).catch(() => ({ planes: [] }));

    contextBlocks.push(
      `Live FRA Flights Overview: ${st.total || allFlights.length} flights (${st.departures} dep / ${st.arrivals} arr) | On Time/Early: ${st.onTime} | Late/Delayed: ${st.delayed} | Active Approach/Gate/BagClaim: ${st.activeNow} | Cancelled: ${st.cancelled}` +
        (delayedSamples.length
          ? `\nDelayed/Cancelled Examples:\n` +
            delayedSamples
              .map(f => `- ${f.flightNumber} (${f.city}): ${f.punctualityLabel} (${f.statusLabel}, Sched ${f.scheduledTime} -> Est ${f.actualTime || f.estimatedTime}, T${f.terminal} Gate ${f.gate})`)
              .join('\n')
          : '') +
        (activeSamples.length
          ? `\nActive Arrivals/Landings:\n` +
            activeSamples.map(f => `- ${f.flightNumber} from ${f.city}: ${f.statusLabel} · ${f.punctualityLabel} · T${f.terminal} Gate ${f.gate}`).join('\n')
          : '') +
        (radar.planes?.length
          ? `\nLive ADS-B Sky Radar (${radar.planes.length} planes within 65 NM of FRA):\n` +
            radar.planes
              .slice(0, 5)
              .map(
                p =>
                  `- ${p.fraFlight?.flightNumber || p.callsign} (${p.aircraftType}${p.registration ? `, ${p.registration}` : ''}): ${p.phase} · ${
                    p.isGround ? 'ON GROUND' : `${p.altitudeFt} ft`
                  } · ${p.speedKts} kts · ${p.distKm} km from FRA`
              )
              .join('\n')
          : '')
    );
    actions.push({ type: 'flights', label: 'Open Live Flights & Sky Radar' });
  }
  // Search matching POIs (gates, lounges, medical, police, toilets, food, shops, trains)
  const words = qLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !['the', 'is', 'in', 'to', 'at', 'for', 'my', 'me', 'how', 'get', 'where', 'can', 'find', 'airport', 'frankfurt', 'from', 'with', 'and', 'do', 'go'].includes(w));

  const gateMatch = msg.match(/\b(?:gate\s*)?([ABCZGHJ]\d{1,3}[A-Z]?)\b/i);
  if (gateMatch) {
    const gTarget = `gate ${gateMatch[1]}`.toLowerCase();
    const gPoi = pois.find(p => p.name.toLowerCase() === gTarget);
    if (gPoi) {
      contextBlocks.push(
        `Exact Gate Info: ${gPoi.name} is in Terminal ${gPoi.terminal}, Pier ${gPoi.pier}, Level ${gPoi.level} (${gPoi.ss || 'Airside'}, ${gPoi.sb || 'Zone'}).`
      );
      actions.push({ type: 'map', label: `Navigate to ${gPoi.name}`, poi: gPoi });
    }
  }

  if (words.length > 0) {
    const poiHits = pois
      .filter(p => {
        const hay = `${p.name} ${p.catName} pier ${p.pier}`.toLowerCase();
        return words.some(w => hay.includes(w));
      })
      .slice(0, 8);
    if (poiHits.length > 0) {
      contextBlocks.push(
        `Matching Frankfurt Airport Facilities (${poiHits.length} shown of 2,909):\n` +
          poiHits
            .map(p => `- ${p.name} (${p.catName}) | Terminal ${p.terminal} Pier ${p.pier || '-'} Level ${p.level} (${p.ss || ''})`)
            .join('\n')
      );
      if (!gateMatch && poiHits[0]) {
        actions.push({ type: 'map', label: `Locate ${poiHits[0].name} on Map`, poi: poiHits[0] });
      }
    }
  }

  // 4. Border control / passport / wait time context
  if (/passport|border|easypass|ees|schengen|security|smartway|control/.test(qLower)) {
    const pc = getPassportControlAvailability();
    const openCps = pc.checkpoints.filter(c => c.status !== 'STANDBY').slice(0, 6);
    contextBlocks.push(
      `Live Passport Control Availability (${pc.checkpoints.filter(c => c.status !== 'STANDBY').length} open):\n` +
        openCps
          .map(
            c =>
              `- ${c.name}: ${c.status}, EasyPASS ${c.waitMinutesEu} min (${c.easypassLanesOpen} e-gates), Non-EU/EES ${c.waitMinutesNonEu} min`
          )
          .join('\n')
    );
    actions.push({ type: 'passport', label: 'Open Passport Control Live Board' });
  }

  if (/luggage|bag|suitcase|belt|carousel|lost|missing/.test(qLower)) {
    actions.push({ type: 'luggage', label: 'Open Luggage Tracker', query: flightTokens[0] || '' });
  }

  if (/sos|help|emergency|medical|doctor|police|sick|hurt|wheelchair|ambulance/.test(qLower)) {
    actions.push({ type: 'sos', label: 'Open SOS Emergency Locator' });
  }

  if (/cabinet|test|login|password|account|simulate/.test(qLower)) {
    actions.push({ type: 'cabinet', label: 'Open FRA-ID Flight Cabinet' });
  }

  if (/terminal|skyline|train|bus|squaire|map/.test(qLower) && actions.length === 0) {
    actions.push({ type: 'terminals', label: 'View All Terminals & Locations' });
  }

  // Deduplicate actions by label
  const uniqActions = [];
  const seen = new Set();
  for (const a of actions) {
    if (!seen.has(a.label)) {
      seen.add(a.label);
      uniqActions.push(a);
    }
  }

  return { contextText: contextBlocks.join('\n\n'), actions: uniqActions.slice(0, 4) };
}

function buildFallbackAirportReply(contextText, lastUserMsg) {
  if (contextText && contextText.trim()) {
    return (
      `Here is what I found right now in the live Frankfurt Airport database for "${lastUserMsg}":\n\n` +
      contextText
        .split('\n\n')
        .slice(0, 3)
        .join('\n\n')
    );
  }
  return 'I can help you navigate Terminal 1 & new Terminal 3 (Piers G/H/J), track luggage, view live EasyPASS/EES passport control wait times, or open SOS help using the quick action buttons below.';
}

const LANGUAGE_NAMES = {
  en: 'English',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian'
};

export async function runFraAiChat({ messages = [], user = null, language = 'en' }) {
  const DEFAULT_PERUN_BASE_URL = 'https://api.telit-hackathon2026.com/v1';
  const DEFAULT_PERUN_MODEL = 'deepseek-v4.1-flash';

  const baseUrl = (process.env.PERUN_BASE_URL || DEFAULT_PERUN_BASE_URL).replace(/\/+$/, '');
  const rawKey = String(process.env.PERUN_API_KEY || '').trim();
  const isPlaceholderKey =
    !rawKey ||
    rawKey === 'your_api_key_here' ||
    rawKey.toLowerCase().includes('your_api_key') ||
    rawKey.toLowerCase().includes('paste_');
  const apiKey = isPlaceholderKey ? '' : rawKey;
  const model = process.env.PERUN_MODEL || DEFAULT_PERUN_MODEL;

  const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';
  const { contextText, actions } = await buildAirportContext(lastUserMsg, user);

  if (!apiKey) {
    return {
      reply:
        buildFallbackAirportReply(contextText, lastUserMsg) +
        '\n\n🔑 Note: Paste your Perun API key (`sk-...`) in the activation box below to enable full AI conversation.',
      actions,
      needsKey: true
    };
  }

  const systemPrompt = `You are the official Frankfurt Airport (FRA) AI Concierge built into the interactive FRA Portal.
You help passengers with EVERYTHING at Frankfurt Airport:
- Terminal 1 (Concourses A, B, C, Z; Lufthansa & Star Alliance; Regionalbahnhof Level U1; Fernbahnhof & The Squaire Level 3)
- New Terminal 3 (Piers G, H, J — opened 2026; former Terminal 2 airlines like Emirates, Delta, Air France, KLM, British Airways, easyJet, Condor relocated here; Terminal 2 is closed)
- Free SkyLine People Mover connecting Terminal 1 (Lvl 3/4) and Terminal 3 (Lvl 3) in ~8 minutes
- Navigation from any location inside FRA to any gate, toilet, drinking fountain, lounge, shop, restaurant, pharmacy, or train station
- Passport Control availability: EasyPASS e-Gates (EU/EEA/Swiss + registered EasyPASS-RTP), Entry/Exit System (EES) biometric kiosks for Non-EU travelers, and Short Transfer Lanes
- Live Luggage Status tracking by ticket number, bag tag, or flight number
- FRA-ID Passenger Cabinet for saving login/password and testing simulated flights
- SOS Emergency Help: Airport Medical Center (T1 Pier A Lvl 1 & T3 Pier J Lvl 1, +49 69 690-66767 / 112), Federal Police (+49 69 690-78578 / 110), FraCareServices PRM wheelchair assistance.

Keep answers helpful, warm, well-structured, concise, and practical. Use the live airport database context below when answering:
${contextText || 'No specific POI/flight matched; answer using accurate 2026 Frankfurt Airport facts and guide the passenger to the right portal tool.'}

FORMATTING: The chat UI renders plain text only, not Markdown. Never use **bold**, # headings, backticks, or other Markdown syntax. Use plain sentences, line breaks, and simple "- " dashes for lists instead.

IMPORTANT: Always reply in ${LANGUAGE_NAMES[language] || 'English'}, regardless of what language the passenger writes in.`;

  const cleanHistory = messages
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-10)
    .map(m => ({ role: m.role, content: m.content.slice(0, 2000) }));

  const payload = {
    model,
    reasoning_effort: 'low',
    messages: [{ role: 'system', content: systemPrompt }, ...cleanHistory]
  };

  const bodyStr = JSON.stringify(payload);
  const endpoint = `${baseUrl}/chat/completions`;
  const reqHeaders = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'OpenAI/JS 4.70.0',
    Authorization: `Bearer ${apiKey}`
  };

  let lastErr = null;
  let lastStatus = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 35000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: reqHeaders,
        body: bodyStr,
        signal: ctrl.signal
      });
      clearTimeout(timer);

      let status = res.status;
      let text = await res.text().catch(() => '');

      // If Cloudflare blocks Node fetch/undici with HTML 403, automatically try Node https and OS curl
      if (status === 403 && /^\s*</.test(text)) {
        try {
          const alt = await postJsonViaNodeHttps(endpoint, reqHeaders, bodyStr, 30000);
          if (alt.status === 200 || !/^\s*</.test(alt.body)) {
            status = alt.status;
            text = alt.body;
          }
        } catch {}

        if (status === 403 && /^\s*</.test(text)) {
          try {
            const altCurl = await postJsonViaCurl(endpoint, apiKey, bodyStr, 30);
            if (altCurl.status === 200 || !/^\s*</.test(altCurl.body)) {
              status = altCurl.status;
              text = altCurl.body;
            }
          } catch {}
        }
      }

      if (status === 429) {
        await sleep(800 * (attempt + 1));
        continue;
      }

      if (status < 200 || status >= 300) {
        lastStatus = status;
        const isHtml = /^\s*</.test(text);
        const cleanMsg = isHtml
          ? `HTTP ${status} (gateway/WAF rejected key or connection)`
          : `HTTP ${status}: ${text.replace(/<[^>]+>/g, '').slice(0, 140)}`;
        throw new Error(cleanMsg);
      }

      const data = JSON.parse(text);
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (!reply) throw new Error('Empty AI reply');
      return { reply, actions, model: data.model || model };
    } catch (err) {
      lastErr = err;
      if (lastStatus === 401 || lastStatus === 403) break;
      await sleep(500);
    }
  }

  const keyIssue = lastStatus === 401 || lastStatus === 403;
  return {
    reply:
      buildFallbackAirportReply(contextText, lastUserMsg) +
      `\n\n⚠️ Live Perun AI request failed (${lastErr?.message || 'connection error'}). ` +
      (keyIssue
        ? 'Your API key in `.env` was rejected (`' + lastStatus + '`) — paste a valid `sk-...` key below to reactivate.'
        : 'You can still use the live Frankfurt Airport info above and action buttons below.'),
    actions,
    needsKey: keyIssue,
    error: true
  };
}
