// src/AudioExporter.js
export class AudioExporter {
  static async renderAndDownload(audioBuffer, settings, fileName = 'processed_audio.wav') {
    const duration = audioBuffer.duration;
    const sampleRate = audioBuffer.sampleRate;
    const numberOfChannels = audioBuffer.numberOfChannels;

    // 1. Create Offline Context matching source length and sample rate
    const offlineCtx = new OfflineAudioContext(
      numberOfChannels,
      sampleRate * duration,
      sampleRate
    );

    // 2. Build Source Node
    const source = offlineCtx.createBufferSource();
    source.buffer = audioBuffer;

    // 3. Recreate Gain Nodes
    const inputGain = offlineCtx.createGain();
    const inputGainVal = Math.pow(10, (settings.inputGainDb || 0) / 20);
    inputGain.gain.value = inputGainVal;

    // 4. Recreate EQ Filters
    const hp = offlineCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = settings.highpassCutoff || 300;

    const lp = offlineCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = settings.lowpassCutoff || 3400;

    const lowShelf = offlineCtx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 320;
    lowShelf.gain.value = settings.lowShelfGainDb || 0;

    const highShelf = offlineCtx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.value = 3200;
    highShelf.gain.value = settings.highShelfGainDb || 0;

    // Connect Primary Signal Chain
    source.connect(inputGain);
    inputGain.connect(hp);
    hp.connect(lp);
    lp.connect(lowShelf);
    lowShelf.connect(highShelf);
    highShelf.connect(offlineCtx.destination);

    // 5. Recreate Custom Noise Generator in Parallel (if volume > 0)
    if (settings.noiseVolume > 0) {
      const bufferSize = sampleRate * duration;
      const noiseBuffer = offlineCtx.createBuffer(1, bufferSize, sampleRate);
      const data = noiseBuffer.getChannelData(0);

      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (settings.noiseType === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.5;
        } else {
          data[i] = white;
        }
      }

      const noiseSource = offlineCtx.createBufferSource();
      noiseSource.buffer = noiseBuffer;

      const noiseGain = offlineCtx.createGain();
      noiseGain.gain.value = settings.noiseVolume;

      noiseSource.connect(noiseGain);
      noiseGain.connect(offlineCtx.destination);
      noiseSource.start(0);
    }

    // Start source and render offline
    source.start(0);
    const renderedBuffer = await offlineCtx.startRendering();

    // 6. Encode to WAV PCM Blob and Download
    const wavBlob = this.bufferToWav(renderedBuffer);
    const url = URL.createObjectURL(wavBlob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Convert AudioBuffer to 16-bit PCM WAVE format
  static bufferToWav(buffer) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const format = 1; // PCM
    const bitDepth = 16;
    
    let result;
    if (numChannels === 2) {
      result = this.interleave(buffer.getChannelData(0), buffer.getChannelData(1));
    } else {
      result = buffer.getChannelData(0);
    }

    const dataLength = result.length * 2;
    const bufferHeaderLength = 44;
    const outBuffer = new ArrayBuffer(bufferHeaderLength + dataLength);
    const view = new DataView(outBuffer);

    // Write WAV Header
    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    this.writeString(view, 8, 'WAVE');
    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // Subchunk1Size
    view.setUint16(20, format, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true); // ByteRate
    view.setUint16(32, numChannels * 2, true); // BlockAlign
    view.setUint16(34, bitDepth, true);
    this.writeString(view, 36, 'data');
    view.setUint32(40, dataLength, true);

    // Write PCM Audio Samples
    let offset = 44;
    for (let i = 0; i < result.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, result[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }

    return new Blob([outBuffer], { type: 'audio/wav' });
  }

  static interleave(inputL, inputR) {
    const length = inputL.length + inputR.length;
    const result = new Float32Array(length);
    let index = 0;
    let inputIndex = 0;

    while (index < length) {
      result[index++] = inputL[inputIndex];
      result[index++] = inputR[inputIndex];
      inputIndex++;
    }
    return result;
  }

  static writeString(view, offset, string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }
}