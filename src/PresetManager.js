// presets/PresetManager.js
export class PresetManager {
  static exportPreset(name, graphState) {
    const presetData = {
      name: name,
      version: "1.0",
      created: new Date().toISOString(),
      settings: graphState
    };

    const blob = new Blob([JSON.stringify(presetData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.toLowerCase().replace(/\s+/g, '_')}_preset.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  static async importPreset(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const json = JSON.parse(e.target.result);
          resolve(json.settings);
        } catch (err) {
          reject(new Error("Invalid preset file format."));
        }
      };
      reader.readAsText(file);
    });
  }
}