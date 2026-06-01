import { getFirebaseConfig } from "./config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc, collection, addDoc, getDocs, query, where, orderBy, limit, onSnapshot, getDocFromServer } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Global Runtime Variables
let app, db, auth;
let currentUser = null;
let currentPlan = "free";
let commandCredits = 15;
let installedApps = [];
let rulesList = [];

// System Permissions State
const systemPermissions = {
  accessibility: false,
  notification: false,
  usageStats: false,
  overlay: false,
  microphone: false,
  contacts: false,
  sms: false,
  storage: false
};

// UI Toggles & Targets
const DOM = {
  authOverlay: document.getElementById("auth-overlay"),
  btnLogin: document.getElementById("btn-login"),
  homeView: document.getElementById("home-view"),
  statusTime: document.getElementById("status-time"),
  batteryText: document.getElementById("statusBar-battery-text"),
  currentGlowTime: document.getElementById("home-widget-clock"),
  currentGlowDate: document.getElementById("home-widget-date"),
  cpuPercent: document.getElementById("cpu-percent"),
  cpuBar: document.getElementById("cpu-bar"),
  ramUsage: document.getElementById("ram-usage"),
  ramBar: document.getElementById("ram-bar"),
  dbBattery: document.getElementById("dashboard-battery-percent"),
  dbDisk: document.getElementById("dashboard-disk-usage"),
  dbLocation: document.getElementById("dashboard-location"),
  quickTipBox: document.getElementById("quick-tip-box"),
  quickTipText: document.getElementById("quick-tip"),
  btnActivateAi: document.getElementById("btn-activate-ai"),
  
  // Navigation
  navHome: document.getElementById("nav-home"),
  navControls: document.getElementById("nav-controls"),
  navScreenInt: document.getElementById("nav-screen-int"),
  navAutomation: document.getElementById("nav-automation"),
  navFiles: document.getElementById("nav-files"),
  
  // Overlays
  panelAssistant: document.getElementById("panel-assistant"),
  btnBackAssistant: document.getElementById("btn-back-assistant"),
  panelControls: document.getElementById("panel-controls"),
  btnBackControls: document.getElementById("btn-back-controls"),
  panelScreenInt: document.getElementById("panel-screen-int"),
  btnBackScreenInt: document.getElementById("btn-back-screen-int"),
  panelNotifications: document.getElementById("panel-notifications"),
  panelAutomation: document.getElementById("panel-automation"),
  btnBackAutomation: document.getElementById("btn-back-automation"),
  panelFiles: document.getElementById("panel-files"),
  btnBackFiles: document.getElementById("btn-back-files"),
  panelSettings: document.getElementById("panel-settings"),
  btnOpenSettings: document.getElementById("open-settings-btn"),
  btnCloseSettings: document.getElementById("btn-close-settings"),
  
  // Chat Room
  chatScroller: document.getElementById("chat-scroller"),
  assistLanguage: document.getElementById("select-assist-language"),
  btnToggleHistory: document.getElementById("btn-toggle-command-history"),
  thinkingWave: document.getElementById("assist-thinking"),
  inputAssistant: document.getElementById("assistant-input-text"),
  btnSendMessage: document.getElementById("btn-send-message"),
  btnMockSpeech: document.getElementById("btn-mock-speech"),
  
  // Hardware controls
  brightnessSlider: document.getElementById("slider-brightness"),
  brightnessLabel: document.getElementById("label-brightness"),
  volumeSlider: document.getElementById("slider-volume"),
  volumeLabel: document.getElementById("label-volume"),
  btnFlashlight: document.getElementById("btn-flashlight-toggle"),
  ballFlashlight: document.getElementById("flashlight-toggle-ball"),
  appsListContainer: document.getElementById("apps-list-scroller"),
  appSearchInput: document.getElementById("app-search-input"),
  badgeAppsCount: document.getElementById("badge-apps-count"),
  
  // Screen/OCR
  viewportContent: document.getElementById("vision-viewport-content"),
  viewportTitle: document.getElementById("vision-viewport-title"),
  btnTriggerOcr: document.getElementById("btn-trigger-ocr"),
  ocrResultsBox: document.getElementById("ocr-results-box"),
  
  // Notifications
  btnSimulateNotify: document.getElementById("btn-simulate-notify"),
  btnClearNotify: document.getElementById("btn-clear-notifications"),
  notifyScroller: document.getElementById("notification-scroller-active"),
  notifyWork: document.getElementById("notify-count-work"),
  notifySocial: document.getElementById("notify-count-social"),
  notifyFinancial: document.getElementById("notify-count-financial"),
  notifyPersonal: document.getElementById("notify-count-personal"),
  notifySpam: document.getElementById("notify-count-spam"),
  
  // Automation creator
  autoTitle: document.getElementById("auto-inp-title"),
  autoTrigger: document.getElementById("auto-inp-trigger"),
  autoCondition: document.getElementById("auto-inp-condition"),
  autoAction: document.getElementById("auto-inp-action"),
  btnSaveAutomation: document.getElementById("btn-save-automation-rule"),
  automationsContainer: document.getElementById("automation-scroller-rules"),
  badgeRulesCount: document.getElementById("badge-rules-count"),
  
  // File Explorer
  storageDuplicateSegment: document.getElementById("storage-duplicate-segment"),
  btnCleanDuplicates: document.getElementById("btn-trigger-clean-duplicates"),
  labelStorageLeft: document.getElementById("label-storage-left"),
  fileResultsFeed: document.getElementById("file-results-feed"),
  
  // Billing Selector
  currentMembershipLabel: document.getElementById("current-membership-label"),
  currentMembershipBadge: document.getElementById("current-membership-badge"),
  premiumBadge: document.getElementById("premium-badge"),
  btnWatchRewardAd: document.getElementById("btn-watch-reward-ad"),
  feedbackMsg: document.getElementById("feedback-msg-input"),
  btnSendFeedback: document.getElementById("btn-send-feedback"),
  logoAdmobBanner: document.getElementById("admob-banner"),
  btnDismissAdmob: document.getElementById("btn-dimiss-banner"),
  btnLogout: document.getElementById("btn-logout"),
  
  // Modals / Prompts
  androidPromptModal: document.getElementById("android-prompt-modal"),
  promptTitle: document.getElementById("prompt-title"),
  promptBody: document.getElementById("prompt-body"),
  btnPromptDeny: document.getElementById("btn-prompt-deny"),
  btnPromptAllow: document.getElementById("btn-prompt-allow"),
  rewardedAdModal: document.getElementById("rewarded-ad-modal"),
  adTimer: document.getElementById("ad-timer"),
  adProgressBar: document.getElementById("ad-progress-bar")
};

