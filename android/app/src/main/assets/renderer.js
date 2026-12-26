const username = document.getElementById("username");
const guestStatus = document.getElementById("guestStatus");
const importStatus = document.getElementById("importStatus");
const launchArea = document.getElementById("launchArea");
const launchBtn = document.getElementById("launchBtn");
const launchStatus = document.getElementById("launchStatus");
const importedVersion = document.getElementById("importedVersion");
let importedArchive = null;
let guestUsername = "";

if (window.snowman && typeof window.snowman.onLaunchResult === "function") {
  window.snowman.onLaunchResult(data => {
    if (data?.message) launchStatus.textContent = data.message;
  });
}

document.getElementById("guestBtn").addEventListener("click", async () => {
  const result = await window.snowman.continueAsGuest(username.value);
  if (result.ok) {
    guestUsername = result.username;
    guestStatus.textContent = `Guest username set to ${result.username}. Snowman will use this as your offline Minecraft profile name.`;
  } else {
    guestUsername = "";
    guestStatus.textContent = result.message;
  }
});

document.getElementById("importBtn").addEventListener("click", async () => {
  importStatus.textContent = "Checking ZIP…";
  const result = await window.snowman.importZip();
  if (result.canceled) {
    importStatus.textContent = "Import cancelled.";
  } else if (result.ok) {
    importedArchive = result.savedAs;
    importedVersion.textContent = `Minecraft ${result.version} imported`;
    launchStatus.textContent = result.nextStep || "Instance files extracted into Snowman.";
    launchArea.hidden = false;
    importStatus.textContent = `${result.message} ${result.nextStep || ""}`;
  } else {
    importedArchive = null;
    launchArea.hidden = true;
    importStatus.textContent = result.message;
  }
});

launchBtn.addEventListener("click", async () => {
  if (!importedArchive) return;
  if (!guestUsername) { launchStatus.textContent = "Enter a Guest Mode Minecraft username first."; return; }
  launchBtn.disabled = true;
  launchStatus.textContent = "Checking imported instance…";
  try {
    const result = await window.snowman.launchImported(importedArchive, guestUsername, document.getElementById("launchLoader")?.value || "vanilla");
    launchStatus.textContent = result.message;
  } catch (error) {
    launchStatus.textContent = `Launch request failed: ${error?.message || "unknown error"}`;
  } finally {
    launchBtn.disabled = false;
  }
});


const googleClientId = document.getElementById("googleClientId");
const googleClientSecret = document.getElementById("googleClientSecret");
const googleStatus = document.getElementById("googleStatus");
const googleBtn = document.getElementById("googleBtn");
const googleSetup = document.getElementById("googleSetup");

// Check that Electron's secure preload bridge is available before enabling sign-in.
if (!window.snowman || typeof window.snowman.googleSignIn !== "function") {
  googleBtn.disabled = true;
  googleStatus.textContent = "Google sign-in could not start because Snowman's app bridge did not load. Close and reopen the launcher.";
} else {
  window.snowman.getGoogleClientId().then((savedId) => {
    if (savedId?.clientId) {
      googleClientId.value = savedId.clientId;
      googleClientSecret.value = savedId.clientSecret || "";
      googleStatus.textContent = savedId.clientSecret
        ? "Google setup is ready. Click Sign in with Google."
        : "Your Client ID is saved. Add the Client Secret from the same Desktop app credentials JSON below.";
    }
  }).catch(() => {
    googleStatus.textContent = "Couldn't load the saved Google setup. Open First-time Google setup to check it.";
  });

  googleBtn.addEventListener("click", async () => {
    const clientId = googleClientId.value.trim();
    if (!clientId) {
      googleSetup.open = true;
      googleStatus.textContent = "One-time setup is needed first: enter Snowman's Google Client ID below. Your Gmail password is never entered here.";
      googleClientId.focus();
      return;
    }
    if (!/^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)) {
      googleSetup.open = true;
      googleStatus.textContent = "That Client ID doesn't look valid. It should end with .apps.googleusercontent.com.";
      googleClientId.focus();
      return;
    }
    const clientSecret = googleClientSecret.value.trim();
    if (!clientSecret) {
      googleSetup.open = true;
      googleStatus.textContent = "Paste the client_secret from your Desktop app credentials JSON. Do not enter your Gmail password.";
      googleClientSecret.focus();
      return;
    }

    googleBtn.disabled = true;
    googleStatus.textContent = "Connecting to Google… Your browser should open shortly.";
    try {
      const result = await window.snowman.googleSignIn({ clientId, clientSecret });
      if (result?.ok && result.profile) {
        googleStatus.textContent = `Signed in as ${result.profile.email}. You can return to Snowman Launcher.`;
      } else {
        googleStatus.textContent = result?.message || "Google sign-in did not complete. Please try again.";
      }
    } catch (error) {
      googleStatus.textContent = `Google sign-in couldn't start: ${error?.message || "unknown app error"}. Close and reopen Snowman, then try again.`;
    } finally {
      googleBtn.disabled = false;
    }
  });
}


