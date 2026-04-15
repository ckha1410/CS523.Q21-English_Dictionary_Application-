# English-Vietnamese Dictionary with Radix Trie

This project is a lightweight web application that uses a Radix Trie (compressed trie) to store and query English words with Vietnamese meanings.

## Key Features
- Add a new dictionary entry (`word -> meaning`)
- Update meaning if a word already exists
- Delete an existing word
- Search meaning by exact English word
- Visualize Radix Trie changes after each action
- Step-by-step tree highlighting for add, delete, and search flows

## Radix Trie Implementation
Core data structure is implemented in [app/core/radix_tree.py](app/core/radix_tree.py):
- `insert`: longest common prefix splitting for compressed edges
- `search`: exact path matching across compressed labels
- `delete`: recursive removal with pruning and node merge/compaction
- `to_visual_tree`: serializable snapshot for UI visualization

## Tech Stack
- Backend: Flask
- Frontend: HTML, CSS, Vanilla JavaScript
- Tree rendering: Custom SVG + DOM animation
- Testing: Python `unittest`

## Project Structure
```text
app/
   core/
      radix_tree.py
   routes/
      dictionary.py
   services/
      dictionary_service.py
   static/
      css/style.css
      js/app.js
   templates/
      index.html
tests/
   test_radix_tree.py
   test_api.py
run.py
requirements.txt
```

## API Endpoints
- `GET /api/state`
  - Returns current snapshot: `entryCount`, `entries`, `tree`
- `POST /api/words`
  - Request body:
    ```json
    {
      "word": "apple",
      "meaning": "qua tao"
    }
    ```
- `GET /api/words/<word>`
  - Returns meaning if found
- `DELETE /api/words/<word>`
  - Deletes the word if it exists

Most responses include a fresh `state` payload so the frontend can immediately re-render the dictionary and trie view.

## Run Locally (Windows PowerShell)
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```

Open in browser:
`http://127.0.0.1:5000`

## Run Tests
```powershell
python -m unittest discover -s tests -p "test_*.py"
```

## UI Behavior
- Vietnamese user interface with diacritics
- Separate action areas for Add, Search, and Delete
- Dedicated search result card
- Collapsible dictionary list, history log, and JSON snapshot
- Two synchronized tree views:
  - Visual SVG tree
  - Classic outline tree

## Current Limitations
- Data is in-memory only (resets when server restarts)
- No authentication or multi-user support
- Input validation is intentionally lightweight

## Suggested Next Improvements
1. Add persistent storage (SQLite or PostgreSQL)
2. Add prefix autocomplete based on the same Radix Trie
3. Extend API integration tests for more edge cases
4. Add import/export for dictionary datasets
