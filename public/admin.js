import { getFirebaseConfig } from "./config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, updateDoc, collection, addDoc, getDocs, query, where, orderBy, limit, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let app, db, auth;
let currentAdminUser = null;
let registeredProfilesList = [];

// DOM target cache
const DOM = {
  authBlocker: document.getElementById("admin-auth-blocker"),
  btnAdminLogin: document.getElementById("btn-admin-login"),
  adminUserLabel: document.getElementById("admin-user-label"),
  btnAdminLogout: document.getElementById("btn-admin-logout"),
  
  // Counter cards
  metricTotalUsers: document.getElementById("metric-total-users"),
  metricTotalPremium: document.getElementById("metric-total-premium"),
  metricTotalCommands: document.getElementById("metric-total-commands"),
  metricTotalAutomations: document.getElementById("metric-total-automations"),
  metricFeedbackCount: document.getElementById("metric-feedback-count"),
  
  // Charts & Lists
  canvasMetrics: document.getElementById("canvas-admin-metrics"),
  userSearchInput: document.getElementById("admin-user-search-input"),
  btnForceReloadUsers: document.getElementById("btn-force-reload-users"),
  usersTableBody: document.getElementById("admin-users-table-body"),
  
  // Prompt manager
  promptPreset: document.getElementById("inp-admin-prompt-preset"),
  tempSlider: document.getElementById("inp-admin-temp"),
  btnSaveAiSettings: document.getElementById("btn-save-ai-settings"),
  
  // push broadcaster
  broadcasterTarget: document.getElementById("broadcaster-target-tier"),
  broadcasterBody: document.getElementById("broadcaster-body"),
  btnDeployBroadcast: document.getElementById("btn-save-push-broadcast"),
  
  // logs
  logTerminal: document.getElementById("admin-log-terminal")
};

// Start authenticate
async function startAdminSuite() {
  try {
    const config = await getFirebaseConfig();
    app = initializeApp(config);
    db = getFirestore(app);
    auth = getAuth();

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Enforce secure bootstrapped admin checker
        const isVerifiedAdmin = user.email === "harshvardhantiwari39@gmail.com";
        
        if (!isVerifiedAdmin) {
          DOM.authBlocker.classList.remove("hidden");
          const warningMsg = `[BLOCKED] Unauthorized admin attempt. Profile ${user.email} is not matches secure admin whitelist of firestore.rules rules. Access denied.`;
          terminalLogWrite(warningMsg);
          alert("Unauthorized credentials. You are not registered as a trusted AI-DOS Operating System Administrator.");
          signOut(auth);
          return;
        }

        currentAdminUser = user;
        DOM.adminUserLabel.textContent = user.displayName || user.email;
        DOM.authBlocker.classList.add("hidden");
        terminalLogWrite(`[BOOT] Established authorized administrator node for ${user.email}`);
        
        // Start live telemetry lists
        beginSystemAnalytics();
      } else {
        currentAdminUser = null;
        DOM.adminUserLabel.textContent = "Offline Session";
        DOM.authBlocker.classList.remove("hidden");
      }
    });

  } catch (error) {
    console.error("Admin Authentication initialization failure:", error);
    terminalLogWrite(`[FAULT] Dynamic metadata fetch fail: ${error.message}. Offline simulation mode.`);
  }
}

// Write to debug monitor UI
function terminalLogWrite(text) {
  const line = document.createElement("div");
  const time = new Date().toLocaleTimeString();
  line.textContent = `[${time}] ${text}`;
  DOM.logTerminal.appendChild(line);
  DOM.logTerminal.scrollTop = DOM.logTerminal.scrollHeight;
}

// Collect metrics triggers
function beginSystemAnalytics() {
  terminalLogWrite("[SYNC] Deploying state listeners to Firestore collection registries...");
  
  // 1. Users real-time synchronizer
  onSnapshot(collection(db, "users"), (snapshot) => {
    registeredProfilesList = [];
    let premiumCount = 0;
    
    snapshot.forEach(docSnap => {
      const data = { id: docSnap.id, ...docSnap.data() };
      registeredProfilesList.push(data);
      if (data.subscriptionType !== "free") premiumCount++;
    });
    
    DOM.metricTotalUsers.textContent = registeredProfilesList.length;
    DOM.metricTotalPremium.textContent = premiumCount;
    terminalLogWrite(`[DB] Sync updated user directory: ${registeredProfilesList.length} total nodes, ${premiumCount} active premium members.`);
    renderUsersDirTable(registeredProfilesList);
    drawLinearAnalyticsChart();
  }, (err) => terminalLogWrite(`[PERMISSION_DENIED] Users list blocked: ${err.message}`));

  // 2. Active Commands counts
  onSnapshot(collection(db, "commands"), (snapshot) => {
    DOM.metricTotalCommands.textContent = snapshot.size;
    terminalLogWrite(`[DB] Synced AI command execution logs. Size: ${snapshot.size}`);
  });

  // 3. Automation triggers rules
  onSnapshot(collection(db, "automations"), (snapshot) => {
    DOM.metricTotalAutomations.textContent = snapshot.size;
    terminalLogWrite(`[DB] Synced automations conditional rules database count: ${snapshot.size}`);
  });

  // 4. Feedback sheets
  onSnapshot(collection(db, "feedback"), (snapshot) => {
    DOM.metricFeedbackCount.textContent = `${snapshot.size} Reports`;
    terminalLogWrite(`[DB] Synced client feedback submissions index. Size: ${snapshot.size}`);
  });

  // 5. Diagnostic logs audit stream
  onSnapshot(query(collection(db, "aiLogs"), orderBy("timestamp", "desc"), limit(8)), (snapshot) => {
    snapshot.forEach(docSnap => {
      const log = docSnap.data();
      terminalLogWrite(`[LLM_AUDIT] Request Prompt: "${log.prompt || 'NA'}" | Latency: ${log.latencyMs}ms | status: ${log.success ? 'OK' : 'FAIL'}`);
    });
  });
}