// Microsoft sign-in obtains the real Minecraft Java profile name.
const microsoftBtn = document.getElementById("microsoftBtn");
const microsoftClientId = document.getElementById("microsoftClientId");
const microsoftStatus = document.getElementById("microsoftStatus");
const microsoftSetup = document.getElementById("microsoftSetup");

if (window.snowman && typeof window.snowman.microsoftSignIn === "function") {
  window.snowman.getMicrosoftClientId().then(savedId => {
    if (savedId) microsoftClientId.value = savedId;
  }).catch(() => {
    microsoftStatus.textContent = "Couldn't load saved Microsoft setup. Check First-time Microsoft setup.";
  });

  window.snowman.onMicrosoftDeviceCode(data => {
    microsoftStatus.textContent = `${data.message} Your browser will open Microsoft's sign-in page.`;
  });

  microsoftBtn.addEventListener("click", async () => {
    const clientId = microsoftClientId.value.trim();
    if (!clientId) {
      microsoftSetup.open = true;
      microsoftStatus.textContent = "First-time setup: enter your Microsoft Application (client) ID below.";
      microsoftClientId.focus();
      return;
    }
    microsoftBtn.disabled = true;
    microsoftStatus.textContent = "Starting secure Microsoft sign-in…";
    try {
      const result = await window.snowman.microsoftSignIn(clientId);
      microsoftStatus.textContent = result.ok
        ? `Minecraft username: ${result.profile.name} — account verified!`
        : result.message;
    } catch (error) {
      microsoftStatus.textContent = `Microsoft sign-in couldn't start: ${error?.message || "Unknown error"}`;
    } finally {
      microsoftBtn.disabled = false;
    }
  });
} else {
  microsoftBtn.disabled = true;
  microsoftStatus.textContent = "Microsoft sign-in bridge didn't load. Close and reopen Snowman.";
}


// Modrinth / CurseForge content browser.
const contentInstance = document.getElementById("contentInstance");
const contentSource = document.getElementById("contentSource");
const contentType = document.getElementById("contentType");
const contentQuery = document.getElementById("contentQuery");
const contentSearchBtn = document.getElementById("contentSearchBtn");
const contentStatus = document.getElementById("contentStatus");
const contentResults = document.getElementById("contentResults");
const curseForgeKey = document.getElementById("curseForgeKey");
const curseForgeKeyStatus = document.getElementById("curseForgeKeyStatus");

function setContentStatus(message) { contentStatus.textContent = message; }
function formatDownloads(value) {
  const n = Number(value || 0);
  return n >= 1000000 ? `${(n / 1000000).toFixed(1)}M downloads` : n >= 1000 ? `${(n / 1000).toFixed(1)}K downloads` : `${n} downloads`;
}
function createContentCard(item, type, source) {
  const card = document.createElement("article");
  card.className = "content-card";
  if (item.icon) {
    const image = document.createElement("img");
    image.src = item.icon;
    image.alt = "";
    image.referrerPolicy = "no-referrer";
    image.onerror = () => image.remove();
    card.appendChild(image);
  }
  const body = document.createElement("div");
  body.className = "content-card-body";
  const title = document.createElement("h3");
  title.textContent = item.title || "Untitled project";
  const description = document.createElement("p");
  description.textContent = item.description || "No description provided.";
  const meta = document.createElement("div");
  meta.className = "content-meta";
  meta.textContent = `${item.author || "Unknown author"} · ${formatDownloads(item.downloads)}`;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Install";
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Installing…";
    setContentStatus(`Downloading ${item.title}…`);
    try {
      let request = { type, source, id: item.id, instanceId: contentInstance.value, loader: document.getElementById("launchLoader")?.value === "fabric" ? "fabric" : "vanilla" };
      if (source === "curseforge") {
        const selectedVersion = contentInstance.selectedOptions[0]?.dataset.version || "";
        const compatible = (item.files || []).find(file => (file.gameVersions || []).includes(selectedVersion));
        if (!compatible) throw new Error("No listed file specifically supports Minecraft ${selectedVersion}.");
        request.file = { id: compatible.id, fileName: compatible.fileName, displayName: compatible.displayName };
      }
      const result = await window.snowman.installContent(request);
      setContentStatus(result.message || (result.ok ? "Installed." : "Install failed."));
      button.textContent = result.ok ? "Installed" : "Retry";
      if (!result.ok) button.disabled = false;
    } catch (error) {
      setContentStatus(error.message || "Install failed.");
      button.textContent = "Retry";
      button.disabled = false;
    }
  });
  body.append(title, description, meta, button);
  card.appendChild(body);
  return card;
}

