$(document).ready(function() {
    new Vue({
        el: '#app',
        data: {
            flowUrl: 'PASTE_HTTP_TRIGGER_URL_HERE', // full URL incl. sig= from the flow's HTTP trigger
            clientId: 'PASTE_APP_REGISTRATION_CLIENT_ID',
            tenantId: 'PASTE_TENANT_ID',
            scopes: ['https://service.flow.microsoft.com//.default'],
            loading: false,
            result: null,
            error: null
        },
        methods: {
            getToken: async function() {
                // Redirect URI must be registered as "Single-page application" in the app registration
                var redirectUri = window.location.origin + window.location.pathname;
                var msalApp = new msal.PublicClientApplication({
                    auth: {
                        clientId: this.clientId,
                        authority: 'https://login.microsoftonline.com/' + this.tenantId,
                        redirectUri: redirectUri
                    },
                    cache: { cacheLocation: 'sessionStorage' }
                });
                await msalApp.handleRedirectPromise();

                var account = msalApp.getAllAccounts()[0];
                var request = { scopes: this.scopes, account: account };
                if (!account) {
                    request.loginHint = _spPageContextInfo.userEmail;
                    var login = await msalApp.loginPopup(request);
                    request.account = login.account;
                }
                try {
                    return (await msalApp.acquireTokenSilent(request)).accessToken;
                } catch (e) {
                    return (await msalApp.acquireTokenPopup(request)).accessToken;
                }
            },
            callFlow: async function() {
                this.loading = true;
                this.error = null;
                try {
                    var token = await this.getToken();
                    var response = await fetch(this.flowUrl, {
                        method: 'POST',
                        headers: {
                            'Authorization': 'Bearer ' + token,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            pageUrl: window.location.href,
                            user: _spPageContextInfo.userEmail,
                            loadedAt: new Date().toISOString()
                        })
                    });
                    if (!response.ok) {
                        throw new Error('Flow returned ' + response.status + ' ' + response.statusText);
                    }
                    var text = await response.text();
                    this.result = text ? JSON.parse(text) : null;
                } catch (e) {
                    this.error = e.message || String(e);
                    console.error('Power Automate call failed', e);
                } finally {
                    this.loading = false;
                }
            }
        },
        filters: {
        },
        components: {
        },
        computed: {
        },
        created: function() {
            this.callFlow();
        }
    });
})