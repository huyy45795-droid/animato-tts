
const $ = id => document.getElementById(id);

const state = {
  key: localStorage.getItem('vf_key') || '',
  voices: [],
  scripts: JSON.parse(localStorage.getItem('vf_scripts') || '[]'),
  recordings: JSON.parse(localStorage.getItem('vf_recordings') || '[]')
};

$('apiKey').value = state.key;

function msg(t) {
  $('message').textContent = t;
}

// API CONNECTION
function api(path, body) {
  return fetch(
    'https://voiceforge-api.huyy45795.workers.dev/api' + path,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-elevenlabs-key': state.key
      },
      body: body ? JSON.stringify(body) : undefined
    }
  ).then(async r => {
    let ct = r.headers.get('content-type') || '';

    if (!r.ok) {
      let d = ct.includes('json')
        ? await r.json()
        : { error: await r.text() };

      throw Error(d.error || d.detail || `Request failed (${r.status})`);
    }

    return ct.includes('application/json')
      ? r.json()
      : r.arrayBuffer();
  });
}

// TAB NAVIGATION
document.querySelectorAll('.tab').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('.tab, .page').forEach(x => {
      x.classList.remove('active');
    });

    b.classList.add('active');
    $(b.dataset.tab).classList.add('active');

    if (b.dataset.tab === 'scripts') renderScripts();
    if (b.dataset.tab === 'recordings') renderRecordings();
  };
});

// SCRIPT STATISTICS
function stats() {
  let t = $('script').value;
  let words = t.trim() ? t.trim().split(/\s+/).length : 0;
  let model = $('model').value;

  $('charCount').textContent =
    t.length.toLocaleString() + ' characters';

  $('wordCount').textContent =
    words.toLocaleString() + ' words';

  $('creditCount').textContent =
    '≈ ' + Math.round(
      t.length * (model === 'eleven_flash_v2_5' ? 0.5 : 1)
    ).toLocaleString() + ' credits';
}

$('script').oninput = stats;
$('model').onchange = stats;

['stability', 'style', 'speed'].forEach(id => {
  $(id).oninput = () => {
    $(id + 'Out').textContent =
      id === 'speed'
        ? ($(id).value / 100).toFixed(1) + '×'
        : $(id).value + '%';
  };
});

// SAVE API KEY
$('saveKey').onclick = () => {
  state.key = $('apiKey').value.trim();

  localStorage.setItem('vf_key', state.key);

  $('keyMessage').textContent = state.key
    ? 'API key saved on this iPhone.'
    : 'API key cleared.';
};

// CHECK ELEVENLABS CREDITS
$('checkKey').onclick = async () => {
  try {
    let d = await api('/subscription');

    $('keyMessage').textContent =
      `Key works. ${Number(d.character_count || 0).toLocaleString()} of ${Number(d.character_limit || 0).toLocaleString()} credits used.`;

  } catch (e) {
    $('keyMessage').textContent = e.message;
  }
};

// LOAD VOICES
$('loadVoices').onclick = async () => {
  if (!state.key) {
    return msg('Add and save your API key in Settings first.');
  }

  try {
    msg('Loading voices…');

    let d = await api('/voices');

    state.voices = d.voices || [];

    $('voice').innerHTML =
      '<option value="">Choose a voice</option>' +
      state.voices.map(v =>
        `<option value="${esc(v.voice_id)}">${esc(v.name || v.voice_id)}${v.category ? ' · ' + esc(v.category) : ''}</option>`
      ).join('');

    msg(`${state.voices.length} voices loaded.`);

  } catch (e) {
    msg(e.message);
  }
};

$('voice').onchange = () => {
  $('selectedVoice').textContent =
    $('voice').selectedOptions[0]?.textContent || 'No voice selected';
};

// GENERATE AUDIO
$('generate').onclick = async () => {
  let text = $('script').value.trim();
  let voice = $('voice').value;

  if (!state.key) return msg('Add your ElevenLabs API key in Settings first.');
  if (!text) return msg('Paste or type a script first.');
  if (!voice) return msg('Choose a voice first.');

  let chunks = splitText(text, 4000);
  let parts = [];

  try {
    $('generate').disabled = true;

    for (let i = 0; i < chunks.length; i++) {
      msg(`Generating part ${i + 1} of ${chunks.length}… Keep this page open.`);

      let pcm = await api('/speech', {
        text: chunks[i],
        voice_id: voice,
        model_id: $('model').value,
        voice_settings: {
          stability: +$('stability').value / 100,
          similarity_boost: 0.75,
          style: +$('style').value / 100,
          use_speaker_boost: true,
          speed: +$('speed').value / 100
        }
      });

      parts.push(new Uint8Array(pcm));
    }

    let wav = pcmToWav(concat(parts));
    let blob = new Blob([wav], { type: 'audio/wav' });
    let url = URL.createObjectURL(blob);

    let title =
      $('scriptTitle').value.trim() || 'VoiceForge narration';

    let rec = {
      id: Date.now(),
      title,
      created: new Date().toLocaleString(),
      data: await blobToBase64(blob)
    };

    state.recordings.unshift(rec);

    localStorage.setItem(
      'vf_recordings',
      JSON.stringify(state.recordings)
    );

    $('currentAudio').innerHTML = `
      <div class="audio-card">
        <b>${esc(title)}</b>
        <audio controls src="${url}"></audio>
        <a
          class="primary"
          style="display:inline-block;text-decoration:none;padding:11px 14px;border-radius:10px"
          download="${safe(title)}.wav"
          href="${url}"
        >
          Download WAV
        </a>
      </div>
    `;

    msg('Audio generated and saved in Recordings.');

  } catch (e) {
    msg('Generation stopped: ' + e.message);

  } finally {
    $('generate').disabled = false;
  }
};