async function searchContent() {
  contentSearchBtn.disabled = true;
  contentResults.replaceChildren();
  if (!contentInstance.value) {
    setContentStatus("Import a supported Minecraft version first.");
    contentSearchBtn.disabled = false;
    return;
  }
  setContentStatus(`Searching content compatible with Minecraft ${contentInstance.selectedOptions[0]?.dataset.version || "version detected"}…`);
  try {
    const result = await window.snowman.searchContent({
      source: contentSource.value,
      type: contentType.value,
      query: contentQuery.value.trim(),
      instanceId: contentInstance.value,
      loader: document.getElementById("launchLoader")?.value === "fabric" ? "fabric" : "vanilla"
    });
    if (!result.ok) {
      setContentStatus(result.message || "Search failed.");
      if (result.needsKey) document.getElementById("curseForgeSetup").open = true;
      return;
    }
    if (!result.hits.length) {
      setContentStatus("No compatible projects found. Try another search.");
      return;
    }
    result.hits.forEach(item => contentResults.appendChild(createContentCard(item, result.type, result.source)));
    setContentStatus(`Found ${result.hits.length} ${result.type} projects compatible with Minecraft ${result.version}. Install location: ${contentInstance.selectedOptions[0]?.textContent || "selected instance"}.`);
  } catch (error) {
    setContentStatus(`Search failed: ${error.message || "unknown error"}`);
  } finally {
    contentSearchBtn.disabled = false;
  }
}
contentSearchBtn.addEventListener("click", searchContent);
contentQuery.addEventListener("keydown", event => { if (event.key === "Enter") searchContent(); });
contentSource.addEventListener("change", () => {
  if (contentSource.value === "curseforge") document.getElementById("curseForgeSetup").open = true;
});
document.getElementById("saveCurseForgeKey").addEventListener("click", async () => {
  const result = await window.snowman.saveContentConfig(curseForgeKey.value.trim());
  curseForgeKeyStatus.textContent = result.message || "Could not save key.";
  if (result.ok) curseForgeKey.value = "";
});
document.getElementById("clearCurseForgeKey").addEventListener("click", async () => {
  const result = await window.snowman.saveContentConfig("");
  curseForgeKeyStatus.textContent = result.message || "Could not remove key.";
});
window.snowman.getContentConfig().then(config => {
  curseForgeKeyStatus.textContent = config.curseForgeKeySet ? "A CurseForge API key is saved locally." : "No key saved.";
}).catch(() => { curseForgeKeyStatus.textContent = "Could not read content source settings."; });


// Detect imported Minecraft instances from each instance's details.json.
// The selected instance determines both compatibility filtering and install folder.
async function loadContentInstances() {
  contentInstance.replaceChildren();
  try {
    const result = await window.snowman.getContentInstances();
    if (!result.ok || !result.instances.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No supported imported Minecraft folder found";
      contentInstance.appendChild(option);
      setContentStatus(result.message || "Import Minecraft Java 1.21.4 before browsing content.");
      return;
    }
    for (const instance of result.instances) {
      const option = document.createElement("option");
      option.value = instance.id;
      option.dataset.version = instance.version;
      option.textContent = `${instance.name} — Minecraft ${instance.version}`;
      contentInstance.appendChild(option);
    }
    if (result.selectedId) contentInstance.value = result.selectedId;
    setContentStatus(`Detected ${result.instances.length} imported Minecraft folder(s). Content will be installed into the selected version's .minecraft folder.`);
  } catch (error) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Could not detect Minecraft folders";
    contentInstance.appendChild(option);
    setContentStatus(`Version detection failed: ${error.message || "unknown error"}`);
  }
}
contentInstance.addEventListener("change", () => {
  const version = contentInstance.selectedOptions[0]?.dataset.version;
  setContentStatus(version
    ? `Selected Minecraft ${version}. New downloads will go into that instance's .minecraft folder.`
    : "Choose an imported Minecraft folder.");
});
loadContentInstances();