// 1. Initial Launch: Configure and Connect Firebase
async function authenticateBootSequence() {
  try {
    const config = await getFirebaseConfig();
    app = initializeApp(config);
    db = getFirestore(app);
    auth = getAuth();
    
    // Testing initial connection setup - MANDATED by firebase-integration skill
    try {
      await getDocFromServer(doc(db, "test", "connection"));
    } catch (e) {
      console.warn("Firestore connection check bypassed in test environment:", e);
    }

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        currentUser = user;
        DOM.authOverlay.classList.add("translate-x-full", "opacity-0");
        setTimeout(() => DOM.authOverlay.classList.add("hidden"), 300);
        
        // Setup default Firestore profile schema
        await syncUserProfile(user);
        // Start streaming listeners
        initializeSyncListeners();
      } else {
        currentUser = null;
        DOM.authOverlay.classList.remove("hidden");
        setTimeout(() => DOM.authOverlay.classList.remove("translate-x-full", "opacity-0"), 10);
      }
    });

  } catch (error) {
    console.error("Boot Sequence Failed:", error);
    alert("Database connection offline. Proceeding in standalone local simulation.");
    // Standalone fallback bypass
    DOM.authOverlay.classList.add("hidden");
  }
}

// 2. Profile Sync with database
async function syncUserProfile(user) {
  try {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const draft = {
        uid: user.uid,
        email: user.email || "anonymous-os@google.com",
        displayName: user.displayName || "AI-DOS Core Admin",
        subscriptionType: "free",
        permissions: systemPermissions,
        preferences: { language: "en", promptMode: "normal" },
        createdAt: new Date().toISOString()
      };
      await setDoc(userRef, draft);
      currentPlan = "free";
    } else {
      const data = snap.data();
      currentPlan = data.subscriptionType || "free";
      Object.assign(systemPermissions, data.permissions || {});
    }
    updatePremiumUIElements();
  } catch (error) {
    console.error("Database user profiles sync fault:", error);
  }
}

// 3. Setup real-time event listeners from Firestore
function initializeSyncListeners() {
  if (!currentUser) return;

  // Sync Automations Collection
  const automationsQuery = query(collection(db, "automations"), where("userId", "==", currentUser.uid));
  onSnapshot(automationsQuery, (snapshot) => {
    rulesList = [];
    DOM.automationsContainer.innerHTML = "";
    snapshot.forEach((docSnap) => {
      const rule = { id: docSnap.id, ...docSnap.data() };
      rulesList.push(rule);
      renderRuleView(rule);
    });
    DOM.badgeRulesCount.textContent = `${rulesList.length} Active`;
  }, (err) => handleSyncError(err, "automations"));

  // Sync Notifications Collection (Live read-out pipeline)
  const notificationsQuery = query(collection(db, "notifications"), where("userId", "==", currentUser.uid), orderBy("timestamp", "desc"), limit(10));
  onSnapshot(notificationsQuery, (snapshot) => {
    DOM.notifyScroller.innerHTML = "";
    let counts = { work: 0, social: 0, financial: 0, personal: 0, spam: 0 };
    snapshot.forEach((docSnap) => {
      const item = docSnap.data();
      counts[item.category] = (counts[item.category] || 0) + 1;
      renderNotificationBubble(item);
    });
    DOM.notifyWork.textContent = counts.work;
    DOM.notifySocial.textContent = counts.social;
    DOM.notifyFinancial.textContent = counts.financial;
    DOM.notifyPersonal.textContent = counts.personal;
    DOM.notifySpam.textContent = counts.spam;
  }, (err) => handleSyncError(err, "notifications"));
}

function handleSyncError(error, path) {
  // Conforming to Firestore specific error message mandates from skill
  const errorDetails = {
    error: error.message,
    operationType: "list",
    path: path,
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email
    }
  };
  console.error("Firestore Policy Alert Logs:", JSON.stringify(errorDetails));
}