// NEW SCRIPT
$('newScript').onclick = () => {
  $('scriptTitle').value = '';
  $('script').value = '';

  stats();
  msg('New script ready.');
};

// SAVE SCRIPT
$('saveScript').onclick = () => {
  let text = $('script').value.trim();
  let title = $('scriptTitle').value.trim() || 'Untitled script';

  if (!text) {
    return msg('Write or paste a script before saving.');
  }

  let old = state.scripts.findIndex(x => x.title === title);

  let item = {
    title,
    text,
    updated: new Date().toLocaleString()
  };

  if (old >= 0) {
    state.scripts[old] = item;
  } else {
    state.scripts.unshift(item);
  }

  localStorage.setItem('vf_scripts', JSON.stringify(state.scripts));

  msg('Script saved on this iPhone.');
};

// SPLIT LONG TEXT
function splitText(s, n) {
  let out = [];

  while (s.length > n) {
    let cut = s.lastIndexOf('\n', n);

    if (cut < n * 0.55) {
      cut = s.lastIndexOf(' ', n);
    }

    if (cut < n * 0.55) {
      cut = n;
    }

    out.push(s.slice(0, cut).trim());
    s = s.slice(cut).trim();
  }

  if (s) out.push(s);

  return out;
}

// COMBINE AUDIO PARTS
function concat(arr) {
  let n = arr.reduce((a, b) => a + b.length, 0);
  let o = new Uint8Array(n);
  let p = 0;

  arr.forEach(a => {
    o.set(a, p);
    p += a.length;
  });

  return o;
}

// CONVERT PCM TO WAV
function pcmToWav(pcm) {
  let b = new ArrayBuffer(44 + pcm.length);
  let v = new DataView(b);

  const str = (o, s) => {
    for (let i = 0; i < s.length; i++) {
      v.setUint8(o + i, s.charCodeAt(i));
    }
  };

  str(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 24000, true);
  v.setUint32(28, 48000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, pcm.length, true);

  new Uint8Array(b, 44).set(pcm);

  return b;
}

// SAVE AUDIO AS BASE64
function blobToBase64(blob) {
  return new Promise((res, rej) => {
    let r = new FileReader();

    r.onload = () => res(r.result);
    r.onerror = rej;

    r.readAsDataURL(blob);
  });
}

// HTML SAFETY HELPERS
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function safe(s) {
  return s.replace(/[^a-z0-9-_ ]/gi, '').slice(0, 60) || 'narration';
}

// INITIALIZE
$('script').value = '';
stats();

// SAVED SCRIPTS
function renderScripts() {
  $('scriptList').className =
    'items' + (state.scripts.length ? '' : ' empty');

  $('scriptList').innerHTML = state.scripts.length
    ? state.scripts.map((s, i) => `
        <div class="item">
          <b>${esc(s.title)}</b>
          <small>${s.text.length} characters</small>
          <br>
          <button class="ghost" onclick="loadScript(${i})">Open</button>
          <button class="ghost" onclick="deleteScript(${i})">Delete</button>
        </div>
      `).join('')
    : 'No saved scripts yet.';
}

window.loadScript = i => {
  $('scriptTitle').value = state.scripts[i].title;
  $('script').value = state.scripts[i].text;

  stats();

  document.querySelector('[data-tab="studio"]').click();
};

window.deleteScript = i => {
  state.scripts.splice(i, 1);

  localStorage.setItem('vf_scripts', JSON.stringify(state.scripts));

  renderScripts();
};

// RECORDINGS
function renderRecordings() {
  $('recordingList').className =
    'items' + (state.recordings.length ? '' : ' empty');

  $('recordingList').innerHTML = state.recordings.length
    ? state.recordings.map((r, i) => `
        <div class="item">
          <b>${esc(r.title)}</b>
          <small>${esc(r.created)}</small>
          <br>
          <button class="ghost" onclick="playRecording(${i})">Play / Download</button>
          <button class="ghost" onclick="deleteRecording(${i})">Delete</button>
          <div id="rec${i}"></div>
        </div>
      `).join('')
    : 'No recordings yet.';
}

window.playRecording = i => {
  let r = state.recordings[i];

  let a = document.createElement('audio');
  a.controls = true;
  a.src = r.data;

  let link = document.createElement('a');
  link.href = r.data;
  link.download = safe(r.title) + '.wav';
  link.textContent = ' Download WAV';

  $('rec' + i).replaceChildren(a, link);
};

window.deleteRecording = i => {
  state.recordings.splice(i, 1);

  localStorage.setItem(
    'vf_recordings',
    JSON.stringify(state.recordings)
  );

  renderRecordings();
};

// SERVICE WORKER
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js');
  });
}