// Mod-loader installation and launch selection.
const loaderInstance = document.getElementById("loaderInstance");
const loaderChoice = document.getElementById("loaderChoice");
const installLoaderBtn = document.getElementById("installLoaderBtn");
const loaderStatus = document.getElementById("loaderStatus");
const launchLoader = document.getElementById("launchLoader");

async function populateLoaderInstances() {
  try {
    const result = await window.snowman.getContentInstances();
    const controls = [loaderInstance];
    for (const control of controls) {
      control.replaceChildren();
      if (!result.ok || !result.instances.length) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Import WINTER first";
        control.appendChild(option);
        continue;
      }
      for (const instance of result.instances) {
        const option = document.createElement("option");
        option.value = instance.id;
        option.textContent = `${instance.name} — Minecraft ${instance.version}`;
        control.appendChild(option);
      }
      if (result.selectedId) control.value = result.selectedId;
    }
  } catch (error) {
    loaderStatus.textContent = `Could not detect WINTER: ${error.message || "unknown error"}`;
  }
}
installLoaderBtn?.addEventListener("click", async () => {
  if (!loaderInstance?.value) {
    loaderStatus.textContent = "Import Minecraft 1.21.4 (WINTER) first.";
    return;
  }
  installLoaderBtn.disabled = true;
  installLoaderBtn.textContent = "Installing…";
  loaderStatus.textContent = "Checking Fabric metadata and downloading required loader libraries…";
  try {
    const result = await window.snowman.installLoader({
      loader: loaderChoice.value,
      instanceId: loaderInstance.value
    });
    loaderStatus.textContent = result.message || (result.ok ? "Loader installed." : "Loader installation failed.");
    if (result.ok && launchLoader) launchLoader.value = "fabric";
  } catch (error) {
    loaderStatus.textContent = `Loader installation failed: ${error.message || "unknown error"}`;
  } finally {
    installLoaderBtn.disabled = false;
    installLoaderBtn.textContent = "Install selected loader";
  }
});
populateLoaderInstances();