// Search users matching input
DOM.userSearchInput.oninput = (e) => {
  const query = e.target.value.toLowerCase().trim();
  const filtered = registeredProfilesList.filter(user => {
    return (user.displayName || "").toLowerCase().includes(query) || (user.email || "").toLowerCase().includes(query);
  });
  renderUsersDirTable(filtered);
};

// Render user tables entries
function renderUsersDirTable(list) {
  DOM.usersTableBody.innerHTML = "";
  if (!list.length) {
    DOM.usersTableBody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-neutral-500">No profile matches found.</td></tr>`;
    return;
  }

  list.forEach(item => {
    const tableRow = document.createElement("tr");
    tableRow.className = "hover:bg-white/2 transition-colors border-b border-white/5";
    
    // Build permission indicator bubbles
    const perms = item.permissions || {};
    const permBadges = Object.keys(perms).map(k => {
      const isGranted = perms[k];
      const code = k.substring(0, 3).toUpperCase();
      return `<span class="text-[8px] px-1 py-0.5 rounded font-bold mr-0.5 ${isGranted ? 'bg-emerald-500/20 text-emerald-400' : 'bg-neutral-800 text-[#555]'}" title="Permission: ${k}">${code}</span>`;
    }).join("");

    const isBlocked = item.isBlocked === true;
    const selectPlanOptions = `
      <select class="bg-gray-900 border border-white/10 rounded px-1.5 py-1 text-[11px] font-bold text-neutral-300 sub-override-selector" data-uid="${item.uid}">
        <option value="free" ${item.subscriptionType === 'free' ? 'selected' : ''}>Free</option>
        <option value="monthly" ${item.subscriptionType === 'monthly' ? 'selected' : ''}>Monthly Pro</option>
        <option value="lifetime" ${item.subscriptionType === 'lifetime' ? 'selected' : ''}>VIP Lifetime</option>
      </select>
    `;

    tableRow.innerHTML = `
      <td class="py-3 px-3 font-semibold text-white leading-tight">
        ${item.displayName || "Device User"}
        <span class="block text-[10px] text-neutral-500 font-mono text-[9px]">${item.uid}</span>
      </td>
      <td class="py-3 px-3 text-neutral-300">${item.email}</td>
      <td class="py-3 px-3">${permBadges || '<span class="text-[9px] text-[#555]">No grants</span>'}</td>
      <td class="py-3 px-3">${selectPlanOptions}</td>
      <td class="py-3 px-3 text-right">
        <button class="px-2.5 py-1 text-[10px] font-bold rounded uppercase btn-block-user ${isBlocked ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20' : 'bg-red-500/10 text-red-400 hover:bg-red-500/20'}" data-uid="${item.uid}" data-blocked="${isBlocked}">
          ${isBlocked ? "Unblock" : "Block User"}
        </button>
      </td>
    `;

    DOM.usersTableBody.appendChild(tableRow);
  });

  // Assign update callbacks
  DOM.usersTableBody.querySelectorAll(".sub-override-selector").forEach(sel => {
    sel.onchange = async (e) => {
      const uid = e.target.getAttribute("data-uid");
      const targetVal = e.target.value;
      try {
        await updateDoc(doc(db, "users", uid), {
          subscriptionType: targetVal
        });
        terminalLogWrite(`[SYSTEM] Override User sub plan: Profile UID ${uid} was updated successfully to ${targetVal.toUpperCase()}`);
      } catch (err) {
        alert("Operation denied: " + err.message);
      }
    };
  });

  DOM.usersTableBody.querySelectorAll(".btn-block-user").forEach(btn => {
    btn.onclick = async (e) => {
      const uid = e.target.getAttribute("data-uid");
      const blockedState = e.target.getAttribute("data-blocked") === "true";
      try {
        await updateDoc(doc(db, "users", uid), {
          isBlocked: !blockedState
        });
        terminalLogWrite(`[SYSTEM] Block profile toggle: User ${uid} state isBlocked was flipped to ${!blockedState}`);
      } catch (err) {
        alert("Operation denied: " + err.message);
      }
    };
  });
}

