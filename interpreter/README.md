# Parity

**A traveling patient's phone, in four parts: a health card, their documents, a medicine converter, and a patient-aware live interpreter.**

| Tab | What it does |
| --- | --- |
| **Card** | The patient's Parity card with a QR code (tap it for a full-screen code to show a doctor), then what a doctor needs to know: allergies, medicines (with their local names), conditions, labs and emergency contacts, plus basics (blood type, height, weight) and insurance. It's shown in the doctor's language when the record is in another one, and every section takes additions or edits. |
| **Documents** | Visits, letters and reports. **Scan or upload** reads a photo on the phone (OCR plus the same rules as the passport's extractor) and suggests what to add to the card. **Type it in** adds one by hand. Tap a document to open it as a page. |
| **Medicines** | Type any medicine, pick two countries, and see what it's called and sold as there, whether it's sold at all, and how strengths are labelled. Below that are the patient's own medicines for this trip. A checked list answers first; an AI suggestion is labelled as one. |
| **Interpret** | The live interpreter described below. |

**The card's QR** opens `/card/<patient>` on this server: the doctor enters the patient's date of birth (5 wrong tries lock it for that visit) and sees allergies, medicines, conditions, labs and contacts, never documents or insurance. It works for the four built-in patients without the access code. Its translation comes from `POST /api/card-translation`, which only returns a translation the patient's own Card tab already fetched and never calls a model, so a public link can't spend credits; otherwise the doctor sees the original. Edits made on the patient's phone aren't on the doctor's page. Demo only: the check runs in the page.

The original light look is now called **Parity**; press **3** for Tandem. Inside the Tessera Expo app (`../mobile`), which embeds this page in its own Interpreter tab, only the interpreter shows.

A foreign patient can't explain what's wrong. They hand the doctor their phone, and then they both just talk. The app hears who is speaking from the language. While they're still talking it shows live captions, then the cleaned-up sentence, then the translation in large type, spoken aloud. Because it knows the patient's saved record, it also does two things a translator can't:

- **It swaps medicine names for local ones.** The patient says *Ventolin* and the word flips to **albuterol** for a US doctor. *Neo-Melubrina* turns into **metamizole**, flagged as not sold in the US.
- **It brings up what matters from the record.** The doctor says "amoxicillin and a CT with contrast". The patient's **penicillin anaphylaxis** and **eGFR 44** tiles flash red, even though the patient never mentioned either.

> Demo only. The patients are fictional and it is not for clinical use. Local drug names don't mean two products are interchangeable.

## Try it in 30 seconds: demo mode

```sh
npm install
npm run dev          # then open http://localhost:5173
```

Press **D**, or tap **Play demo conversation**. It replays a real recorded run: the speakers' voices, live captions, the drug-name flips, the record tiles and alerts, and the spoken translations. It needs no mic, no network and no API calls. **Esc** stops it. If a recorded clip can't load or stalls, that line carries on silently with its captions instead of freezing the demo. Switch patients under ⚙ on the home screen.

- **Sofía Hernández** is from Guadalajara and visiting Austin (Spanish ⇄ English). Her record is written in Spanish, and the doctor reads it in English.
- **Jordan Rivera** is an American student in Tokyo (English ⇄ Japanese). He's the traveler from the [Tessera medical passport](https://github.com/SaifSyed08/medical-passport) demo.
- **Sita Gurung** is from Pokhara and visiting New York (Nepali ⇄ English). Her lower back hurts and two **Cetamol** didn't help. The word flips to *acetaminophen*, her back-pain history and NSAID allergy show as plain record cards, and nothing turns red, because paracetamol is safe for her. Then the doctor proposes ketorolac (an NSAID) and a CT with contrast. Her NSAID allergy (she has aspirin-exacerbated asthma) and her contrast-dye reaction both turn into alerts. The lines to say are in the [demo script doc](https://claude.ai/artifact/TKTvdwnDLx7LXDkdvCNk5k).
- **Ramesh Shrestha** is from Kathmandu, at a conference in Chicago (Nepali ⇄ English), in five short lines. He can't breathe and his *Ventolin* isn't helping; it shows as **albuterol** for the US doctor. His asthma and last year's ER visit come up as plain cards, and the doctor reads the ER visit off the screen. Then, before choosing treatment, the doctor asks whether he has ever taken amoxicillin, and his recorded **penicillin anaphylaxis** fires. The script is in the same doc.

Hidden keys:

| Key | |
| --- | --- |
| **3** | Switches between the two looks: **Parity** (light) and **Tandem** (navy, gold and cream, with a serif for the words that matter) |
| **L** | Switches the conversation to **Focus**, an experimental layout (also under ⚙ → Conversation layout). One line at a time in very large type, the record's notes pinned under the sentence that raised them, earlier lines as a ribbon of dots at the top (tap one, swipe sideways, or scroll or swipe down, to go back), and the two people as chips either side of the mic (tap one to say who talks next) |
| **F** | Fast demo: the recording plays about 1.6× faster with shorter pauses. Press again for normal speed |
| **V** | The demo without the speakers' recorded voices: captions still roll and the translations are still spoken (also in ⋯). Press again to bring the voices back |
| **P** | **Private mode**: the patient's voice, words and record are handled by small models on this machine instead of the cloud. A lock shows in the header. Press again for the cloud models. See [Private mode](#private-mode-p) |

## What it does

| | |
| --- | --- |
| **Hears who's talking** | The language spoken decides who it is, so there are no buttons to press. You can override it in ⋯. |
| **Live captions** | While someone talks, the audio so far goes to a fast transcription model about once a second and the caption grows. When they stop, `gpt-transcribe` makes the final pass. |
| **Cleans up speech** | Fillers, stutters and self-corrections are removed ("two, no, three pills" becomes "three pills"). Facts, doses and hedges never change. The original is one tap away. |
| **Local medicine names** | A curated cross-country table covers MX, US, JP, GB and IN, and the server enforces it on top of the model's output. The phone saves each match, so it works offline. |
| **Record in real time** | The record is matched against what was just said and shown as compact tiles above the mic. Alerts come first; a new or re-triggered alert flashes and the phone vibrates. Each tile opens a short explanation and the original entry. |
| **Editable profile** | On the home screen the patient can swipe any record row left to delete it (with undo). Every section has **Add**: type the entry in, or upload a photo of a document. Tesseract reads the photo on the phone and the medical passport's own rule-based reader (`../extractor`) finds allergies, medicines and conditions, each quoting its line. No AI model and no upload; the patient ticks what to keep. Documents show a thumbnail (the photo, or a drawn page) and open as a page. Medicines show the local name with the local flag. |
| **Record in the doctor's language** | The full record opens translated, color-coded by section, with a toggle back to the original. A translation is rejected if it comes back incomplete. |
| **Spoken translation** | `gpt-4o-mini-tts` reads each translation in order. The mic pauses while the phone speaks, so it never translates itself. |

## Run it on a phone

One command builds it, starts it locked with an access code, and prints a link and a QR code to scan:

```sh
npm run phone              # a free Cloudflare tunnel: HTTPS from any network (needs cloudflared: winget install Cloudflare.cloudflared)
npm run phone -- --lan     # same Wi-Fi, no tunnel: https://<laptop-IP>:5443 (accept the certificate warning)
```

Live translation needs `OPENAI_API_KEY`; the recorded demo (D) and private mode (P) don't.

The pieces, by hand. You need Node 22+ and `OPENAI_API_KEY` in the environment.

```sh
npm run dev      # http://localhost:5173, plus https://<LAN-IP>:5443 (self-signed) for phones on the same Wi-Fi
npm run demo     # production build + server
```

The mic needs HTTPS, so pick one:

1. **Same Wi-Fi:** open the `https://<laptop-IP>:5443` address printed at startup and accept the certificate warning.
2. **Tunnel** (most reliable at events): run `npx cloudflared tunnel --url http://localhost:5173`. Start the server with `ACCESS_CODE=something` and open the link once as `…/?code=something`. Without the code the API answers 401, so nobody else can spend your credits. The Tessera app's Medicines tab sends the same code in an `X-Access-Code` header.

In a loud room, switch to **Tap to talk** under ⋯. **⌨ Type** runs typed text through the same pipeline.

## Private mode (P)

Private mode is on by default. Press **P** to switch modes. The live record check runs in the phone’s browser on a compiled offline knowledge base (no model; see [the offline knowledge engine](#private-mode-record-check-the-offline-knowledge-engine)). Audio, translation and speech synthesis requests are sent to the machine serving the app, where local models handle them. Nothing falls back to the cloud: if a local model is missing, the line fails and says so. The server models total about 1.6 GB and require the laptop setup below.

| Step | Cloud | Private |
| --- | --- | --- |
| Speech to text | `gpt-transcribe` | Whisper small (464 MB, int8 at load) picks the language. Each language can have its own **speech pack**: Nepali uses a Whisper small fine-tuned on Nepali (240 MB int8), because the general model writes Nepali in Latin letters or as Hindi |
| Translation | `gpt-6-luna` | NLLB-200 distilled 600M (618 MB int8): one translation model for 200 languages, about half a second a line on the CPU. Medicine names are swapped for placeholders before translating and put back afterwards in the listener's local form, e.g. *albuterol (Asthalin)* |
| Medicine names | the model + the curated table | The curated table plus the patient's own list, matched by sound as well as spelling, so *glucofaje*, *एस्थालिन* and *アモチシシリン* still count |
| Record alerts | `gpt-6-luna` | The offline knowledge engine (`src/engine`): 2,783 RxNorm ingredients with WHO ATC classes, 8.6k brand and generic names in English, Spanish, Japanese and Nepali, and 17 sourced rules, in a 353 KB file. Any recorded allergy (ingredient or class), plus kidney function, AERD, asthma, heart failure, ulcer, pregnancy, anticoagulants and opioids. About 1 ms a line |
| Voice | `gpt-4o-mini-tts` | Piper, one 60–75 MB voice per language |
| Record translation | `gpt-6-luna` | NLLB, field by field |

Set up once (free; needs Python 3.10+; downloads the models into `.cache/`):

```sh
npm run local:setup        # or: npm run local:setup -- --langs es,en
```

For a Mac-only preview, run `npm run dev -- --localhost` and open the printed localhost URL. This mode binds to loopback and rejects requests from other origins.

The server starts the local models (`server/local/sidecar.py`, on 127.0.0.1 only) the first time P is pressed. They use an NVIDIA GPU when one is there, borrowing Ollama's CUDA libraries if it's installed, and run on the CPU otherwise. `LOCAL_TRANSLATOR=llm` sends translation to a local Ollama model instead (default `gemma3:4b`, 3.4 GB). It's slower, about 6 s a line, and worse from English into Nepali. Smaller models (Gemma 3 1B, Qwen3 1.7B) mistranslated medical lines ("penicillin antibiotic" came back as "penile lesions"), so the default uses a translation model, not a chat model.

Demo mode (D) is a recording either way: it makes no calls at all.

## How it works

```
phone mic ─► voice-activity detection (AudioWorklet) ─► utterance WAV ───────────────► /api/transcribe (gpt-transcribe,
         └─► snapshot every ~1 s while talking ─► /api/transcribe?fast (live caption)    primed with the patient's medicines)
                                                                                         │
                     ┌───────────────────────────────────────────────────────────────────┤
                     ▼                                                                   ▼
   /api/interpret (gpt-6-luna): language → speaker, cleanup,        /api/context (gpt-6-luna): which record items matter
   translation, drug spans; curated names enforced server-side      now; ids validated, local drug names enforced
                     │
                     ▼
   /api/tts (gpt-4o-mini-tts), spoken in order; the mic pauses while it plays
```

| Path | What |
| --- | --- |
| `server/index.mjs` | Express server and API routes, self-signed HTTPS, optional access code, record translation with validation |
| `server/prompts.mjs` | Interpreter, context and translation prompts and JSON schemas |
| `server/drugs.mjs` | Curated medicine names, matching, local-name enforcement |
| `src/lib/mic.ts` | Mic capture, voice-activity detection, live-caption snapshots, WAV encoding |
| `src/lib/duplex.ts`, `audioSession.ts`, `player.ts` | Mic pause while speaking; one shared audio session, unlocked by the first tap or key press |
| `src/lib/contextMerge.ts` | Merging record items; deciding which alert flashes |
| `src/lib/recordTranslation.ts` | Translated record: cache, merge, validation |
| `src/components/` | Home, Conversation (transcript, demo player), Stage, ContextTiles, Orb, sheets |
| `public/demo/` | The recorded demo runs (made with `scripts/build-demo.mjs`) |

Models can be overridden with `STT_MODEL`, `STT_FAST_MODEL`, `LLM_MODEL`, `CONTEXT_MODEL` and `TTS_MODEL`. `INTERPRET_EFFORT` sets the interpreting call's reasoning effort (default `none`, for speed). `CONTEXT_EFFORT` sets the record flagger's (default `low`: with none, `gpt-6-luna` missed a CT-dye allergy alert on `scripts/accuracy.mjs` that `gpt-4.1` caught; the flags arrive about a second later, and the translation never waits for them). From the end of speech to the translation takes about 2–3 s.

The defaults are `gpt-6-luna` (text) and `gpt-transcribe` (speech to text), OpenAI's replacements for gpt-4.1, gpt-4.1-mini and gpt-4o(-mini)-transcribe, which shut down in January–February 2027. On the scripted demo conversations (`npm run test:api`) they pass every check that gpt-4.1 did, at about $0.0003 per turn instead of $0.004. They're about 0.5–1 s slower per turn. For better translations at higher cost, set `LLM_MODEL=gpt-6.1-terra`. The server logs token counts per call (`[usage] …`), never content.

**Before January 6, 2027:** `gpt-4o-mini-tts` shuts down then. OpenAI's replacement, `gpt-realtime-2.1-mini`, only works through the Realtime API, not `/v1/audio/speech`, so spoken translation needs reworking by that date.

## Tests

```sh
npm test                                   # unit tests: drug names, merges, mic and player behavior, translation validation
npm run typecheck
node scripts/demo-check.mjs sofia          # plays demo mode headless and checks turns, captions, alerts and layout
node scripts/demo-regressions.mjs          # browser regressions with a mocked API (stop/restart, half-duplex, scrolling…)
node scripts/profile-check.mjs             # editable profile: swipe to delete, undo, scan a printed note, persistence
node scripts/focus-check.mjs sita --tandem # the Focus layout through a recorded demo
node scripts/tabs-check.mjs [--tandem]     # the four parts: card, documents (open, add), medicine converter, interpreter
npm run test:api -- sofia                  # live API: TTS-voiced lines → transcribe → interpret + context (paid)
npm run test:accuracy                      # accuracy on 16 new lines across the 3 patients (paid, a few cents)
node scripts/demo-check.mjs sita --stall   # demo failsafe: the script fetch fails once and two clips hang forever
npm run test:e2e -- sofia                  # headless Chrome with a fake mic feeding the real pipeline (paid)
npm run test:e2e -- sita --private         # the same in private mode (free); start the server with OPENAI_API_KEY= to prove no cloud call
npm run test:accuracy -- --private         # accuracy in private mode; add --holdout for the lines it was never tuned on
```

After changing prompts or the drug table, re-record the demo with `node --experimental-strip-types scripts/build-demo.mjs`.

## Accuracy

`npm run test:accuracy` (`scripts/accuracy.mjs`) voices 16 sentences with TTS. None of them are from the demo scripts; they are new lines for the three patients, in Spanish, English, Japanese and Nepali. Each one runs through the same pipeline the phone uses, and the script checks it against what a correct answer must contain.

Results from 2026-11-16, two runs, with `gpt-4.1` choosing the record items:

| Measure | Result |
| --- | --- |
| Transcription character error rate | 1.6–2.2% overall (Spanish 0%, Japanese 0%, English 1.8%, Nepali 3–6%) |
| Speaker told apart by language alone | 16/16 |
| Medicines recognized (brand or generic) | 11/11 |
| Required record alerts raised (penicillin, NSAIDs with kidney disease or AERD, contrast dye) | 5/5 |
| Lines that should raise no alert (thanks, a chest X-ray) that raised none | 4/4 |
| Key terms kept in the translation (local medicine names, the symptom) | 22/22 |
| End of speech to translation | median 1.8–2.0 s, 90th percentile 2.7–2.9 s |

With `gpt-4.1-mini` choosing the record items (the previous default), every score was the same except false alarms. Two or three of the four quiet lines raised alerts: Sita's "thank you" and her chest X-ray both raised her NSAID allergy. That is why the context model is now `gpt-4.1`; it runs beside the interpreter call, so it adds no wait.

Two caveats:
- The set is small and the voices are synthetic, so treat these as a regression check, not a clinical validation.
- The last prompt change (judge only the latest line; thanks and greetings raise nothing) was checked with `npm run test:api` for Sita and Sofía. A full accuracy rerun after it is still to do.

### Private mode

The same 16 lines through the private models (`npm run test:accuracy -- --private`, 2026-11-17, Whisper small, NLLB-200 600M, rules), and 9 lines written afterwards and never tuned on (`--holdout`, voiced by the local Piper voices because the OpenAI account was out of credit):

| Measure | 16 lines | 9 held-out lines |
| --- | --- | --- |
| Transcription character error rate | 6.6% (Spanish 3%, English 6%, Japanese 6%, Nepali 10%) | 4.1% (Nepali 15%) |
| Speaker told apart | 16/16 | 9/9 |
| Medicines recognized | 11/11 | 3/4 on the blind run, 4/4 after one fix |
| Required record alerts | 5/5 | 4/4 |
| Quiet lines with no alert | 4/4 | 4/4 |
| Key terms kept in the translation | 22/22 | 6/9 on the blind run, 7/9 after the fixes |
| End of speech to translation | median 0.8 s, 90th percentile 0.9 s | median 0.7 s |

Read the first column with care: private mode was built against those 16 lines, and two fixes target what they exposed. One is a short Nepali glossary ("दम" is asthma, which NLLB reads as breath). The other is reading "दाइ" (brother) as "डाइ" (dye) right after "scan". The held-out column is the honest number. The blind run's misses were "contrast" left untranslated and *फ्लेक्सन* not matched to Flexon, both general bugs fixed since, plus two Nepali lines whose words were misheard ("ढाड", back, became something else; "इन्हेलर" became "इनेलर"). Nepali speech is where private mode is weakest. In the browser run, two of Sita's three spoken lines came out with a wrong word ("stomach" for back) or a wrong meaning, although every alert still fired. The cloud translations read better throughout. The private ones are plainer and sometimes literal ("dos hinchas" for two puffs).

## Private mode's record check: the offline knowledge engine

No language model runs in a conversation. The work is split by when it can be done:

```
 development (laptop, network)          profile creation (phone, once per record change)     every line (phone, ~1 ms)
 ─────────────────────────────          ──────────────────────────────────────────────     ─────────────────────────
 RxNorm ingredients + brands  ─┐        record row ──► concepts                              transcript ──► tokens (folded: accents,
 WHO ATC classes (RxClass)    ─┤         "Aspirin and NSAIDs (…)" ─► group nsaid               sounds, scripts) ──► drug lexicon,
 COFEPRIS 2025 registrations  ─┼─► kb.json  "Flexon" ─► ibuprofen + acetaminophen ─► nsaid    procedures, symptoms, conditions,
 curated table, clinical layer ─┘ (353 KB) "ERC 3b", "TFGe 44 L" ─► renal-impairment          labs, section questions
 (knowledge/src/clinical.mjs)                                                               ──► intent (planned, avoided, past,
                                                                                               someone else's, allergy report)
                                                                                            ──► join with the compiled profile
                                                                                            ──► cards (alert / relevant)
```

- **Alerts come from two joins only.** (1) The line exposes the patient to an ingredient, or a member of a drug group, recorded as an allergy. (2) The line exposes the patient to a group that a rule ties to a condition, lab or medicine on the record: non-aspirin NSAIDs or iodinated contrast with reduced kidney function, NSAIDs with AERD, non-selective beta-blockers with asthma, NSAIDs or pioglitazone with heart failure, NSAIDs with an ulcer or an anticoagulant, ACE inhibitors or ARBs in pregnancy, opioids with benzodiazepines, gadolinium with reduced kidney function. Each rule cites its label or guideline, and each card names the RxCUI or ATC code it matched.
- **It scales by data, not code.** A brand the demo has never heard of (Dolobid, Zosyn, Excedrin, a 2025 COFEPRIS brand) resolves to its ingredients and ATC classes, so an existing allergy or rule covers it. A new drug class is one ATC prefix; a new risk is one row in `RULES`.
- **Intent decides the level.** A proposed, current or asked-about exposure ("have you ever taken amoxicillin?") alerts. An avoided one ("no ibuprofen or aspirin", "instead of Keflex", "without contrast"), past use ("in 2019 amoxicillin made my throat swell"), someone else's medicine ("mi hijo está tomando amoxicilina", "मेरी बहिनी…") or the patient stating an allergy shows the card without flashing.
- **Relevant cards** are the patient's own medicines however they're said (*glucofaje*, *फ्लेक्सन*); conditions and labs talked about ("your A1c", "mis riñones ya no filtran bien"); symptoms that point at recorded history, with the medicine that treats it ("chest tightness" brings up asthma and the Ventolin inhaler; "palpitations" brings up atrial fibrillation); and **whole-section questions**: "What medicines do you take?", "Any other allergies?", "Any medical conditions?", "Ever been in hospital or had surgery?" bring up that whole part of the record.

Rebuild the knowledge base (needs the network once):

```sh
python3 scripts/fetch-atc.py && python3 scripts/fetch-brands.py    # NLM RxNav: ATC classes, RxNorm brands → .cache/kb
node --experimental-strip-types scripts/build-kb.mjs               # → knowledge/kb.json
node scripts/build-native-context.mjs                              # → the iOS JavaScriptCore bundle
```

### How well it does

`node --experimental-strip-types --no-warnings scripts/evaluate-holdout.mjs all --verbose` scores transcripts (text, no audio). The blind sets were written by separate agents from the product spec and the records only, without seeing the engine code.

| Set | Old private engine (ef3149d) | New engine, first and only blind run | After fixes (no longer blind) |
| --- | --- | --- | --- |
| Blind set 1 (173 lines, 7 patients) | 60/173 lines; required alerts 40/104 | 132/173; alerts 103/104; 44 extra alerts | 164/173; alerts 104/104; 6 extra |
| Blind set 2 (134 lines, 6 new US–Mexico patients, written after the set-1 fixes) | 42/134; alerts 12/76 | 105/134; alerts 66/76; 11 extra alerts | 127/134; alerts 75/76; 2 extra |

Blind set 2's first run is the honest number for this engine: **87% of required alerts and no false alarm on quiet lines.** Its misses were mostly Mexican brands absent from RxNorm (Dolo-Neurobión, Benzetacil, Buscapina Compositum, Conmel) and single-ingredient allergies that clinicians treat as class-wide (lisinopril → enalapril). Both are fixed since (a hand-entered list of common Mexican brands standing in for the COFEPRIS registry; class-wide penicillin and ACE-inhibitor allergies), so the last column is no longer blind.

An independent code audit then probed the engine adversarially. What it found and what changed: ordinary words near a drug name raised alerts ("translate" ~ Trandate, "contracted" ~ contrast), so near-spelling matching now skips 5,478 dictionary words and their inflections and "in contrast to" is not contrast; a negation or a year elsewhere in a sentence downgraded real plans ("stop the warfarin and start ibuprofen", "amoxicillin 2000 mg", "follow up in 2027"), so negation must govern the drug directly and only past years count; a relative named anywhere hid the patient's own medicine ("ask your wife to help you take the naproxen"); some ATC groups held non-members (trimethoprim, lofexidine, tazobactam); and evidence cited the wrong ingredient of a combination. Each reproduction is now correct, with no score lost on any set. Spanish everyday words have no deny list yet. Patient-stated allergies now show as cards, not alerts, so two voiced accuracy lines that expected an alert no longer get one; this is by design.

Numbers measured on a Mac: a line takes 1.3 ms median (3 ms at the 95th percentile) in Node, and 8 ms median in JavaScriptCore through the native app's own `RecordCheck.swift`. Compiling a profile takes under a millisecond. Not yet measured on an iPhone.

What it still misses: paraphrases with no named concept ("my blood went acidic and I got admitted"), documents named indirectly ("a letter from my allergist"), and anything outside the knowledge base's languages. Its rules are demo rules without clinical review.

## Limits

- Drug equivalents outside the curated table are AI suggestions and are labeled that way.
- Document scanning downloads Tesseract's engine and English language data from a CDN the first time; scan once online before an offline demo.
- `scripts/demo-regressions.mjs`'s scroll check is timing-sensitive and occasionally fails on a slow machine; rerun it.
- In cloud mode the demo record is sent to the model to find context and to translate. A real version needs consent, data minimization and a BAA-covered provider, or private mode.
- The record check's 17 rules and drug groups are demo rules written from cited labels and guidelines; none has had clinical review. Alerts are for a clinician to look at, never a decision.
- Private mode evaluates live record alerts in the browser. Live transcription, translation, spoken playback and full-record translation still depend on the local model server. The English–Spanish speech pipeline has been exercised with local models on macOS. Physical iPhone performance remains unmeasured.
- Record tiles are AI summaries of the patient's own record. Each tile links back to its source entry.
- Not yet tested on a physical iPhone or Android. On iOS the mic is released during playback, and audio is unlocked on the first tap.

### Native English–Spanish prototype

Open `TandemPrivate.swiftpm` in Xcode with the iOS 26 SDK and select an iPhone signing team. Install both language packs in Apple Translate. Select the speaker, record or type their words, and translate. A missing on-device speech recognizer or translation pack reports an error. The native screen can read the translation aloud.

Use **Open patient record** with a JSON export in the interpreter persona format. The native app keeps the selected record in memory. It runs the same knowledge engine in JavaScriptCore (`Resources/context.cjs`, built by `node scripts/build-native-context.mjs`) before translation. The native speech and translation paths require the corresponding Apple on-device language resources.

### Semantic retrieval (paraphrases)

After the knowledge engine, a bilingual MedlinePlus topic index with quantized term embeddings from multilingual MiniLM compares the line with the record's condition names, for paraphrases the engine can't name. It only ever adds relevant cards; it never raises an alert. It costs about 4.4 MB of the 4.8 MB iOS bundle and, measured, adds one correct line on each of the blind and confirmation sets.

Run `node scripts/build-native-context.mjs` to rebuild the shared JavaScriptCore and server bundle. Run `python3 scripts/build-knowledge-db.py <new-file.sqlite>` to materialize the offline tables with source identifiers. For the optional web sentence encoder, run `python3 scripts/install-encoder.py`, rebuild the web app, and choose Extended in the private matching settings. Its approximately 151 MiB of local assets are loaded on demand. The default compact mode uses the bundled assets.

Run `node scripts/evaluate-private-context.mjs` and repeat with `--confirmation` for the two bilingual synthetic suites. For the Extended browser run, use `node scripts/evaluate-encoder-browser.mjs` with a running local preview and Chrome. Both runners accept `--confirmation`.

Model attribution: the compact term vectors and optional ONNX encoder derive from sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2, distributed as Xenova/paraphrase-multilingual-MiniLM-L12-v2 at revision `2c4055b12046f11709e9df2c122e59ffbdc2f900` under Apache-2.0. See `knowledge/embedding-LICENSE.txt`. Topic data comes from the National Library of Medicine's bilingual MedlinePlus health-topic XML.

For development-time extraction, `scripts/stage-label-rules.py` accepts an openFDA label export and proposed relationships. It validates the ingredient identifier, product substance and verbatim evidence before creating review candidates. Clinical approval remains external to that script.
