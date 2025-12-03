## What I inspected
- Backend entry: `app.py` — registers blueprints and runs Flask.
- Backend routes: `src/hybrid_waf/routes/main.py`, `src/hybrid_waf/routes/proxy.py`
- Signature rules: `src/hybrid_waf/utils/signature_checker.py`
- Feature extractor: `src/hybrid_waf/utils/preprocessor.py`
- ML wrapper: `src/hybrid_waf/utils/ml_checker.py` (loads `src/hybrid_waf/models/ml_model.pkl`)
- Frontend templates / JS: `templates/home.html`, `templates/index.html`, `static/home.js`

Below is a concise, developer-friendly description of how the project works end-to-end, what each module is for, how a request is analyzed, how data flows between backend and frontend, how a request is decided safe or malicious, and how AI is used.

## High-level workflow (one-line)
User types a request into the web UI → frontend sends it to `/check_request` → backend runs signature checks → if suspicious/obfuscated, extract features and call ML model → return JSON verdict → frontend displays result and logger records the event.

## Module-by-module purpose
- `app.py`
  - Creates the Flask `app`, registers blueprints: `main_bp` (UI pages) and `proxy_bp` (WAF API).
  - Runs the server (debug mode in this repo).

- `src/hybrid_waf/routes/main.py`
  - Simple UI routes:
    - `/` → renders `index.html`
    - `/home` → renders `home.html` (request checker UI)

- `src/hybrid_waf/routes/proxy.py`
  - Main WAF API endpoint: `POST /check_request`
  - Coordinates detection steps:
    - Calls the signature checker
    - If signature rules mark "obfuscated", it calls feature extraction and ML prediction
    - Logs all decisions to `logs/detections.log`
    - Returns JSON to the frontend with status/message and (when applicable) ML verdict and features

- `src/hybrid_waf/utils/signature_checker.py`
  - Contains regex-based detection:
    - `MALICIOUS_PATTERNS` — many regexes for SQLi, XSS, HTML injection, SSRF, CSRF, etc.
    - `OBFUSCATION_PATTERNS` — regexes matching encoded/obfuscated content (percent-encoding, hex, base64, unicode escapes, obfuscation functions)
  - Function `check_signature(user_input)`:
    - Normalizes input, checks malicious patterns first → returns `"malicious"`
    - Otherwise checks obfuscation patterns → returns `"obfuscated"` if matched
    - Else returns `"valid"`

- `src/hybrid_waf/utils/preprocessor.py`
  - Feature extraction functions used for ML:
    - `compute_length` — length of text
    - `shannon_entropy` — character entropy
    - `numeric_text_ratio` — numeric chars vs alpha chars
    - `special_char_count` — counts quotes, braces, semicolons, slashes, etc.
  - `extract_features(uri, get_data, post_data)` returns a list of eight features:
    - [URI_Length, GET_Length, POST_Length, URI_Entropy, GET_Entropy, POST_Entropy, Numeric_Text_Ratio, Special_Char_Count]

- `src/hybrid_waf/utils/ml_checker.py`
  - Loads a serialized ML model at startup: `"src/hybrid_waf/models/ml_model.pkl"` via joblib
  - `check_ml_prediction(features)` expects the 8-feature list and returns the model prediction (convention: `1` => malicious, `0` => valid)

- `templates/*` and `static/*`
  - `templates/home.html` — the UI where user enters the request
  - `static/home.js` — client-side logic that:
    - reads the textarea
    - sends a `fetch("/check_request", {method: "POST", body: JSON.stringify({ user_request })})`
    - receives JSON and renders the result card
  - `templates/index.html` is the landing page and includes `script.js` (visuals).

## Detailed request processing flow (step-by-step)
1. User types text into the textarea on `/home` and clicks Analyze.
2. `static/home.js` sends a POST to `/check_request` with JSON body: { user_request: "<text>" }.
   - Note: frontend currently sends only `user_request`. The backend accepts optional `uri`, `get_data`, `post_data`, but if those are not provided it uses `uri = user_request`.
