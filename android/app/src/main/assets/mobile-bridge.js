(() => {
  if (!window.SnowmanAndroid) return;
  const pending = new Map(); let seq = 0;
  window.__snowmanImportResult = raw => {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const item = pending.get('import'); if (item) { pending.delete('import'); item(data); }
  };
  const parse = value => { try { return JSON.parse(value); } catch { return {}; } };
  const unsupported = feature => Promise.resolve({ok:false,message:`${feature} is not available in this Android preview yet.`});
  window.snowman = {
    onLaunchResult: () => {},
    importZip: () => new Promise(resolve => { pending.set('import', resolve); window.SnowmanAndroid.chooseZip(); }),
    continueAsGuest: name => Promise.resolve(parse(window.SnowmanAndroid.setGuest(name))),
    launchImported: () => Promise.resolve(parse(window.SnowmanAndroid.launchGame())),
    getContentInstances: () => Promise.resolve(parse(window.SnowmanAndroid.instanceInfo())),
    getContentConfig: () => Promise.resolve({curseForgeKeySet:false}),
    saveContentConfig: () => unsupported('CurseForge key storage'),
    searchContent: () => unsupported('Mod search'),
    installContent: () => unsupported('Mod and pack installation'),
    installLoader: () => unsupported('Fabric installation'),
    getGoogleClientId: () => Promise.resolve({}),
    googleSignIn: () => unsupported('Google sign-in'),
    getMicrosoftClientId: () => Promise.resolve(''),
    microsoftSignIn: () => unsupported('Microsoft sign-in'),
    onMicrosoftDeviceCode: () => {}
  };
  const saved = window.SnowmanAndroid.savedUsername();
  document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('username'); if (input && saved) input.value = saved;
    const google = document.getElementById('googleBtn'); if (google) google.disabled = true;
    const microsoft = document.getElementById('microsoftBtn'); if (microsoft) microsoft.disabled = true;
    const note = document.createElement('p'); note.className = 'android-preview-note';
    note.textContent = 'ANDROID PREVIEW · Import and guest profile are available. Minecraft launching, mod downloads and loader installation are not yet implemented on Android.';
    document.querySelector('.import-panel')?.appendChild(note);
  });
})();