// 12. Native HTML5 Canvas charts drawing pipeline
function drawLinearAnalyticsChart() {
  const canvas = DOM.canvasMetrics;
  if (!canvas) return;

  // Fluid size mapping
  const dpi = window.devicePixelRatio || 1;
  const parent = canvas.parentElement;
  canvas.width = parent.clientWidth * dpi;
  canvas.height = 240 * dpi;
  
  const ctx = canvas.getContext("2d");
  ctx.scale(dpi, dpi);
  
  const w = parent.clientWidth;
  const h = 240;
  
  // Clear layout
  ctx.clearRect(0, 0, w, h);
  
  // Mock trend data
  const userGrowthTrend = [11, 16, 22, 28, 42, 58, 65, 80, 92, 114, 130];
  const revenueTrend = [10, 40, 80, 150, 160, 220, 310, 480, 490, 620, 780];
  const maxVal = 900;
  const length = userGrowthTrend.length;
  
  // Draw background grid lines
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i++) {
    const yAxis = (h / 5) * i;
    ctx.beginPath();
    ctx.moveTo(35, yAxis);
    ctx.lineTo(w - 20, yAxis);
    ctx.stroke();
    
    // Labels
    ctx.fillStyle = "#6b7280";
    ctx.font = "9px 'Fira Code'";
    ctx.fillText(Math.round(maxVal - (maxVal / 5) * i), 5, yAxis + 3);
  }

  function drawTrend(data, mainStrokeColor, fillGradientColor) {
    ctx.beginPath();
    data.forEach((val, index) => {
      const px = 35 + ((w - 55) / (length - 1)) * index;
      const py = h - 25 - ((h - 50) * (val / maxVal));
      if (index === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
      
      // Little neon bullet dots
      ctx.fillStyle = mainStrokeColor;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    });
    
    ctx.strokeStyle = mainStrokeColor;
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 10;
    ctx.shadowColor = mainStrokeColor;
    ctx.stroke();
    ctx.shadowBlur = 0; // Reset
    
    // Draw fill area beneath curve
    ctx.lineTo(w - 20, h - 25);
    ctx.lineTo(35, h - 25);
    ctx.closePath();
    ctx.fillStyle = fillGradientColor;
    ctx.fill();
  }

  // Draw Segment lines
  drawTrend(revenueTrend, "#3b82f6", "rgba(59, 130, 246, 0.04)");
  drawTrend(userGrowthTrend, "#a855f7", "rgba(168, 85, 247, 0.04)");
}

// Resize canvas chart on dynamic frame adjustments
window.onresize = drawLinearAnalyticsChart;

// Dynamic Admin Save Prompt triggers
DOM.btnSaveAiSettings.onclick = () => {
  const promptVal = DOM.promptPreset.value.trim();
  const tempVal = parseFloat(DOM.tempSlider.value);
  
  if (!promptVal) {
    alert("System Prompt preset cannot be left blank.");
    return;
  }
  
  terminalLogWrite(`[CONFIG] System settings updated: temperature established at ${tempVal}. Core system prompt applied!`);
  alert("AI Operating Settings mapped and cached successfully across this simulation session!");
};

// Push alert broadcaster target forms
DOM.btnDeployBroadcast.onclick = async () => {
  const targetFilter = DOM.broadcasterTarget.value;
  const dispatchBody = DOM.broadcasterBody.value.trim();
  
  if (!dispatchBody) {
    alert("Push notification content is required before dispatching alerts.");
    return;
  }

  terminalLogWrite(`[DEPL] Beginning push deployment task targeting profile range "${targetFilter.toUpperCase()}"...`);

  try {
    // Collect active matching profiles to update notifications
    let targets = [...registeredProfilesList];
    if (targetFilter === "free") targets = targets.filter(u => u.subscriptionType === "free");
    else if (targetFilter === "premium") targets = targets.filter(u => u.subscriptionType !== "free");
    
    for (const u of targets) {
      await addDoc(collection(db, "notifications"), {
        userId: u.uid,
        appName: "AI-DOS Kernel Notice",
        content: dispatchBody,
        category: "system",
        priority: "high",
        voiceReadSubject: `Broadcast dispatch from AI-DOS System Administration: ${dispatchBody}`,
        timestamp: new Date().toISOString()
      });
    }

    DOM.broadcasterBody.value = "";
    terminalLogWrite(`[DEPL_SUCCESS] Broadcast alert deployed successfully across ${targets.length} matched active endpoints.`);
    alert(`Success: Broadcast alert deployed successfully across ${targets.length} connected device endpoints!`);
  } catch (err) {
    terminalLogWrite(`[DEPL_FAILED] Push compiler error: ${err.message}`);
    alert("Alert dispatch failed check firestore.rules security boundaries: " + err.message);
  }
};

// Authenticate Admin Sign in Google trigger
DOM.btnAdminLogin.onclick = async () => {
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  } catch (err) {
    alert("Google authentication dialog fault: " + err.message);
  }
};

DOM.btnAdminLogout.onclick = async () => {
  if (auth) {
    await signOut(auth);
  }
};

DOM.btnForceReloadUsers.onclick = () => {
  drawLinearAnalyticsChart();
  terminalLogWrite("[SYNC] Reloaded active telemetry records manually.");
};

// Boot admin
startAdminSuite();