3. `src/hybrid_waf/routes/proxy.py::check_request()` receives JSON.
   - Extracts `user_input`, `uri`, `get_data`, `post_data`.
4. Signature detection: `check_signature(user_input)` runs:
   - If any `MALICIOUS_PATTERNS` regex matches → returns "malicious".
     - Backend logs the detection and immediately returns JSON with status `"malicious"` and a blocking message.
   - If no malicious match but an `OBFUSCATION_PATTERNS` match → returns `"obfuscated"`.
     - This means the input looks suspicious/encoded/obfuscated, so proceed to ML.
   - If nothing matches → returns `"valid"` and backend responds with status `"valid"` (allow).
5. ML path (executed only when signature check returned `"obfuscated"`):
   - `extract_features(uri, get_data, post_data)` produces the 8 numeric features.
   - `check_ml_prediction(features)` runs the pre-trained model:
     - Model returns `1` (malicious) or `0` (valid).
   - Backend logs ML verdict and returns JSON:
     - `status: "obfuscated"`
     - `ml_verdict` message depending on prediction
     - `features` (the numeric list) — note: currently features are returned to the client
6. Frontend receives the JSON and `static/home.js` renders:
   - `status === "malicious"` → shows danger UI
   - `status === "obfuscated"` → shows warning UI and displays `ml_verdict`
   - `status === "valid"` → shows success UI

## How the *final decision* is made
- Immediate block: signature match → "malicious" → blocked (no ML)
- If only obfuscation found: consult ML model
  - ML prediction 1 → treat as malicious
  - ML prediction 0 → treat as valid
- If neither matched → valid (allow)

## How AI (the ML model) fits here
- The ML model is an offline-trained classifier serialized as `ml_model.pkl` (loaded via `joblib`).
- Input: an 8-dimensional numeric vector (lengths, entropies, numeric ratio, special char count).
- Output: discrete label (0 safe, 1 malicious).
- Practical role: catch suspicious, obfuscated input that regexes cannot decisively tag as explicit malicious patterns; reduces false negatives for obfuscated or novel attack patterns.
- Implementation detail: `ml_model.predict([features])[0]` is used — there's no thresholding or probability used, only hard prediction. No `predict_proba` or confidence is exposed.

## Logging and observability
- `proxy.py` creates a `waf_detections` logger, writes to `logs/detections.log` (info-level) with entries like `"<input> - malicious"` or `"<input> - valid"`.
- ML decisions are logged (the file handler is configured at import time).

## Data flow front ↔ back (network)
- Frontend uses `fetch("/check_request", {method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ user_request })})` in `static/home.js`.
- Backend `/check_request` returns JSON with:
  - `status` (valid/malicious/obfuscated)
  - `message` (human message)
  - `ml_verdict` (only for obfuscated path)
  - `features` (raw feature list for obfuscated path)

## Where the safety decisions are encoded
- Signature rules in `signature_checker.py` implement deterministic blocklists (regexes).
- Obfuscation heuristics flag suspicious encoded or unusual constructs.
- ML model uses statistical/learned patterns from the eight features to decide if obfuscated inputs are malicious.

## Important implementation notes & caveats (things to watch / improve)
1. Model loading at import time
   - `ml_checker.py` does `ml_model = joblib.load(MODEL_PATH)` during import. If the model file is missing or path incorrect, the app will fail to start. Consider lazy-loading and error handling.
2. Model path
   - Model path `"src/hybrid_waf/models/ml_model.pkl"` is relative; ensure the process working directory aligns when deploying or use absolute path (or package resource).
3. Returning `features` to client
   - Current API returns raw features to the frontend for obfuscated cases — this could leak internal signals. Remove from public responses in production.
4. No rate limiting / auth / anti-abuse
   - Add rate limiting, API keys, bot protections to avoid abusive probing of the WAF.
