const statusEl = document.getElementById("status");

function setStatus(msg, ok) {
  statusEl.textContent = msg;
  statusEl.className = ok ? "ok" : "err";
}

// Runs inside the SharePoint page.
function extractColumns() {
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const table = Array.from(document.querySelectorAll("table")).find((t) => {
    const heads = Array.from(t.querySelectorAll("th")).map((th) => clean(th.textContent));
    return heads.some((h) => /^Column/i.test(h)) && heads.includes("Type");
  });
  if (!table) return { error: "Column table not found. Open /_layouts/15/listedit.aspx?List={id}." };

  const rows = [];
  table.querySelectorAll("tr").forEach((tr) => {
    const cells = tr.querySelectorAll("td");
    const link = tr.querySelector("a[href*='Field=']");
    if (cells.length < 2 || !link) return;
    const url = new URL(link.getAttribute("href"), location.href);
    rows.push({
      name: clean(link.textContent),
      internalName: url.searchParams.get("Field") || "",
      type: clean(cells[1].textContent),
      required: cells[2] ? clean(cells[2].textContent) : "",
    });
  });
  return { rows };
}

function toTable(rows) {
  const esc = (s) => String(s).replace(/\|/g, "\\|");
  const lines = [
    "| Name | Internal Name | Type | Required |",
    "| --- | --- | --- | --- |",
    ...rows.map((r) => `| ${esc(r.name)} | ${esc(r.internalName)} | ${esc(r.type)} | ${esc(r.required)} |`),
  ];
  return lines.join("\n");
}

document.getElementById("copy").addEventListener("click", async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [result] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractColumns });
    const data = result.result;
    if (data.error) return setStatus(data.error, false);
    if (!data.rows.length) return setStatus("No columns found.", false);
    await navigator.clipboard.writeText(toTable(data.rows));
    setStatus(`Copied ${data.rows.length} columns to clipboard.`, true);
  } catch (e) {
    setStatus("Failed: " + e.message, false);
  }
});
