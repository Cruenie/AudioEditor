// src/main.js
import { AudioGraphManager } from './AudioGraphManager.js';
import { PresetManager } from './PresetManager.js';
import { AudioExporter } from './AudioExporter.js';

const audioApp = new AudioGraphManager();

// DOM References
const elAudioUpload = document.getElementById('audio-upload');
const elFileName = document.getElementById('file-name');
const elBtnPlay = document.getElementById('btn-play');
const elBtnStop = document.getElementById('btn-stop');

const elHpCutoff = document.getElementById('hp-cutoff');
const elLpCutoff = document.getElementById('lp-cutoff');
const elHpVal = document.getElementById('hp-val');
const elLpVal = document.getElementById('lp-val');

const elNoiseType = document.getElementById('noise-type');
const elNoiseVolume = document.getElementById('noise-volume');
const elNoiseVal = document.getElementById('noise-val');

const elPresetUpload = document.getElementById('preset-upload');
const elBtnExportPreset = document.getElementById('btn-export-preset');

// dB boosting and EQ
const elInputGain = document.getElementById('input-gain');
const elGainVal = document.getElementById('gain-val');
const elLowShelf = document.getElementById('low-shelf');
const elLowShelfVal = document.getElementById('low-shelf-val');
const elHighShelf = document.getElementById('high-shelf');
const elHighShelfVal = document.getElementById('high-shelf-val');

// Export
const elBtnExportAudio = document.getElementById('btn-export-audio');

// Enable Export button when audio file is loaded
elAudioUpload.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  elFileName.textContent = file.name;
  const arrayBuffer = await file.arrayBuffer();
  
  await audioApp.loadAudioFile(arrayBuffer);
  
  elBtnPlay.disabled = false;
  elBtnStop.disabled = false;
  elBtnExportAudio.disabled = false; // Enable audio export
});

// Render and export handler
elBtnExportAudio.addEventListener('click', async () => {
  if (!audioApp.audioBuffer) return;

  const originalText = elBtnExportAudio.textContent;
  elBtnExportAudio.textContent = "⏳ Rendering...";
  elBtnExportAudio.disabled = true;

  // Gather current DSP parameters
  const currentSettings = {
    inputGainDb: parseFloat(document.getElementById('input-gain').value),
    highpassCutoff: parseFloat(document.getElementById('hp-cutoff').value),
    lowpassCutoff: parseFloat(document.getElementById('lp-cutoff').value),
    lowShelfGainDb: parseFloat(document.getElementById('low-shelf').value),
    highShelfGainDb: parseFloat(document.getElementById('high-shelf').value),
    noiseType: document.getElementById('noise-type').value,
    noiseVolume: parseFloat(document.getElementById('noise-volume').value)
  };

  const originalFileName = elFileName.textContent.replace(/\.[^/.]+$/, "");
  const exportFileName = `${originalFileName}_filtered.wav`;

  try {
    await AudioExporter.renderAndDownload(audioApp.audioBuffer, currentSettings, exportFileName);
  } catch (err) {
    alert("Export failed: " + err.message);
  } finally {
    elBtnExportAudio.textContent = originalText;
    elBtnExportAudio.disabled = false;
  }
});

// Input Trim Slider (-20 dB to +20 dB)
elInputGain.addEventListener('input', (e) => {
  const db = parseFloat(e.target.value);
  elGainVal.textContent = db > 0 ? `+${db}` : db;
  audioApp.setInputGainDb(db);
});

// Low Shelf Curve (-24 dB to +12 dB)
elLowShelf.addEventListener('input', (e) => {
  const db = parseFloat(e.target.value);
  elLowShelfVal.textContent = db > 0 ? `+${db}` : db;
  audioApp.updateShelfGain('low', db);
});

// High Shelf Curve (-24 dB to +12 dB)
elHighShelf.addEventListener('input', (e) => {
  const db = parseFloat(e.target.value);
  elHighShelfVal.textContent = db > 0 ? `+${db}` : db;
  audioApp.updateShelfGain('high', db);
});

// --- 1. Audio Loading & Playback Controls ---
elAudioUpload.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  elFileName.textContent = file.name;
  const arrayBuffer = await file.arrayBuffer();
  
  await audioApp.loadAudioFile(arrayBuffer);
  
  elBtnPlay.disabled = false;
  elBtnStop.disabled = false;
});

elBtnPlay.addEventListener('click', async () => {
  await audioApp.play();
});

elBtnStop.addEventListener('click', () => {
  audioApp.stop();
});

