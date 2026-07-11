<!--
  PA Items Trigger Script
  ========================
  Drop this into a Script Editor Web Part or Content Editor Web Part.

  Flow:
    1. Gets the current user's first name and last name from their profile.
    2. Creates a new item in the "PA Items" list with Status = "pending".
    3. Polls the item every POLL_INTERVAL_MS until Status = "completed" or max retries hit.
    4. On success  → calls onSuccess(parsedResponse).
       On failure  → alerts an error message.
-->

<div id="pa-trigger-status" style="font-family:Segoe UI,sans-serif; padding:8px; display:none;">
  <span id="pa-trigger-message"></span>
</div>

<script src="https://cdnjs.cloudflare.com/ajax/libs/pnp-pnpjs/1.3.11/pnpjs.es5.umd.bundle.min.js"></script>

<script>
(function () {
  "use strict";

  // ─── Configuration ──────────────────────────────────────────────
  var CONFIG = {
    listName:        "PA Items",
    pollIntervalMs:  10000,       // 10 seconds between each status check
    maxRetries:      3            // give up after this many checks
  };

  // ─── UI helpers ─────────────────────────────────────────────────
  var statusEl  = document.getElementById("pa-trigger-status");
  var messageEl = document.getElementById("pa-trigger-message");

  function showMessage(text, color) {
    statusEl.style.display = "block";
    messageEl.textContent  = text;
    messageEl.style.color  = color || "#333";
    console.log("[PA Trigger] " + text);
  }

  // ─── Step 1: Get current user first name / last name ────────────
  function getCurrentUser() {
    return pnp.sp.profiles.myProperties.get().then(function (profile) {
      var props     = profile.UserProfileProperties;
      var firstName = "";
      var lastName  = "";

      for (var i = 0; i < props.length; i++) {
        if (props[i].Key === "FirstName") firstName = props[i].Value;
        if (props[i].Key === "LastName")  lastName  = props[i].Value;
      }

      if (!firstName && !lastName) {
        // Fallback: split DisplayName (less reliable, but better than empty)
        var parts = (profile.DisplayName || "").split(" ");
        firstName = parts[0] || "";
        lastName  = parts.slice(1).join(" ") || "";
      }

      return { firstName: firstName, lastName: lastName };
    });
  }

  // ─── Step 2: Create the list item ──────────────────────────────
  function createItem(user) {
    var payload = {
      Title:    new Date().toISOString(),
      Status:   "pending",
      Params:   JSON.stringify({
                  firstname: user.firstName,
                  lastname:  user.lastName
                }),
      Response: ""
    };

    return pnp.sp.web.lists
      .getByTitle(CONFIG.listName)
      .items.add(payload)
      .then(function (result) {
        return result.data.Id;      // return the new item ID
      });
  }

  // ─── Step 3: Poll for status ───────────────────────────────────
  function pollStatus(itemId, attempt) {
    if (attempt >= CONFIG.maxRetries) {
      var errMsg = "Status check timed out after " + CONFIG.maxRetries +
                   " attempts (item ID: " + itemId + ").";
      showMessage(errMsg, "#c00");
      alert(errMsg);
      return Promise.reject(new Error(errMsg));
    }

    showMessage(
      "Checking status… attempt " + (attempt + 1) + " of " + CONFIG.maxRetries,
      "#555"
    );

    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        pnp.sp.web.lists
          .getByTitle(CONFIG.listName)
          .items.getById(itemId)
          .select("Status", "Response")
          .get()
          .then(function (item) {
            console.log("[PA Trigger] Attempt " + (attempt + 1) +
                        " – Status: " + item.Status);

            if (item.Status === "completed") {
              resolve(item.Response);

            } else if (item.Status === "error") {
              var msg = "The item returned an error status (item ID: " + itemId + ").";
              showMessage(msg, "#c00");
              alert(msg);
              reject(new Error(msg));

            } else {
              // Still pending – try again
              resolve(pollStatus(itemId, attempt + 1));
            }
          })
          .catch(reject);
      }, CONFIG.pollIntervalMs);
    });
  }

  // ─── Step 4: Handle the completed response ─────────────────────
  function onSuccess(rawResponse) {
    var parsed = null;
    try {
      parsed = JSON.parse(rawResponse);
    } catch (e) {
      parsed = rawResponse;   // keep as-is if it's not valid JSON
    }

    showMessage("Completed!", "#0a7c00");
    console.log("[PA Trigger] Response payload:", parsed);

    // ──────────────────────────────────────────────────────────────
    // TODO: Do something with `parsed` here.
    //       e.g. render results on the page, redirect, etc.
    // ──────────────────────────────────────────────────────────────
  }

  // ─── Run ───────────────────────────────────────────────────────
  showMessage("Loading user profile…", "#555");

  getCurrentUser()
    .then(function (user) {
      showMessage("Creating item for " + user.firstName + " " + user.lastName + "…", "#555");
      return createItem(user);
    })
    .then(function (itemId) {
      showMessage("Item created (ID: " + itemId + "). Waiting for completion…", "#555");
      return pollStatus(itemId, 0);
    })
    .then(onSuccess)
    .catch(function (err) {
      showMessage("Error: " + err.message, "#c00");
      console.error("[PA Trigger]", err);
    });

})();
</script>