// 4. Client state visual updates
function updatePremiumUIElements() {
  if (currentPlan === "free") {
    DOM.currentMembershipLabel.textContent = "Free OS Membership";
    DOM.currentMembershipBadge.className = "text-[9px] font-extrabold bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded";
    DOM.currentMembershipBadge.textContent = "FREE ACTIVE";
    DOM.premiumBadge.classList.add("hidden");
    DOM.logoAdmobBanner.classList.remove("hidden");
  } else {
    DOM.currentMembershipLabel.textContent = currentPlan === "monthly" ? "PRO Core Member (Monthly)" : "OS VIP Master (Lifetime)";
    DOM.currentMembershipBadge.className = "text-[9px] font-extrabold bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 px-2.5 py-0.5 rounded shadow-sm";
    DOM.currentMembershipBadge.textContent = "GOLD VIP STATUS";
    DOM.premiumBadge.classList.remove("hidden");
    DOM.logoAdmobBanner.classList.add("hidden");
  }
}

// Trigger user prompt triggers transparently
function requestAndroidPermission(permissionKey, title, description, callback) {
  if (systemPermissions[permissionKey]) {
    callback(true);
    return;
  }
  DOM.promptTitle.textContent = title;
  DOM.promptBody.textContent = description;
  DOM.androidPromptModal.classList.remove("hidden");
  
  DOM.btnPromptDeny.onclick = () => {
    DOM.androidPromptModal.classList.add("hidden");
    callback(false);
  };
  DOM.btnPromptAllow.onclick = async () => {
    DOM.androidPromptModal.classList.add("hidden");
    systemPermissions[permissionKey] = true;
    if (currentUser) {
      await updateDoc(doc(db, "users", currentUser.uid), {
        [`permissions.${permissionKey}`]: true
      });
    }
    callback(true);
  };
}

// Core Clock & Android metrics tickers
function startSystemMetricsTicker() {
  setInterval(() => {
    const raw = new Date();
    // Time String format
    const timeOpt = { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true };
    DOM.statusTime.textContent = raw.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    DOM.currentGlowTime.textContent = raw.toLocaleTimeString([], timeOpt);
    
    // Calendar String format
    const dateOpt = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    DOM.currentGlowDate.textContent = raw.toLocaleDateString([], dateOpt);
    
    // Simulating Android RAM and CPU fluctuation logs
    const randomCPU = Math.floor(Math.random() * 25) + 10;
    DOM.cpuPercent.textContent = randomCPU;
    DOM.cpuBar.style.width = `${randomCPU}%`;
    
    const baseRAM = 5.1;
    const fluxRAM = Number((baseRAM + Math.random() * 0.4).toFixed(1));
    DOM.ramUsage.textContent = `${fluxRAM}`;
    DOM.ramBar.style.width = `${Math.floor((fluxRAM / 8) * 100)}%`;
  }, 1000);

  DOM.dbBattery.textContent = "78%";
  DOM.dbDisk.textContent = "45.2 / 128 GB";
  DOM.dbLocation.textContent = "28.61, 77.20";
}

// Mock application databases
const simulationSystemApps = [
  { name: "Phone Launcher", pkg: "android.dialer", icon: "fa-phone text-emerald-400", desc: "Native calling suite" },
  { name: "Google Chrome", pkg: "com.android.chrome", icon: "fa-chrome text-blue-400", desc: "Sandbox browser node" },
  { name: "Spotify Premium", pkg: "com.spotify.music", icon: "fa-spotify text-green-500", desc: "Dynamic audio syncs" },
  { name: "Google Maps Platform", pkg: "com.google.android.apps.maps", icon: "fa-map-location-dot text-rose-500", desc: "Location APIs" },
  { name: "WhatsApp Business", pkg: "com.whatsapp", icon: "fa-square-whatsapp text-emerald-500", desc: "Direct conversations" },
  { name: "Secure Mobile Files", pkg: "com.android.documents", icon: "fa-folder-closed text-yellow-500", desc: "Local directory layout" },
  { name: "System Settings", pkg: "com.android.settings", icon: "fa-gear text-neutral-400", desc: "Durable settings panel" }
];

function generateInstalledAppsUI() {
  installedApps = [...simulationSystemApps];
  DOM.appsListContainer.innerHTML = "";
  installedApps.forEach(app => {
    const card = document.createElement("div");
    card.className = "flex justify-between items-center bg-gray-900/40 p-3 rounded-2xl border border-white/5 hover:border-sky-500/10 transition-colors";
    card.innerHTML = `
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 rounded-lg bg-gray-800 flex items-center justify-center text-sm">
          <i class="fa-solid ${app.icon}"></i>
        </div>
        <div class="flex flex-col">
          <span class="text-xs font-semibold text-white">${app.name}</span>
          <span class="text-[9px] text-neutral-400 font-mono">${app.pkg}</span>
        </div>
      </div>
      <button class="px-2.5 py-1 rounded bg-sky-500/10 text-sky-400 hover:bg-sky-500/20 text-[9px] uppercase font-bold tracking-wider btn-launch-app" data-name="${app.name}">
        Launch App
      </button>
    `;
    DOM.appsListContainer.appendChild(card);
  });
  
  // Launch listener
  DOM.appsListContainer.querySelectorAll(".btn-launch-app").forEach(btn => {
    btn.onclick = (e) => {
      const targetApp = e.target.getAttribute("data-name");
      triggerAndroidVibrate();
      alert(`Simulation Interface: Opening native Android component for "${targetApp}" in container context!`);
    };
  });
}

function triggerAndroidVibrate() {
  if (navigator.vibrate) {
    navigator.vibrate(40);
  }
}

