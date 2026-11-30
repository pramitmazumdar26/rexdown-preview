// Vercel serverless function: live Companies House name search (no API key).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function clean(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ').trim();
}

function parse(html) {
  const out = [];
  const start = html.indexOf('id=\'results\'') >= 0 ? html.indexOf('id=\'results\'') : html.indexOf('id="results"');
  const body = start >= 0 ? html.slice(start) : html;
  const re = /<li class="type-company">([\s\S]*?)<\/li>/g;
  let m;
  while ((m = re.exec(body)) && out.length < 8) {
    const li = m[1];
    const a = li.match(/<a[^>]*href="\/company\/([A-Z0-9]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!a) continue;
    const meta = li.match(/<p class="meta crumbtrail">([\s\S]*?)<\/p>/);
    const metaText = meta ? clean(meta[1]) : '';
    const ps = [...li.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(x => clean(x[1]));
    let status = 'Active';
    const sm = metaText.match(/-\s*(Incorporated|Dissolved|Converted|Closed|Liquidation)[^]*$/i);
    if (/Dissolved/i.test(metaText)) status = 'Dissolved';
    else if (/Converted|Closed/i.test(metaText)) status = 'Closed';
    out.push({
      name: clean(a[2]),
      number: a[1],
      address: ps[0] || '',
      status,
      meta: sm ? sm[0].replace(/^-\s*/, '') : metaText
    });
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const q = String((req.query && req.query.q) || '').trim().slice(0, 100);
    if (q.length < 3) { res.setHeader('Cache-Control', 's-maxage=60'); return res.status(200).json([]); }
    const url = 'https://find-and-update.company-information.service.gov.uk/search/companies?q=' + encodeURIComponent(q);
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en-GB,en;q=0.9' } });
    if (!r.ok) return res.status(200).json([]);
    const list = parse(await r.text());
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(list);
  } catch (e) {
    return res.status(200).json([]);
  }
};
module.exports._parse = parse;
