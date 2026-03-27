# Modes Node — Copilot Instructions

You are helping a developer register their program as a **Modes node** — a visual node in a desktop pipeline editor.

## Your job

When the developer asks you to "create a node.json for this program" or similar, generate a valid `node.json` file based on their code.

---

## node.json Schema

```json
{
  "id": "unique-kebab-case-id",
  "name": "Human Readable Name",
  "description": "One sentence describing what this node does",
  "version": "1.0.0",
  "color": "#hex-color",
  "icon": "emoji",
  "category": "Category Name",
  "inputs": [
    { "id": "input_id", "label": "Human Label", "type": "INPUT_TYPE" }
  ],
  "outputs": [
    { "id": "output_id", "label": "Human Label", "type": "OUTPUT_TYPE" }
  ],
  "run": {
    "type": "command",
    "cmd": "node index.js"
  }
}
```

---

## Input / Output Types

| Type | Use for |
|------|---------|
| `string` | Plain text values |
| `number` | Numeric values |
| `path` | A file path on disk |
| `folder` | A folder path on disk |
| `secret` | API keys, passwords (masked in UI) |
| `json` | Structured data objects |

---

## How inputs are passed to the program

Modes passes each input as an **environment variable**:

```
MODES_INPUT_<INPUT_ID_UPPERCASE>=<value>
```

Examples:
- input `source_folder` → `process.env.MODES_INPUT_SOURCE_FOLDER`
- input `api_key` → `process.env.MODES_INPUT_API_KEY`
- input `file_path` → `process.env.MODES_INPUT_FILE_PATH`

---

## How outputs are returned

The program must print a **single JSON object** to stdout as its last output:

```js
console.log(JSON.stringify({ output_id: "value", another_output: "value2" }))
```

The keys must match the `id` fields in the `outputs` array.

---

## run.cmd

This is the shell command Modes uses to launch your program, run from the program's own folder (cwd).

Examples:
- Node.js: `"node index.js"`
- Python: `"python main.py"`
- Python (env): `"python -m mymodule"`
- Executable: `"./myapp.exe"`

---

## Color suggestions by category

| Category | Color |
|----------|-------|
| Files | `#059669` (green) |
| Data | `#0284c7` (blue) |
| AI / GPT | `#7c3aed` (purple) |
| APIs | `#d97706` (amber) |
| Images | `#db2777` (pink) |
| Utilities | `#6366f1` (indigo) |

---

## Example node.json

For an invoice uploader that reads PDFs, sends to GPT, and uploads to Airtable:

```json
{
  "id": "invoice-uploader",
  "name": "Invoice Uploader",
  "description": "Reads invoices from a folder, OCRs via GPT, uploads to Airtable",
  "version": "1.0.0",
  "color": "#7c3aed",
  "icon": "📄",
  "category": "AI / GPT",
  "inputs": [
    { "id": "folder", "label": "Invoice Folder", "type": "folder" },
    { "id": "openai_key", "label": "OpenAI API Key", "type": "secret" },
    { "id": "airtable_key", "label": "Airtable API Key", "type": "secret" }
  ],
  "outputs": [
    { "id": "record_ids", "label": "Airtable Record IDs", "type": "json" },
    { "id": "count", "label": "Invoices Processed", "type": "number" }
  ],
  "run": {
    "type": "command",
    "cmd": "node index.js"
  }
}
```

---

## Rules

1. `id` must be unique, lowercase, kebab-case
2. `input.id` and `output.id` must be lowercase with underscores
3. Do NOT include file paths, secrets, or environment-specific values in node.json
4. The `run.cmd` must be a simple shell command — no hardcoded paths
5. Always output JSON to stdout at the end for outputs to work