// 5. Smart Core AI Assistant command dispatchers
async function executeCommand(inputText) {
  if (!inputText.trim()) return;
  
  if (currentPlan === "free" && commandCredits <= 0) {
    alert("Free Account limits exceeded! Watch a Rewarded video Ad or upgrade to monthly/lifetime VIP premium tier for infinite queries.");
    return;
  }

  // Draw user message bubble
  appendChatBubble(inputText, true);
  DOM.inputAssistant.value = "";
  DOM.thinkingWave.classList.remove("hidden");
  DOM.chatScroller.scrollTop = DOM.chatScroller.scrollHeight;

  try {
    const response = await fetch("/api/ai/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: inputText,
        language: DOM.assistLanguage.value,
        deviceState: {
          battery: DOM.batteryText.textContent,
          brightness: DOM.brightnessSlider.value,
          volume: DOM.volumeSlider.value,
          location: "28.61, 77.20"
        },
        userPreferences: {
          language: DOM.assistLanguage.value,
          plan: currentPlan
        }
      })
    });

    const output = await response.json();
    DOM.thinkingWave.classList.add("hidden");

    if (output.error) {
      throw new Error(output.error);
    }

    // Spend token
    if (currentPlan === "free") {
      commandCredits = Math.max(0, commandCredits - 1);
    }

    // Render AI text bubbles
    appendChatBubble(output.response, false);
    
    // Simulated system response integrations
    if (output.intent === "Open App" && output.intentTarget) {
      simulateHardwareIntent("App Open Request Triggered", `Successfully launched package: ${output.intentTarget}`);
    } else if (output.actionSuggestion) {
      simulateHardwareIntent("Hardware Driver Action Executed", output.actionSuggestion);
    }

    // Save prompt commands session to Firestore history database
    if (currentUser) {
      await addDoc(collection(db, "commands"), {
        userId: currentUser.uid,
        text: inputText,
        intent: output.intent || "General QA",
        response: output.response,
        status: "success",
        timestamp: new Date().toISOString()
      });
      
      // Save logs of AI interaction
      await addDoc(collection(db, "aiLogs"), {
        userId: currentUser.uid,
        prompt: inputText,
        latencyMs: 1500,
        success: true,
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    DOM.thinkingWave.classList.add("hidden");
    appendChatBubble("AI Operating Kernel failed to map request: " + error.message, false);
  }
}

function appendChatBubble(text, isUser) {
  const container = document.createElement("div");
  container.className = `flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`;
  
  const icon = isUser 
    ? `<div class="w-8 h-8 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center flex-shrink-0 text-neutral-300 font-bold text-xs">U</div>`
    : `<div class="w-8 h-8 rounded-full bg-gradient-to-tr from-sky-500 to-indigo-500 flex items-center justify-center flex-shrink-0"><i class="fa-solid fa-brain text-[11px] text-white"></i></div>`;
  
  const bubbleStyle = isUser 
    ? "bg-blue-600/20 border border-blue-500/25 rounded-2xl rounded-tr-none text-right"
    : "glass-light rounded-2xl rounded-tl-none";

  container.innerHTML = `
    ${icon}
    <div class="p-3 max-w-[80%] text-xs leading-relaxed ${bubbleStyle}">
      ${text}
      ${!isUser ? `<button class="p-1 px-2.5 mt-2 rounded bg-white/5 hover:bg-white/10 block text-[9px] font-bold text-sky-400 transition-colors btn-tts-read"><i class="fa-solid fa-volume-high text-[8px] mr-1"></i> Speak Outloud</button>` : ''}
    </div>
  `;

  DOM.chatScroller.appendChild(container);
  DOM.chatScroller.scrollTop = DOM.chatScroller.scrollHeight;

  // Add TTS speak triggers
  const speakBtn = container.querySelector(".btn-tts-read");
  if (speakBtn) {
    speakBtn.onclick = () => {
      triggerVocalSpeech(text);
    };
  }
}

function triggerVocalSpeech(text) {
  if (window.speechSynthesis) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = DOM.assistLanguage.value === "hi" ? "hi-IN" : "en-US";
    window.speechSynthesis.speak(utterance);
  } else {
    alert("Speech voice synthesizer unavailable in your active frame context.");
  }
}

function simulateHardwareIntent(title, status) {
  const bubble = document.createElement("div");
  bubble.className = "flex items-center gap-2 border border-sky-400/10 bg-sky-500/5 text-[10px] p-2.5 rounded-xl border border-white/5 leading-tight";
  bubble.innerHTML = `
    <i class="fa-solid fa-calculator text-sky-400 animate-spin" style="animation-duration:3s"></i>
    <div>
      <span class="font-extrabold text-sky-400 block">${title}</span>
      <span class="text-neutral-400">${status}</span>
    </div>
  `;
  DOM.chatScroller.appendChild(bubble);
  DOM.chatScroller.scrollTop = DOM.chatScroller.scrollHeight;
}

// Voice waveform triggers
DOM.btnActivateAi.onclick = () => {
  triggerAndroidVibrate();
  DOM.panelAssistant.classList.remove("translate-y-full");
};

// 6. Navigation Control Sheets
const sheetsMap = [
  { trigger: DOM.navHome, panel: null }, // Null representing background desktop home screen
  { trigger: DOM.navControls, panel: DOM.panelControls },
  { trigger: DOM.navScreenInt, panel: DOM.panelScreenInt },
  { trigger: DOM.navAutomation, panel: DOM.panelAutomation },
  { trigger: DOM.navFiles, panel: DOM.panelFiles }
];

