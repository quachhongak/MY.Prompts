# Calling the Power Automate HTTP Trigger from Vue 2 with MSAL.js

## 1. Summary

The Power Automate flow uses the HTTP trigger with **Who can trigger the flow** set to *Any user in my tenant*. Callers must send an Entra ID bearer token. The Vue 2 page, hosted in a SharePoint modern page through the Modern Script Editor, uses MSAL.js (`@azure/msal-browser`) to get a token for the signed-in user and calls the flow with `fetch`.

## 2. Vue 2 vs. Vue 3 Differences

| Topic | Vue 3 version | Vue 2 version |
|---|---|---|
| Component style | `<script setup>` with `ref`, `watch` | Options API: `data`, `watch`, `methods` |
| Cleanup hook | `onBeforeUnmount` | `beforeDestroy` |
| Template root | Multiple roots allowed | Single root element required |
| Reactivity | Proxy based | `Object.defineProperty` based; assign to existing data properties |
| Support status | Active | End of life (Dec 2023), plan a migration |

The auth and API helper (`flowClient.js`) is framework independent and stays the same.

## 3. High Level Steps

1. **Register the Entra app** (single-page application).
   - Redirect URI: exact URL of the SharePoint page hosting the app. Register each page if used on several.
   - Add the delegated API permission for the Power Automate service and grant admin consent. Confirm the exact name in your tenant.
2. **Configure the flow trigger** to *Any user in my tenant* (or a security group) and copy the HTTP URL.
3. **Add MSAL.js to the project**: bundle `@azure/msal-browser` with your build, or load it from a CDN that is a trusted script source in SharePoint.
4. **Create the auth and API helper** (`flowClient.js`): acquire token, call the flow.
5. **Create the Vue 2 component**: debounced search input, call helper, render results.
6. **Deploy** the bundle and add it to the page via the Modern Script Editor.
7. **Test**: allowed user (expect results), user outside the trigger scope (expect 401 or 403), short or empty query (expect no call or 400).

## 4. Auth and API Helper (`flowClient.js`)

```javascript
import { PublicClientApplication } from "@azure/msal-browser";

const FLOW_URL = "<FLOW_HTTP_URL>";
const SCOPES = ["https://service.flow.microsoft.com//.default"];

const msalApp = new PublicClientApplication({
  auth: {
    clientId: "<CLIENT_ID>",
    authority: "https://login.microsoftonline.com/<TENANT_ID>",
    redirectUri: window.location.origin + window.location.pathname
  },
  cache: { cacheLocation: "sessionStorage" }
});

let initPromise = null;
function init() {
  if (!initPromise) {
    initPromise = msalApp.initialize().then(() => msalApp.handleRedirectPromise());
  }
  return initPromise;
}

async function getToken() {
  await init();
  const account = msalApp.getAllAccounts()[0];
  const request = { scopes: SCOPES, account };
  try {
    // Silent first: works when the user is already signed in to the tenant
    const result = account
      ? await msalApp.acquireTokenSilent(request)
      : await msalApp.ssoSilent({ scopes: SCOPES });
    return result.accessToken;
  } catch (e) {
    // Fall back to a popup if consent or interaction is required
    const result = await msalApp.acquireTokenPopup({ scopes: SCOPES });
    return result.accessToken;
  }
}

export async function searchExperts(query, signal) {
  const token = await getToken();
  const res = await fetch(FLOW_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query: query, maxResults: 25 }),
    signal: signal
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error("You are not authorized to search experts.");
  }
  if (!res.ok) {
    throw new Error("Search failed (" + res.status + ").");
  }
  return res.json();
}
```

## 5. Vue 2 Component (`ExpertSearch.vue`)

```vue
<template>
  <div>
    <input v-model="query" type="search" placeholder="Search experts" />
    <p v-if="loading">Searching...</p>
    <p v-if="error">{{ error }}</p>
    <ul>
      <li v-for="e in results" :key="e.email">
        {{ e.name }} | {{ e.expertise }} | {{ e.email }}
      </li>
    </ul>
  </div>
</template>

<script>
import { searchExperts } from "./flowClient";

export default {
  name: "ExpertSearch",
  data() {
    return {
      query: "",
      results: [],
      loading: false,
      error: "",
      timer: null,
      controller: null
    };
  },
  watch: {
    query(value) {
      clearTimeout(this.timer);
      if (value.trim().length < 2) {
        this.results = [];
        this.error = "";
        return;
      }
      // Debounce so the flow is not called on every keystroke
      this.timer = setTimeout(() => this.runSearch(value.trim()), 400);
    }
  },
  methods: {
    async runSearch(text) {
      if (this.controller) this.controller.abort(); // cancel previous request
      this.controller = new AbortController();
      this.loading = true;
      this.error = "";
      try {
        this.results = await searchExperts(text, this.controller.signal);
      } catch (e) {
        if (e.name !== "AbortError") {
          this.error = e.message;
          this.results = [];
        }
      } finally {
        this.loading = false;
      }
    }
  },
  beforeDestroy() {
    clearTimeout(this.timer);
    if (this.controller) this.controller.abort();
  }
};
</script>
```

## 6. Things to Watch

- **Silent sign-in:** `ssoSilent` can fail on first load when the browser blocks third-party cookies, so keep the popup fallback. Some browsers only allow popups from a user action. If blocked, call `getToken()` from a click or the first keystroke.
- **CSP:** if MSAL.js is loaded from a CDN instead of bundled, add the CDN as a trusted script source in SharePoint. `login.microsoftonline.com` must be reachable.
- **Redirect URI:** must match the page URL exactly, including the path.
- **CORS:** test the browser call to the HTTP trigger early. If preflight is blocked in your tenant, investigate before building further.
- **Scope string:** the double slash in `https://service.flow.microsoft.com//.default` is a known quirk. Validate in your tenant.
- **Build compatibility:** `@azure/msal-browser` uses modern JavaScript. Confirm your Vue 2 build (webpack and Babel) transpiles it, or use the pre-built browser bundle.
- **SPFx alternative:** replace `getToken` and `fetch` with `this.context.aadHttpClientFactory.getClient("https://service.flow.microsoft.com/")` and `client.post(...)`. No app registration or popup handling is needed.