// --- 2. Realtime EQ Parameters ---
elHpCutoff.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  elHpVal.textContent = val;
  audioApp.updateFilterFrequency('highpass', val);
});

elLpCutoff.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  elLpVal.textContent = val;
  audioApp.updateFilterFrequency('lowpass', val);
});

// --- 3. Custom Noise Parameters ---
elNoiseVolume.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  elNoiseVal.textContent = Math.round(val * 200);
  audioApp.updateNoiseLevel(val);
});

elNoiseType.addEventListener('change', (e) => {
  audioApp.changeNoiseType(e.target.value);
});

// --- Preset Import / Export Handlers ---

elBtnExportPreset.addEventListener('click', () => {
  // Capture ALL current UI state values
  const currentSettings = {
    inputGainDb: parseFloat(document.getElementById('input-gain').value),
    highpassCutoff: parseFloat(document.getElementById('hp-cutoff').value),
    lowpassCutoff: parseFloat(document.getElementById('lp-cutoff').value),
    lowShelfGainDb: parseFloat(document.getElementById('low-shelf').value),
    highShelfGainDb: parseFloat(document.getElementById('high-shelf').value),
    noiseType: document.getElementById('noise-type').value,
    noiseVolume: parseFloat(document.getElementById('noise-volume').value)
  };

  const presetName = prompt("Name your filter preset:", "Custom Filter Preset") || "Custom Preset";
  PresetManager.exportPreset(presetName, currentSettings);
});

elPresetUpload.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const settings = await PresetManager.importPreset(file);

    // 1. Restore Input Gain
    if (settings.inputGainDb !== undefined) {
      const el = document.getElementById('input-gain');
      el.value = settings.inputGainDb;
      document.getElementById('gain-val').textContent = settings.inputGainDb > 0 ? `+${settings.inputGainDb}` : settings.inputGainDb;
      audioApp.setInputGainDb(settings.inputGainDb);
    }

    // 2. Restore Highpass Cutoff
    if (settings.highpassCutoff !== undefined) {
      const el = document.getElementById('hp-cutoff');
      el.value = settings.highpassCutoff;
      document.getElementById('hp-val').textContent = settings.highpassCutoff;
      audioApp.updateFilterFrequency('highpass', settings.highpassCutoff);
    }

    // 3. Restore Lowpass Cutoff
    if (settings.lowpassCutoff !== undefined) {
      const el = document.getElementById('lp-cutoff');
      el.value = settings.lowpassCutoff;
      document.getElementById('lp-val').textContent = settings.lowpassCutoff;
      audioApp.updateFilterFrequency('lowpass', settings.lowpassCutoff);
    }

    // 4. Restore Low Shelf (Bass)
    if (settings.lowShelfGainDb !== undefined) {
      const el = document.getElementById('low-shelf');
      el.value = settings.lowShelfGainDb;
      document.getElementById('low-shelf-val').textContent = settings.lowShelfGainDb > 0 ? `+${settings.lowShelfGainDb}` : settings.lowShelfGainDb;
      audioApp.updateShelfGain('low', settings.lowShelfGainDb);
    }

    // 5. Restore High Shelf (Treble)
    if (settings.highShelfGainDb !== undefined) {
      const el = document.getElementById('high-shelf');
      el.value = settings.highShelfGainDb;
      document.getElementById('high-shelf-val').textContent = settings.highShelfGainDb > 0 ? `+${settings.highShelfGainDb}` : settings.highShelfGainDb;
      audioApp.updateShelfGain('high', settings.highShelfGainDb);
    }

    // 6. Restore Custom Noise
    if (settings.noiseType) {
      document.getElementById('noise-type').value = settings.noiseType;
      audioApp.changeNoiseType(settings.noiseType);
    }

    if (settings.noiseVolume !== undefined) {
      const el = document.getElementById('noise-volume');
      el.value = settings.noiseVolume;
      document.getElementById('noise-val').textContent = Math.round(settings.noiseVolume * 200);
      audioApp.updateNoiseLevel(settings.noiseVolume);
    }

  } catch (err) {
    alert("Error loading preset file: " + err.message);
  }
});

// Bypass button

const elBtnBypass = document.getElementById('btn-bypass');

elBtnBypass.addEventListener('click', () => {
  const isBypassed = audioApp.toggleBypass();

  if (isBypassed) {
    elBtnBypass.textContent = '⚡ Bypass: ON (RAW)';
    elBtnBypass.style.background = '#f59e0b'; // Highlight color while active
  } else {
    elBtnBypass.textContent = '⚡ Bypass: OFF';
    elBtnBypass.style.background = '#374151'; // Default button style
  }
});