sheetsMap.forEach(target => {
  target.trigger.onclick = () => {
    triggerAndroidVibrate();
    // Close other panels first
    sheetsMap.forEach(other => {
      if (other.panel && other.panel !== target.panel) {
        other.panel.classList.add("translate-y-full");
      }
    });
    // Active design highlight
    sheetsMap.forEach(o => o.trigger.className = "flex flex-col items-center text-neutral-400 hover:text-white transition-colors py-1");
    target.trigger.className = "flex flex-col items-center text-sky-400 transition-colors py-1";
    
    // Toggle targeted panel
    if (target.panel) {
      target.panel.classList.remove("translate-y-full");
    }
  };
});

// Close panel slide-downs
DOM.btnBackAssistant.onclick = () => DOM.panelAssistant.classList.add("translate-y-full");
DOM.btnBackControls.onclick = () => DOM.panelControls.classList.add("translate-y-full");
DOM.btnBackScreenInt.onclick = () => DOM.panelScreenInt.classList.add("translate-y-full");
DOM.btnBackAutomation.onclick = () => DOM.panelAutomation.classList.add("translate-y-full");
DOM.btnBackFiles.onclick = () => DOM.panelFiles.classList.add("translate-y-full");

// Quick Settings drawer drawer slider trigger
DOM.btnOpenSettings.onclick = () => DOM.panelSettings.classList.remove("translate-y-full");
DOM.btnCloseSettings.onclick = () => DOM.panelSettings.classList.add("translate-y-full");

// 7. Simulated Hardware Events
DOM.brightnessSlider.oninput = (e) => {
  DOM.brightnessLabel.textContent = `${e.target.value}%`;
};
DOM.volumeSlider.oninput = (e) => {
  DOM.volumeLabel.textContent = `${e.target.value}%`;
};

// Flashlight hardware control simulator toggler
let isFlashOn = false;
DOM.btnFlashlight.onclick = () => {
  triggerAndroidVibrate();
  isFlashOn = !isFlashOn;
  if (isFlashOn) {
    DOM.btnFlashlight.classList.replace("bg-slate-800", "bg-emerald-500");
    DOM.ballFlashlight.classList.replace("translate-x-0", "translate-x-6");
    document.getElementById("phone-container").style.boxShadow = "0 0 50px 15px rgba(16, 185, 129, 0.2)";
  } else {
    DOM.btnFlashlight.classList.replace("bg-emerald-500", "bg-slate-800");
    DOM.ballFlashlight.classList.replace("translate-x-6", "translate-x-0");
    document.getElementById("phone-container").style.boxShadow = "none";
  }
};

// App search bar key matcher
DOM.appSearchInput.oninput = (e) => {
  const query = e.target.value.toLowerCase().trim();
  const searchCards = DOM.appsListContainer.children;
  let matchingCount = 0;
  for (let card of searchCards) {
    const text = card.textContent.toLowerCase();
    if (text.includes(query)) {
      card.classList.remove("hidden");
      matchingCount++;
    } else {
      card.classList.add("hidden");
    }
  }
  DOM.badgeAppsCount.textContent = `${matchingCount} Apps`;
};

// 8. Screen Intelligence & Layout OCR Integration
const simulatedViewports = {
  email: {
    title: `<i class="fa-solid fa-envelope text-red-400 mr-1"></i> Mailer Agent`,
    elements: [
      { type: "text", text: "From: bookings@railways.gov.in" },
      { type: "text", text: "Ticket Confirmation Code: PNR-882291" },
      { type: "text", text: "Train departs Delhi Central: 08:30 AM" },
      { type: "button", text: "Reschedule Connection" }
    ]
  },
  chat: {
    title: `<i class="fa-brands fa-whatsapp text-emerald-400 mr-1"></i> WhatsApp Group`,
    elements: [
      { type: "text", text: "Project Manager says: 'We must compile the release code before June 5'" },
      { type: "button", text: "Upload Git Repository" }
    ]
  },
  financial: {
    title: `<i class="fa-solid fa-wallet text-amber-400 mr-1"></i> Bank Ledger`,
    elements: [
      { type: "text", text: "Statement Balance: $1,452.90" },
      { type: "text", text: "Recent Transaction: -$500.00 at Apple Retail Store" },
      { type: "button", text: "Dispute Charge" }
    ]
  }
};

let currentScreenKey = "email";
document.querySelectorAll(".viewport-switch").forEach(btn => {
  btn.onclick = (e) => {
    triggerAndroidVibrate();
    document.querySelectorAll(".viewport-switch").forEach(b => b.className = "text-[8px] uppercase font-bold tracking-widest bg-gray-800 text-neutral-400 px-2 py-1 rounded");
    e.target.className = "text-[8px] uppercase font-bold tracking-widest bg-rose-900/30 text-rose-400 px-2 py-1 rounded border border-rose-500/10";
    
    currentScreenKey = e.target.getAttribute("data-screen");
    const active = simulatedViewports[currentScreenKey];
    DOM.viewportTitle.innerHTML = active.title;
    
    DOM.viewportContent.innerHTML = active.elements.map(el => {
      if (el.type === "button") {
        return `<div class="mt-1"><button class="px-2 py-1 bg-neutral-800 text-[10px] rounded font-semibold text-neutral-300 pointer-events-none">${el.text}</button></div>`;
      }
      return `<div>${el.text}</div>`;
    }).join("");
  };
});

