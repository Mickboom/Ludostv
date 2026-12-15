# Ludo TV — Marekebisho ya CORS

## Kwa nini CORS ilitokea?
Browser ilikuwa inajaribu kuita `https://api.sportsrc.org` moja kwa moja.
Ikiwa SportSRC hairuhusu origin ya tovuti yako, browser huzuia ombi hilo.
HTML/JavaScript ya upande wa browser haiwezi kulazimisha API nyingine kuruhusu CORS.

## Suluhisho lililowekwa
- Browser sasa inaomba `/api/sportsrc` kwenye domain ileile ya Ludo TV.
- `server.js` inawasiliana na SportSRC kutoka server-side.
- API key inasomwa kutoka `SPORTSRC_API_KEY` environment variable, si HTML.
- Proxy inaruhusu endpoints zinazohitajika tu: matches na detail.
- Kuna timeout na ujumbe wa hitilafu.

## Mahitaji
- Node.js 18 au zaidi
- API key halali ya SportSRC
- Hosting inayoruhusu Node.js (kwa mfano Render, Railway, VPS au hosting nyingine ya Node)

## Kuendesha kwenye kompyuta
1. Fungua terminal ndani ya folder hili.
2. Weka API key kama environment variable.

Linux/macOS:
```bash
export SPORTSRC_API_KEY="WEKA_API_KEY_YAKO"
npm install
npm start
```

Windows PowerShell:
```powershell
$env:SPORTSRC_API_KEY="WEKA_API_KEY_YAKO"
npm install
npm start
```

3. Fungua `http://localhost:3000`.

## Kuweka kwenye hosting
- Pakia folder/projekti hii kwenye hosting ya Node.js.
- Build/install command: `npm install`
- Start command: `npm start`
- Ongeza environment variable `SPORTSRC_API_KEY` yenye API key yako.
- Fungua URL ya hosting kwa HTTPS.

## Muhimu kuhusu API key ya zamani
API key ilikuwa imeandikwa ndani ya HTML ya awali, hivyo ichukulie kuwa imeonekana hadharani.
Tengeneza/rotate key mpya kwenye akaunti ya SportSRC ikiwa inawezekana, kisha weka key mpya kwenye
environment variable ya hosting. Usiiweke kwenye `public/index.html`.

## Mipaka
Proxy hii huondoa tatizo la CORS kati ya browser na SportSRC kwa kutumia backend ya domain ileile.
Haiwezi kurekebisha API key isiyo sahihi, akaunti isiyo na ruhusa, hitilafu ya SportSRC,
au vizuizi vya CORS/iframe vinavyotumika kwenye video stream providers.
