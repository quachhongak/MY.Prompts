// Run: node server.js   (Node 18+). Then open http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');

const CLIENT_ID = process.env.BC_CLIENT_ID || '487719f5bacabfdaf3184b9214e158898965c4cb';
const CLIENT_SECRET = process.env.BC_CLIENT_SECRET || '9aa1bcdeceeea187526983807e0eea2cb44b8330';
const PORT = 3000;
const REDIRECT_URI = `http://localhost:${PORT}/callback`; // must match the redirect_uri registered at launchpad.37signals.com/integrations
const USER_AGENT = 'GetUsers Local (your@email.com)';
const LAUNCHPAD = 'https://launchpad.37signals.com';

let accessToken = null;

async function bc(url) {
    const res = await fetch(url, {
        headers: { Authorization: 'Bearer ' + accessToken, 'User-Agent': USER_AGENT }
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
    return res.json();
}

function send(res, status, body, type = 'application/json') {
    res.writeHead(status, { 'Content-Type': type });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    try {
        if (url.pathname === '/') {
            return send(res, 200, fs.readFileSync(path.join(__dirname, 'getusers.html')), 'text/html');
        }
        if (url.pathname === '/login') {
            const q = new URLSearchParams({
                type: 'web_server',
                client_id: CLIENT_ID,
                redirect_uri: REDIRECT_URI
            });
            res.writeHead(302, { Location: `${LAUNCHPAD}/authorization/new?${q}` });
            return res.end();
        }
        if (url.pathname === '/callback') {
            const code = url.searchParams.get('code');
            if (!code) return send(res, 400, 'Missing code', 'text/plain');
            const q = new URLSearchParams({
                type: 'web_server',
                client_id: CLIENT_ID,
                client_secret: CLIENT_SECRET,
                redirect_uri: REDIRECT_URI,
                code
            });
            const tokenRes = await fetch(`${LAUNCHPAD}/authorization/token?${q}`, {
                method: 'POST',
                headers: { 'User-Agent': USER_AGENT }
            });
            if (!tokenRes.ok) return send(res, 502, 'Token exchange failed: ' + await tokenRes.text(), 'text/plain');
            accessToken = (await tokenRes.json()).access_token;
            res.writeHead(302, { Location: '/' });
            return res.end();
        }
        if (url.pathname === '/api/status') {
            return send(res, 200, { authenticated: !!accessToken });
        }
        if (url.pathname === '/api/users') {
            if (!accessToken) return send(res, 401, { error: 'Not authenticated' });
            const auth = await bc(`${LAUNCHPAD}/authorization.json`);
            // Basecamp 2 accounts have product "bcx"
            const account = auth.accounts.find(a => a.product === 'bcx');
            if (!account) return send(res, 404, { error: 'No Basecamp 2 account found for this user' });
            const people = await bc(`${account.href}/people.json`);
            return send(res, 200, { account: account.name, people });
        }
        send(res, 404, 'Not found', 'text/plain');
    } catch (e) {
        send(res, 500, { error: e.message });
    }
}).listen(PORT, () => console.log(`Open http://localhost:${PORT}`));