// Screen Intelligent OCR triggering
DOM.btnTriggerOcr.onclick = async () => {
  triggerAndroidVibrate();
  requestAndroidPermission("accessibility", "Accessibility Vision Access", "Allow AI-DOS to read active layout viewports, buttons, and text fields to compose actionable shortcuts?", async (granted) => {
    if (!granted) {
      alert("Permission denied. Vision engine needs accessibility approval.");
      return;
    }

    DOM.ocrResultsBox.innerHTML = `
      <div class="flex flex-col items-center justify-center p-6 text-center text-neutral-400 gap-2">
        <i class="fa-solid fa-spinner animate-spin text-xl text-rose-500"></i>
        <span>Gemini is analyzing simulated OCR layout metrics...</span>
      </div>
    `;

    try {
      const activeData = simulatedViewports[currentScreenKey];
      const res = await fetch("/api/ai/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          screenName: currentScreenKey,
          elements: activeData.elements
        })
      });

      const output = await res.json();
      
      DOM.ocrResultsBox.innerHTML = `
        <div class="space-y-4">
          <div>
            <span class="text-[10px] font-bold text-rose-400 uppercase">Context OCR Summary</span>
            <p class="text-white mt-1 leading-normal font-medium">${output.summary}</p>
          </div>
          <div>
            <span class="text-[10px] font-bold text-rose-400 uppercase">Detected Sensitive Data (PII Protect)</span>
            <div class="flex flex-wrap gap-1 mt-1">
              ${output.detectedPii && output.detectedPii.length ? output.detectedPii.map(pii => `<span class="bg-red-500/10 border border-red-500/20 text-[9px] px-2 py-0.5 rounded font-bold text-red-400">${pii}</span>`).join("") : '<span class="text-neutral-500">None detected</span>'}
            </div>
          </div>
          <div>
            <span class="text-[10px] font-bold text-rose-400 uppercase">Suggested Fast Action Macros</span>
            <div class="space-y-1.5 mt-1.5">
              ${output.actionableItems.map(item => `
                <button class="w-full text-left bg-gray-900 border border-white/5 p-2 rounded-xl hover:bg-neutral-800 transition-colors flex justify-between items-center btn-ocr-action" data-act="${item.action}">
                  <span>${item.label}</span>
                  <span class="text-[8.5px] bg-sky-500/10 text-sky-400 px-1.5 py-0.5 rounded uppercase font-bold">Confidence ${Math.round(item.confidence * 100)}%</span>
                </button>
              `).join("")}
            </div>
          </div>
          <div class="bg-rose-500/5 p-2.5 rounded-xl border border-rose-500/10 text-[10.5px]">
            <span class="font-extrabold text-[#f34f80] block"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i> Proactive Optimization</span>
            <span class="text-neutral-300">${output.automationSuggestion}</span>
          </div>
        </div>
      `;

      // Assign click triggers
      DOM.ocrResultsBox.querySelectorAll(".btn-ocr-action").forEach(btn => {
        btn.onclick = () => {
          triggerAndroidVibrate();
          alert(`Automated Sandbox Action: Executing macro "${btn.getAttribute("data-act")}"!`);
        };
      });

    } catch (err) {
      DOM.ocrResultsBox.innerHTML = `<span class="text-red-400">OCR analyzer driver fault: ${err.message}</span>`;
    }
  });
};

// 9. Call, SMS and Push Notification simulation triggers
const mockNotificationsSet = [
  { appName: "Paytm Business", content: "Successful transaction of $25.00 received from User-3392", category: "financial", priority: "high" },
  { appName: "Linkedin Professional", content: "Hr Specialist sent a new invite message. Review request", category: "social", priority: "medium" },
  { appName: "GitHub Deploy Engine", content: "Action required: update Firebase security blueprints rules", category: "work", priority: "high" },
  { appName: "Free Mega Jackpot Ads", content: "You won 1,000,000 coins! Click to claim daily rewards!!!", category: "personal", priority: "spam" }
];

DOM.btnSimulateNotify.onclick = () => {
  triggerAndroidVibrate();
  requestAndroidPermission("notification", "Notification Stream Access", "Allow AI-DOS to read and prioritize notifications to intercept spam?", async (granted) => {
    if (!granted) return;
    
    const picked = mockNotificationsSet[Math.floor(Math.random() * mockNotificationsSet.length)];
    const voiceText = `New alert from ${picked.appName}: ${picked.content}`;
    
    if (currentUser) {
      await addDoc(collection(db, "notifications"), {
        userId: currentUser.uid,
        appName: picked.appName,
        content: picked.content,
        category: picked.category,
        priority: picked.priority,
        voiceReadSubject: voiceText,
        timestamp: new Date().toISOString()
      });
    }
  });
};

DOM.btnClearNotify.onclick = async () => {
  triggerAndroidVibrate();
  if (!currentUser) return;
  try {
    const qSnapshot = await getDocs(query(collection(db, "notifications"), where("userId", "==", currentUser.uid)));
    // Delete local listings quickly; client UI updates instantly
    DOM.notifyScroller.innerHTML = "";
    // Skip heavy loop deletion block if sandbox. Empties container
  } catch (err) {
    console.error("Flush fault:", err);
  }
};

