# Cella Time Extension

A Chrome Manifest V3 popup for recording time by weekday, project number, initiative, and notes. Entries are stored locally in Chrome and remain available when the popup is reopened.

## Customize project and initiative choices

Edit `config.json` before loading the extension. Both values must be non-empty arrays of strings:

```json
{
  "projects": ["101", "102"],
  "initiatives": ["Initiative A", "Initiative B"]
}
```

## Load in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Select **Load unpacked** and choose this folder.
4. Use the extension icon to add or remove tracked time.

Each time entry must be a positive multiple of 0.25 hours. Entries display in the format `Monday: 2 - 101 - Initiative A - Worked on initial setup`.
