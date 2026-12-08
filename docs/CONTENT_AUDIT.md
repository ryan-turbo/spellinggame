# Vocabulary content review

## Scope and limits

The 494 original entries were visually reviewed using contact sheets. One identical `stomach` entry in PU3 Unit 3 was removed: 493 entries remain across 28 units. Verified original artwork is retained. Eleven missing or unverified pictures now use explicitly labelled supplementary generated illustrations; these are not original textbook artwork. A file's name is not reliable evidence of its contents.

## Confirmed PU1 image mappings

| Word | Existing image containing the correct illustration |
| --- | --- |
| park | lorry.png |
| motorbike | park.png |
| flower | motorbike.png |
| garden | car.png |
| bus | flower.png |
| bus stop | garden.png |
| train | bus.png |
| tree | bus_stop.png |
| beach | fish.png |
| boat | beach.png |
| shell | boat.png |

Do not regenerate these mappings from the word alone. Existing filenames are retained to avoid changing unrelated references.

## Supplementary illustrations

The entries window, nose, chocolate, lemonade, meatballs, beans, car, lorry, swim, fish and rice use reviewed transparent cartoon illustrations in web/public/images/generated/. Each entry has image_source: generated. Flashcards label these as Supplementary illustration. Full generation prompts and file hashes are recorded in docs/generated-assets.json. WordPicture falls back to the definition when an image fails, without preserving a hidden image state for the next word. All 493 entries now reference an available picture.

## Audio

495 local MP3 files were checked in the browser for readable metadata and positive duration; all passed. This is a loading/decode check, not a listening review of every pronunciation. Phrase spelling and case are resolved against the audio filename manifest. `suitcase` now uses a supplementary British English synthesized WAV (macOS Daniel voice), documented in web/public/audio/generated-audio.json; it is not an original textbook recording. All entries resolve to local audio. Browser speech synthesis remains a runtime fallback if an audio file fails.

## Repeatable checks

Run `npm run audit:vocab` from web/ to check keys, required vocabulary fields, duplicate words within a unit, picture paths and image flags. Text-only entries and speech fallbacks are reported separately from errors. Run `npm test` for learning evidence, review isolation, naming and persistence checks.

## Learning evidence

A round is practice, not unit mastery. Each word gets one final outcome per round. A single successful attempt is insufficient: secure words require at least 3 attempts and 80% independent accuracy. Flashcard marks remain an explicit manual indication. New unit-specific evidence takes priority; legacy word-level records are retained for compatibility and cannot be retrospectively classified by hints. Review attempts update the original unit's word evidence but never overwrite its challenge best score.

## Phonetic display

The old heuristic syllable splitter produced empty or guessed IPA fragments (for example yellow). Input now groups phrases by their original words and presents the complete phonetic string from the vocabulary. No inferred syllable pronunciation is shown.
