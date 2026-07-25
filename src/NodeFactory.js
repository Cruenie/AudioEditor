// audio/NodeFactory.js
export class NodeFactory {
  constructor(audioCtx) {
    this.ctx = audioCtx;
  }

  // Frequency adjustment node (EQ)
  createBiquadFilter(type = 'peaking', frequency = 1000, Q = 1, gain = 0) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = Q;
    filter.gain.value = gain;
    return filter;
  }

  // Procedural Noise Generator (Pink, White, Brown)
  createNoiseNode(type = 'white') {
    const bufferSize = this.ctx.sampleRate * 2; // 2 seconds buffer
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'brown') {
        // Brown noise algorithm
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5; 
      } else {
        // White noise default
        data[i] = white;
      }
    }

    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;
    return noiseSource;
  }

  // Acoustic Environment Convolver Node
  createConvolver(impulseResponseBuffer = null) {
    const convolver = this.ctx.createConvolver();
    if (impulseResponseBuffer) {
      convolver.buffer = impulseResponseBuffer;
    }
    return convolver;
  }
}