5. No `predict_proba` or thresholds used
   - Using probabilities (e.g., `predict_proba`) and a configurable threshold reduces brittleness.
6. Logging and PII
   - Logs include raw user input — be careful about sensitive content and log rotation/retention and avoid exposing logs to the web.
7. False positives / model drift
   - ML model may produce false positives; implement feedback and retraining loops, store labeled incidents, and deploy A/B tests with human review for edge cases.
8. Feature set limitations
   - The 8 features are simple and fast but limited. Consider adding headers, IP reputation, request method, cookies, timing, user-agent, sequence features, path patterns, and other metadata.
9. Security of the service itself
   - Sanitize inputs where they are used in logging or file paths. Ensure template rendering cannot be influenced by unescaped content.
10. Tests and CI
   - Add unit tests for signature rules and ML wrapper; add a safe model stub for test mode.

## Quick mapping: files → purpose (short)
- `app.py`: Flask app entry, blueprint registration.
- `src/hybrid_waf/routes/main.py`: UI pages `/` and `/home`.
- `src/hybrid_waf/routes/proxy.py`: WAF API endpoint `/check_request`, logging, orchestration.
- `src/hybrid_waf/utils/signature_checker.py`: Regex-based signature & obfuscation detection.
- `src/hybrid_waf/utils/preprocessor.py`: Feature extraction for ML.
- `src/hybrid_waf/utils/ml_checker.py`: Loads model and exposes `check_ml_prediction`.
- `src/hybrid_waf/models/ml_model.pkl`: Pre-trained model file (binary; used by `ml_checker`).
- `templates/home.html`, `static/home.js`: UI and JS that POSTs to `/check_request`.
- `logs/detections.log`: WAF detection records.

## Typical example (trace)
User types: "' OR '1'='1; --" into UI.
- Frontend POSTs `{user_request: "' OR '1'='1; --"}`.
- Backend: `check_signature` finds patterns like `or '1'='1` or `--` → returns `"malicious"`.
- Backend logs `"' OR '1'='1; -- - malicious"` and returns JSON with status `"malicious"`.
- Frontend shows danger message.

Another example: user submits a long percent-encoded payload `%3Cscript%3E%61%6C%65%72%74%28%29%3C%2Fscript%3E`
- `signature_checker` might not match explicit `<script>` if encoded; it matches `OBFUSCATION_PATTERNS` (percent-encoding) → returns `"obfuscated"`.
- Backend extracts features (entropy likely higher, many percent signs) and calls ML model.
  - If ML says malicious: returned JSON indicates malicious (block).
  - If ML says valid: returned JSON indicates safe (allow).

## Suggested safe/immediate improvements (practical)
- Add a safe wrapper around ML model loading + a fallback stub for local dev.
- Remove sensitive debug data (like `features`) from API responses.
- Add unit tests for `signature_checker` and `preprocessor`.
- Show how to change the ML path to an environment variable and lazy-load the model.

## Verification notes / gotchas I found
- The ML model file must exist at `src/hybrid_waf/models/ml_model.pkl` relative to the project root; otherwise `app` will crash at startup because `ml_checker` loads the model on import.
- Frontend only sends `user_request`; `proxy.py` accepts `uri/get_data/post_data` optionally. For richer, realistic usage and better ML signals, frontend (or upstream proxy) should populate those fields with actual parsed HTTP request info.
- The code returns `features` and logs raw inputs — both are convenient for debugging but should be treated carefully for privacy/security.

## Next steps I can do for you
- Add a safe wrapper around ML model loading + a fallback stub for local dev.
- Remove sensitive debug data (like `features`) from API responses.
- Add unit tests for `signature_checker` and `preprocessor`.
- Show how to change the ML path to an environment variable and lazy-load the model.

If you'd like, tell me which improvement you'd prefer first and I will implement it (and run the tests/build as applicable).