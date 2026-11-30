// Vercel serverless function: Companies House company profile (no API key).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function clean(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ').trim();
}
function byId(html, id) {
  const m = html.match(new RegExp('id="' + id + '"[^>]*>([\\s\\S]*?)<\\/(?:span|dd|h1|strong)>'));
  return m ? clean(m[1]) : '';
}

function parse(html, number) {
  const name = (html.match(/<h1[^>]*class="heading-xlarge"[^>]*>([\s\S]*?)<\/h1>/) || [])[1];
  const sic = [...html.matchAll(/id="sic\d+">([\s\S]*?)<\/span>/g)].map(x => clean(x[1]));
  return {
    name: clean(name),
    number: number,
    address: byId(html, 'roa-address'),
    status: byId(html, 'company-status'),
    type: byId(html, 'company-type-value'),
    incorporated: byId(html, 'company-creation-date'),
    sic: sic
  };
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const number = String((req.query && req.query.number) || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6,10}$/.test(number)) return res.status(200).json({});
    const r = await fetch('https://find-and-update.company-information.service.gov.uk/company/' + number, {
      headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en-GB,en;q=0.9' }
    });
    if (!r.ok) return res.status(200).json({});
    const data = parse(await r.text(), number);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(data);
  } catch (e) {
    return res.status(200).json({});
  }
};
module.exports._parse = parse;
