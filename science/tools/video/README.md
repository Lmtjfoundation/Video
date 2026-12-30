# How the videos are made

Each scene is drawn on a canvas from time alone (`scenes/<course>/mNN.js`), using the drawing kit in `public/js/stage.js`. The Explore activities use the same kit. The people and animals were made in Canva and are in `public/media/cast/`.

1. `audio.mjs <course> <audio-folder>` speaks the lesson text with the Kokoro-82M voice model (Apache-2.0). Set `KIT_DIR` to a folder that holds `model_quantized.onnx`, `vocab.json` and the voice files, with the npm packages `onnxruntime-node` and `phonemizer` installed. `music.mjs` makes the background music in code.
2. `render.mjs <course> <audio-folder> [m01,m02]` draws each frame in a headless browser and writes the MP4, posters, captions and the points where the video stops for a question.
3. `sheet.mjs` makes a contact sheet for checking scenes by eye.

Rendering needs Playwright, ffmpeg and the narration files, which are not in the repository. Running the site needs none of them.
