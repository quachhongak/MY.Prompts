const form = document.querySelector("#time-form");
const daySelect = document.querySelector("#day");
const timeInput = document.querySelector("#time-spent");
const projectSelect = document.querySelector("#project");
const initiativeSelect = document.querySelector("#initiative");
const notesInput = document.querySelector("#notes");
const message = document.querySelector("#form-message");
const entriesList = document.querySelector("#entries");
const emptyState = document.querySelector("#empty-state");

function showError(error) {
  message.textContent = error instanceof Error ? error.message : String(error);
}

function populateSelect(select, values, label) {
  if (!Array.isArray(values) || values.length === 0 ||
      values.some((value) => typeof value !== "string" || value.trim() === "")) {
    throw new Error(`config.json must contain a non-empty array of ${label}.`);
  }

  select.replaceChildren();
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  }
}

function formatHours(hours) {
  return Number(hours).toString();
}

function renderEntries(entries) {
  entriesList.replaceChildren();
  emptyState.hidden = entries.length > 0;

  for (const entry of entries) {
    const item = document.createElement("li");
    item.className = "entry";

    const text = document.createElement("span");
    text.className = "entry-text";
    text.textContent = `${entry.day}: ${formatHours(entry.timeSpent)} - ${entry.project} - ${entry.initiative} - ${entry.notes}`;

    const removeButton = document.createElement("button");
    removeButton.className = "remove-entry";
    removeButton.type = "button";
    removeButton.textContent = "×";
    removeButton.setAttribute("aria-label", `Remove ${text.textContent}`);
    removeButton.addEventListener("click", () => removeEntry(entry.id));

    item.append(text, removeButton);
    entriesList.append(item);
  }
}

async function loadEntries() {
  const result = await chrome.storage.local.get({ entries: [] });
  if (!Array.isArray(result.entries)) {
    throw new Error("Saved time entries could not be loaded.");
  }
  renderEntries(result.entries);
}

async function removeEntry(id) {
  try {
    const result = await chrome.storage.local.get({ entries: [] });
    const entries = result.entries.filter((entry) => entry.id !== id);
    await chrome.storage.local.set({ entries });
    await loadEntries();
  } catch (error) {
    showError(error);
  }
}

async function initialize() {
  try {
    const response = await fetch(chrome.runtime.getURL("config.json"));
    if (!response.ok) {
      throw new Error(`Could not load config.json (${response.status}).`);
    }

    const config = await response.json();
    populateSelect(projectSelect, config.projects, "projects");
    populateSelect(initiativeSelect, config.initiatives, "initiatives");
    await loadEntries();
    form.querySelector("button[type='submit']").disabled = false;
  } catch (error) {
    showError(error);
    form.querySelector("button[type='submit']").disabled = true;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";

  const timeSpent = Number(timeInput.value);
  if (!Number.isFinite(timeSpent) || timeSpent <= 0 || Math.round(timeSpent * 4) !== timeSpent * 4) {
    showError(new Error("Enter time in 0.25-hour increments."));
    return;
  }

  try {
    const result = await chrome.storage.local.get({ entries: [] });
    const entries = [
      ...result.entries,
      {
        id: crypto.randomUUID(),
        day: daySelect.value,
        timeSpent,
        project: projectSelect.value,
        initiative: initiativeSelect.value,
        notes: notesInput.value.trim()
      }
    ];
    await chrome.storage.local.set({ entries });
    form.reset();
    await loadEntries();
  } catch (error) {
    showError(error);
  }
});

initialize();