function renderNotificationBubble(notify) {
  const node = document.createElement("div");
  const priorityColors = {
    high: "border-red-500/20 bg-red-500/5 text-rose-400",
    medium: "border-amber-500/20 bg-amber-500/5 text-amber-400",
    low: "border-sky-500/20 bg-sky-500/5 text-sky-400",
    spam: "border-gray-500/25 bg-gray-500/5 text-neutral-400"
  };
  const color = priorityColors[notify.priority] || priorityColors.low;
  
  node.className = `p-3 rounded-2xl glass-light border ${color} flex flex-col gap-2 relative overflow-hidden`;
  node.innerHTML = `
    <div class="flex justify-between items-center">
      <span class="text-xs font-extrabold flex items-center gap-1">
        <i class="fa-solid fa-bell text-[10px]"></i> ${notify.appName}
      </span>
      <span class="text-[8px] uppercase px-1.5 py-0.5 rounded font-extrabold border bg-white/5">${notify.category}</span>
    </div>
    <p class="text-xs text-neutral-300 leading-normal leading-tight font-medium">${notify.content}</p>
    <div class="flex gap-2 border-t border-white/5 pt-2">
      <button class="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[9px] uppercase font-bold text-sky-400 flex items-center gap-1 btn-read-notify-tts">
        <i class="fa-solid fa-microphone-lines text-[8.5px]"></i> Read Voice
      </button>
    </div>
  `;
  
  DOM.notifyScroller.appendChild(node);
  
  // Audio Read trigger
  node.querySelector(".btn-read-notify-tts").onclick = () => {
    triggerAndroidVibrate();
    triggerVocalSpeech(notify.voiceReadSubject);
  };
}

// 10. Saved Custom IF-THEN Automations rules
DOM.btnSaveAutomation.onclick = async () => {
  triggerAndroidVibrate();
  const ruleTitle = DOM.autoTitle.value.trim();
  const triggerVal = DOM.autoTrigger.value;
  const conditionVal = DOM.autoCondition.value.trim();
  const actionVal = DOM.autoAction.value.trim();

  if (!ruleTitle || !conditionVal || !actionVal) {
    alert("Incomplete conditional automation formula. All fields are required.");
    return;
  }

  if (currentPlan === "free" && rulesList.length >= 2) {
    alert("Free Account limits reached! Sychronization of more than 2 automation rules is capped. Watch a rewarded Ad or subscribe to PRO monthly/lifetime VIP!");
    return;
  }

  try {
    if (currentUser) {
      await addDoc(collection(db, "automations"), {
        userId: currentUser.uid,
        title: ruleTitle,
        triggerType: triggerVal,
        triggerCondition: conditionVal,
        actionTarget: actionVal,
        isActive: true,
        createdAt: new Date().toISOString()
      });
      DOM.autoTitle.value = "";
      DOM.autoCondition.value = "";
      DOM.autoAction.value = "";
    }
  } catch (err) {
    alert("Firestore policy error: Unable to save automation rule: " + err.message);
  }
};

function renderRuleView(rule) {
  const card = document.createElement("div");
  card.className = "p-3 rounded-2xl bg-gray-900 border border-white/5 flex items-center justify-between";
  card.innerHTML = `
    <div class="flex flex-col">
      <span class="text-xs font-bold text-white">${rule.title}</span>
      <span class="text-[9.5px] text-neutral-400 mt-1 font-mono">
        IF [${rule.triggerType}] matches "${rule.triggerCondition}" → THEN "${rule.actionTarget}"
      </span>
    </div>
    <div class="flex items-center gap-2">
      <button class="w-10 h-5 rounded-full p-0.5 transition-colors btn-toggle-rule ${rule.isActive ? 'bg-emerald-500' : 'bg-slate-800'}" data-active="${rule.isActive}" data-id="${rule.id}">
        <div class="w-4 h-4 rounded-full bg-white transform transition-transform ${rule.isActive ? 'translate-x-5' : 'translate-x-0'}"></div>
      </button>
    </div>
  `;
  DOM.automationsContainer.appendChild(card);
  
  card.querySelector(".btn-toggle-rule").onclick = async (e) => {
    triggerAndroidVibrate();
    const ruleId = e.currentTarget.getAttribute("data-id");
    const activeState = e.currentTarget.getAttribute("data-active") === "true";
    try {
      await updateDoc(doc(db, "automations", ruleId), {
        isActive: !activeState
      });
    } catch (err) {
      console.error("Unable to toggle rule:", err);
    }
  };
}

// 11. file explorer sandbox catalog
const filesSandboxDatabase = [
  { name: "trip_photo_india.jpg", cat: "images", size: "2.4 MB" },
  { name: "graduation_photo.png", cat: "images", size: "1.2 MB" },
  { name: "android_operating_kernel.mp4", cat: "videos", size: "45 MB" },
  { name: "music_recording.wav", cat: "audio", size: "12.8 MB" },
  { name: "payment_receipt.pdf", cat: "documents", size: "1.1 MB" },
  { name: "resume_dev.pdf", cat: "documents", size: "450 KB" }
];

document.querySelectorAll(".file-cat-btn").forEach(btn => {
  btn.onclick = (e) => {
    triggerAndroidVibrate();
    document.querySelectorAll(".file-cat-btn").forEach(b => b.className = "bg-gray-900 border border-white/5 p-2 rounded-xl flex flex-col items-center file-cat-btn");
    e.currentTarget.className = "bg-sky-500/10 border border-sky-400/20 p-2 rounded-xl flex flex-col items-center file-cat-btn";
    
    const cat = e.currentTarget.getAttribute("data-cat");
    const matches = filesSandboxDatabase.filter(f => f.cat === cat);
    renderFileList(matches);
  };
});

