// src/AudioGraphManager.js
import { NodeFactory } from './NodeFactory.js';

export class AudioGraphManager {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.factory = new NodeFactory(this.ctx);
    
    this.audioBuffer = null;
    this.sourceNode = null;
    this.isPlaying = false;
    this.isBypassed = false; // Bypass toggle state

    // Gain Nodes
    this.inputGainNode = this.ctx.createGain();
    this.masterGainNode = this.ctx.createGain();

    // Bypass Routing Nodes
    this.dryGainNode = this.ctx.createGain(); // Direct raw route
    this.wetGainNode = this.ctx.createGain(); // Processed FX route

    // Initialize bypass balance (FX active by default)
    this.dryGainNode.gain.value = 0.0;
    this.wetGainNode.gain.value = 1.0;

    // Cutoffs & Shelves
    this.hpFilter = this.factory.createBiquadFilter('highpass', 300, 1);
    this.lpFilter = this.factory.createBiquadFilter('lowpass', 3400, 1);
    this.lowShelfFilter = this.factory.createBiquadFilter('lowshelf', 320, 0.7, 0);
    this.highShelfFilter = this.factory.createBiquadFilter('highshelf', 3200, 0.7, 0);

    // Custom Noise Setup
    this.noiseNode = null;
    this.noiseGainNode = this.ctx.createGain();
    this.noiseGainNode.gain.value = 0.05;
    this.currentNoiseType = 'brown';

    // Master Route
    this.masterGainNode.connect(this.ctx.destination);
  }

  rebuildGraph() {
    if (!this.audioBuffer) return;

    if (this.sourceNode) {
      try { this.sourceNode.stop(); } catch (e) {}
      this.sourceNode.disconnect();
    }

    this.sourceNode = this.ctx.createBufferSource();
    this.sourceNode.buffer = this.audioBuffer;
    this.sourceNode.loop = true;

    // --- 1. DRY ROUTE (Raw Audio -> Master Output) ---
    this.sourceNode.connect(this.dryGainNode);
    this.dryGainNode.connect(this.masterGainNode);

    // --- 2. WET ROUTE (Audio -> Input Gain -> EQ Chain -> Wet Gain -> Master Output) ---
    this.sourceNode.connect(this.inputGainNode);
    this.inputGainNode.connect(this.hpFilter);
    this.hpFilter.connect(this.lpFilter);
    this.lpFilter.connect(this.lowShelfFilter);
    this.lowShelfFilter.connect(this.highShelfFilter);
    this.highShelfFilter.connect(this.wetGainNode);
    this.wetGainNode.connect(this.masterGainNode);

    // --- 3. NOISE ROUTE (Noise -> Noise Gain -> Wet Gain) ---
    // Routing noise into wetGain ensures noise is muted during bypass
    this.setupNoiseNode();
  }

  async loadAudioFile(arrayBuffer) {
    this.stop();
    this.audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
  }

  setupNoiseNode() {
    if (this.noiseNode) {
      try { this.noiseNode.stop(); } catch (e) {}
      this.noiseNode.disconnect();
    }

    this.noiseNode = this.factory.createNoiseNode(this.currentNoiseType);
    this.noiseNode.connect(this.noiseGainNode);
    this.noiseGainNode.connect(this.wetGainNode);
  }

  // --- Realtime Parameter Methods ---

  // Cutoff Filters (Highpass/Lowpass)
  updateFilterFrequency(type, value) {
    if (type === 'highpass') {
      this.hpFilter.frequency.setTargetAtTime(value, this.ctx.currentTime, 0.01);
    } else if (type === 'lowpass') {
      this.lpFilter.frequency.setTargetAtTime(value, this.ctx.currentTime, 0.01);
    }
  }

  // Shelving Curves (Low Shelf / High Shelf)
  updateShelfGain(type, dbValue) {
    if (type === 'low') {
      this.lowShelfFilter.gain.setTargetAtTime(dbValue, this.ctx.currentTime, 0.01);
    } else if (type === 'high') {
      this.highShelfFilter.gain.setTargetAtTime(dbValue, this.ctx.currentTime, 0.01);
    }
  }

  // Input Trim (dB)
  setInputGainDb(dbValue) {
    const gainValue = Math.pow(10, dbValue / 20);
    this.inputGainNode.gain.setTargetAtTime(gainValue, this.ctx.currentTime, 0.01);
  }

  // Noise Controls
  updateNoiseLevel(volume) {
    this.noiseGainNode.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.01);
  }

  changeNoiseType(type) {
    this.currentNoiseType = type;
    if (this.isPlaying) {
      this.setupNoiseNode();
      this.noiseNode.start(0);
    }
  }

  async play() {
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.rebuildGraph();
    this.sourceNode.start(0);
    if (this.noiseNode) {
      try { this.noiseNode.start(0); } catch(e) {}
    }
    this.isPlaying = true;
  }

  stop() {
    if (this.sourceNode && this.isPlaying) {
      try { this.sourceNode.stop(); } catch (e) {}
    }
    if (this.noiseNode && this.isPlaying) {
      try { this.noiseNode.stop(); } catch (e) {}
    }
    this.isPlaying = false;
  }

  // Toggle between raw audio and active FX chain seamlessly in real-time
  toggleBypass() {
    this.isBypassed = !this.isBypassed;
    const now = this.ctx.currentTime;

    if (this.isBypassed) {
      // Fade out FX, Fade in Raw Audio (10ms smooth crossfade to avoid clicks)
      this.wetGainNode.gain.setTargetAtTime(0.0, now, 0.01);
      this.dryGainNode.gain.setTargetAtTime(1.0, now, 0.01);
    } else {
      // Fade out Raw Audio, Fade in FX
      this.wetGainNode.gain.setTargetAtTime(1.0, now, 0.01);
      this.dryGainNode.gain.setTargetAtTime(0.0, now, 0.01);
    }

    return this.isBypassed;
  }
}