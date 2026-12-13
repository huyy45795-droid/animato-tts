VOICEFORGE PWA — iPhone-only setup

WHAT THIS IS
A browser-based version of the main VoiceForge workflow: paste a script, choose an ElevenLabs voice/model, adjust stability/style/speed, generate WAV audio, and save scripts/recordings in the browser on this iPhone.

IMPORTANT
This is not an App Store app and cannot compile the original Swift files. It installs to the iPhone Home Screen as a web app. The included Cloudflare Worker is a small HTTPS proxy to ElevenLabs. The API key is kept in this browser's local storage and sent to the Worker per request; the Worker does not store it. Do not use on a shared/public device. This is a starter build and needs deployment/testing.

DEPLOYMENT OVERVIEW (can be done from iPhone)
1. Create a free Cloudflare account.
2. Create a GitHub repository and upload the contents of this ZIP.
3. In Cloudflare, create a Pages project connected to that GitHub repo:
   - Build command: leave blank
   - Build output directory: public
   - Root directory: /
4. Create a Cloudflare Worker named voiceforge-api. Paste worker/index.js into its editor and deploy.
5. In the Pages project, add a Functions route or configure a Pages Function proxy so /api/* forwards to the Worker URL. Easiest reliable setup: edit public/app.js and change fetch('/api'+path...) to fetch('https://YOUR-WORKER.workers.dev/api'+path...), and change the Worker CORS origin from * to your Pages domain once known.
6. Redeploy Pages after editing.
7. Open your Pages URL in Safari on iPhone. Tap Share > Add to Home Screen > Add.
8. Open VoiceForge from the Home Screen. Go to Settings, paste your ElevenLabs API key, save, then return to Studio and tap Load voices.

SECURITY
Never publish your API key in GitHub or source files. Only paste it into the app's Settings field on your own iPhone. For production use, restrict Worker CORS to your Pages domain and consider adding rate limiting/authentication to the Worker.

KNOWN STARTER LIMITATIONS
- Voice list currently loads the first page only.
- Long scripts are split into 4,000-character requests; completed earlier parts are not automatically stitched if a later part fails.
- Recordings are stored in browser local storage as data URLs; large recordings can fill browser storage. Download important WAV files to Files.
- Scripts are saved locally in this browser. Export/download recordings you want to keep.
- This is a starter conversion, not a tested release. Test with a short script first.