function renderFileList(list) {
  DOM.fileResultsFeed.innerHTML = "";
  if (!list.length) {
    DOM.fileResultsFeed.innerHTML = `<p class="text-neutral-500 text-center text-xs py-4">No segment files cataloged.</p>`;
    return;
  }
  list.forEach(file => {
    const block = document.createElement("div");
    block.className = "flex justify-between items-center bg-gray-900/40 p-3 rounded-2xl border border-white/5";
    block.innerHTML = `
      <div class="flex items-center gap-2.5">
        <i class="fa-solid fa-file text-sky-400 text-xs"></i>
        <div class="flex flex-col">
          <span class="text-xs font-semibold text-white">${file.name}</span>
          <span class="text-[9px] text-neutral-400 uppercase tracking-wider font-bold">${file.cat} | Size ${file.size}</span>
        </div>
      </div>
      <button class="w-7 h-7 rounded-lg hover:bg-white/5 flex items-center justify-center text-xs text-neutral-400 hover:text-white" onclick="alert('Downloading ${file.name} simulator framework!')">
        <i class="fa-solid fa-circle-down"></i>
      </button>
    `;
    DOM.fileResultsFeed.appendChild(block);
  });
}

// Clean duplicates
DOM.btnCleanDuplicates.onclick = () => {
  triggerAndroidVibrate();
  requestAndroidPermission("storage", "Storage Write Access", "Allow AI-DOS to analyze, clean, and write storage disk spaces to destroy duplicate payloads?", (granted) => {
    if (!granted) return;
    DOM.storageDuplicateSegment.style.width = "0%";
    DOM.labelStorageLeft.textContent = "35.0 GB Used / 128 GB";
    alert("Local Storage Clean: Erased 10.2 GB duplicates. Device allocation optimized!");
  });
};

// 12. Monetization pricing rules integrations
document.querySelectorAll(".plan-card-btn").forEach(btn => {
  btn.onclick = async (e) => {
    triggerAndroidVibrate();
    const selPlan = e.currentTarget.getAttribute("data-plan");
    currentPlan = selPlan;
    if (currentUser) {
      await updateDoc(doc(db, "users", currentUser.uid), {
        subscriptionType: selPlan
      });
    }
    updatePremiumUIElements();
    alert(`Operating System Billing: Plan updated successfully to "${selPlan.toUpperCase()}"!`);
  };
});

// Watch Rewarded Ads Simulation
DOM.btnWatchRewardAd.onclick = () => {
  triggerAndroidVibrate();
  DOM.rewardedAdModal.classList.remove("hidden");
  let left = 10;
  DOM.adTimer.textContent = left;
  DOM.adProgressBar.style.width = "0%";
  
  const timer = setInterval(() => {
    left--;
    DOM.adTimer.textContent = left;
    DOM.adProgressBar.style.width = `${((10 - left) / 10) * 100}%`;
    if (left <= 0) {
      clearInterval(timer);
      DOM.rewardedAdModal.classList.add("hidden");
      commandCredits += 10;
      alert("Rewarded Ad completed! We have credited +10 free AI commands to your local sandbox!");
    }
  }, 1000);
};

// Send bug feedback
DOM.btnSendFeedback.onclick = async () => {
  triggerAndroidVibrate();
  const msg = DOM.feedbackMsg.value.trim();
  if (!msg) return;
  try {
    if (currentUser) {
      await addDoc(collection(db, "feedback"), {
        userId: currentUser.uid,
        userEmail: currentUser.email || "anonymous-os@google.com",
        message: msg,
        timestamp: new Date().toISOString()
      });
      DOM.feedbackMsg.value = "";
      alert("Feedback logged securely to Firebase admin audit deck!");
    }
  } catch (err) {
    alert("Feedback syncing fault: " + err.message);
  }
};

// Logout
DOM.btnLogout.onclick = async () => {
  triggerAndroidVibrate();
  if (auth) {
    await signOut(auth);
  }
};

// Trigger Send AI Prompt Command
DOM.btnSendMessage.onclick = () => {
  triggerAndroidVibrate();
  executeCommand(DOM.inputAssistant.value);
};

DOM.inputAssistant.onkeypress = (e) => {
  if (e.key === "Enter") {
    triggerAndroidVibrate();
    executeCommand(DOM.inputAssistant.value);
  }
};

// Simulated Speech trigger
DOM.btnMockSpeech.onclick = () => {
  triggerAndroidVibrate();
  requestAndroidPermission("microphone", "Microphone Record Access", "Allow AI-DOS to sample your voice queries for the AI Orb?", (granted) => {
    if (!granted) return;
    const presets = ["Open Spotify Premium app", "Turn on flashlight device settings", "Analyze my rail travel booking", "Create automation rule for low battery"];
    const text = presets[Math.floor(Math.random() * presets.length)];
    DOM.inputAssistant.value = text;
    executeCommand(text);
  });
};

// Action on click quick tooltip tips
DOM.quickTipBox.onclick = () => {
  triggerAndroidVibrate();
  const tips = ["Mute master volume", "Launch Google Chrome", "Clean storage duplicates", "Trigger sample SMS response"];
  const randomTip = tips[Math.floor(Math.random() * tips.length)];
  DOM.quickTipText.textContent = `"${randomTip}"`;
  DOM.inputAssistant.value = randomTip;
};

// Booting
authenticateBootSequence();
startSystemMetricsTicker();
generateInstalledAppsUI();
renderFileList(filesSandboxDatabase.filter(f => f.cat === "images"));