// Original synthesized winter soundtrack. No commercial recordings or copyrighted melodies are bundled.
(() => {
  const settingsBtn = document.getElementById("settingsBtn");
  const settingsPanel = document.getElementById("settingsPanel");
  const closeSettingsBtn = document.getElementById("closeSettingsBtn");
  const musicEnabled = document.getElementById("musicEnabled");
  const musicTrack = document.getElementById("musicTrack");
  const musicVolume = document.getElementById("musicVolume");
  const musicStatus = document.getElementById("musicStatus");
  if (!settingsBtn || !musicEnabled || !musicTrack || !musicVolume) return;

  const readSetting = (key, fallback) => {
    try { const value = localStorage.getItem(`snowman.${key}`); return value === null ? fallback : value; }
    catch { return fallback; }
  };
  const saveSetting = (key, value) => { try { localStorage.setItem(`snowman.${key}`, String(value)); } catch {} };
  musicEnabled.checked = readSetting("musicEnabled", "true") !== "false";
  musicTrack.value = readSetting("musicTrack", "playlist");
  musicVolume.value = readSetting("musicVolume", "28");

  let audioContext = null;
  let masterGain = null;
  let sequenceTimer = null;
  let noteIndex = 0;
  let activeTrack = musicTrack.value === "playlist" ? "christmas" : musicTrack.value;
  let playlistIndex = 0;
  const playlist = ["christmas", "newyear", "winter"];
  const tracks = {
    christmas: { name: "Christmas Bells", tempo: 440, notes: [523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,659.25,783.99,1046.5,880,783.99,659.25,587.33] },
    newyear: { name: "New Year Sparkle", tempo: 390, notes: [659.25,783.99,987.77,783.99,698.46,880,1046.5,880,783.99,987.77,1174.66,987.77,880,1046.5,1318.51,1174.66] },
    winter: { name: "Quiet Winter", tempo: 560, notes: [392,493.88,587.33,493.88,349.23,440,523.25,440,392,493.88,587.33,659.25,587.33,493.88,440,392] }
  };
  const chords = {
    christmas: [[130.81,164.81,196],[110,130.81,164.81],[87.31,110,130.81],[98,123.47,146.83]],
    newyear: [[164.81,207.65,246.94],[146.83,185,220],[123.47,155.56,196],[130.81,164.81,196]],
    winter: [[98,123.47,146.83],[87.31,110,130.81],[73.42,92.5,110],[82.41,103.83,123.47]]
  };

  function ensureAudio() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error("Audio playback is not supported on this system.");
      audioContext = new AudioCtx();
      masterGain = audioContext.createGain();
      masterGain.gain.value = Number(musicVolume.value) / 100 * 0.24;
      masterGain.connect(audioContext.destination);
    }
    if (audioContext.state === "suspended") return audioContext.resume();
    return Promise.resolve();
  }

  function tone(frequency, start, duration, type, volume, detune = 0) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    osc.detune.setValueAtTime(detune, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain); gain.connect(masterGain);
    osc.start(start); osc.stop(start + duration + 0.03);
  }

  function playStep() {
    if (!musicEnabled.checked || !audioContext || audioContext.state !== "running") return;
    const track = tracks[activeTrack];
    const step = noteIndex % track.notes.length;
    const now = audioContext.currentTime + 0.025;
    const beat = track.tempo / 1000;
    const melody = track.notes[step];
    tone(melody, now, beat * 0.82, "sine", 0.11);
    tone(melody * 2, now, beat * 0.36, "triangle", 0.035, 3);
    if (step % 4 === 0) {
      const chord = chords[activeTrack][Math.floor(step / 4) % 4];
      chord.forEach((freq, i) => tone(freq, now, beat * 3.7, "sine", 0.025, i * 2));
    }
    if (step % 2 === 0) tone(track.notes[(step + 4) % track.notes.length] * 2, now + beat * 0.48, beat * 0.35, "sine", 0.018);
    noteIndex++;
    if (noteIndex % track.notes.length === 0 && musicTrack.value === "playlist") {
      playlistIndex = (playlistIndex + 1) % playlist.length;
      activeTrack = playlist[playlistIndex];
      musicStatus.textContent = `Playing ${tracks[activeTrack].name} · playlist`;
    }
    sequenceTimer = window.setTimeout(playStep, beat * 1000);
  }

  async function startMusic() {
    if (!musicEnabled.checked) return stopMusic();
    try {
      await ensureAudio();
      if (sequenceTimer) clearTimeout(sequenceTimer);
      noteIndex = 0;
      if (musicTrack.value === "playlist") {
        if (!playlist.includes(activeTrack)) activeTrack = "christmas";
        playlistIndex = playlist.indexOf(activeTrack);
      } else activeTrack = musicTrack.value;
      masterGain.gain.setTargetAtTime(Number(musicVolume.value) / 100 * 0.24, audioContext.currentTime, 0.12);
      musicStatus.textContent = `Playing ${tracks[activeTrack].name}${musicTrack.value === "playlist" ? " · playlist" : ""}.`;
      playStep();
    } catch (error) {
      musicStatus.textContent = `Music couldn't start: ${error.message || "audio unavailable"}`;
    }
  }
  function stopMusic() {
    if (sequenceTimer) clearTimeout(sequenceTimer);
    sequenceTimer = null;
    if (masterGain && audioContext) masterGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.08);
    musicStatus.textContent = "Music is off.";
  }

  settingsBtn.addEventListener("click", () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    settingsBtn.setAttribute("aria-expanded", String(!settingsPanel.hidden));
  });
  closeSettingsBtn?.addEventListener("click", () => {
    settingsPanel.hidden = true;
    settingsBtn.setAttribute("aria-expanded", "false");
  });
  musicEnabled.addEventListener("change", () => {
    saveSetting("musicEnabled", musicEnabled.checked);
    musicEnabled.checked ? startMusic() : stopMusic();
  });
  musicTrack.addEventListener("change", () => {
    saveSetting("musicTrack", musicTrack.value);
    activeTrack = musicTrack.value === "playlist" ? "christmas" : musicTrack.value;
    startMusic();
  });
  musicVolume.addEventListener("input", () => {
    saveSetting("musicVolume", musicVolume.value);
    if (masterGain && audioContext) masterGain.gain.setTargetAtTime(Number(musicVolume.value) / 100 * 0.24, audioContext.currentTime, 0.06);
  });
  // The Electron window enables app-level autoplay; if the OS still suspends audio,
  // the first interaction resumes it without requiring the user to find a play control.
  document.addEventListener("pointerdown", () => {
    if (musicEnabled.checked && audioContext?.state === "suspended") startMusic();
  }, { once: true });
  if (musicEnabled.checked) startMusic();
})();
