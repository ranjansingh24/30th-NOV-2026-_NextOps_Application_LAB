let currentTelemetry = null;
let selectedCycle = 'All Systems';
let selectedNodeId = null;
let refreshTimer = null;
const collapsedGroups = new Set();

const el = (id) => document.getElementById(id);

function showToast(msg) {
  const toast = el('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add('hidden'), 2600);
}

async function fetchTelemetry() {
  try {
    const res = await fetch('/api/telemetry');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    currentTelemetry = data;
    el('sync-state').textContent = data.dbConnected ? 'PostgreSQL Live' : 'Connected';
    renderTelemetry(data);
  } catch (err) {
    el('sync-state').textContent = 'Reconnecting...';
  }
}

function renderTelemetry(data) {
  const { kpis, schematic, nodes } = data;
  el('hdr-mw').textContent = Math.round(kpis.netGenerationMw);
  el('kpi-mw').textContent = `${kpis.netGenerationMw.toFixed(1)} MW`;
  el('kpi-load').textContent = `${kpis.baseLoadPct}% Base Load`;
  el('kpi-temp').textContent = `${kpis.steamTempC.toFixed(1)}°C`;
  el('kpi-bar').textContent = `• ${kpis.steamPressureBar.toFixed(1)} bar`;
  el('kpi-eff').textContent = `${kpis.cycleEfficiencyPct.toFixed(1)}%`;
  el('kpi-heat').textContent = `• ${kpis.heatRateKjKwh.toLocaleString()} kJ/kWh`;
  el('kpi-health').textContent = `${kpis.unitHealthPct.toFixed(1)}%`;
  el('kpi-freq').textContent = `• ${kpis.gridFreqHz.toFixed(2)} Hz Sync`;

  el('svg-coal').textContent = `${schematic.coalTph.toFixed(1)} T/h • ${schematic.coalLoadPct}%`;
  el('svg-nox').textContent = `${schematic.flueNox} mg/Nm³ Clean`;
  el('svg-boiler').textContent = `${schematic.furnaceTemp.toLocaleString()}°C • ${schematic.boilerFlow.toLocaleString()} T/h`;
  el('svg-steam').textContent = `${schematic.steamTemp.toFixed(1)}°C • ${schematic.steamPressure.toFixed(1)} bar`;
  el('svg-turbine').textContent = `${schematic.turbineRpm.toLocaleString()} RPM • ${schematic.turbineVib} mm/s`;
  el('svg-gen').textContent = `${schematic.generatorMw.toFixed(1)} MW • ${schematic.gridFreq.toFixed(2)} Hz`;
  el('svg-condenser').textContent = `${schematic.condenserVac.toFixed(1)} kPa Vacuum`;
  el('svg-river').textContent = `${schematic.riverTemp.toFixed(1)}°C • ${schematic.coolingFlow.toLocaleString()} m³/h`;
  el('svg-xfmr').textContent = `${schematic.transformerKv.toFixed(1)} kV • ${schematic.transformerMva} MVA`;
  el('svg-grid').textContent = `400 kV • ${schematic.gridFreq.toFixed(2)} Hz Sync`;

  el('nodes-count').textContent = `${nodes.length} Nodes`;
  renderSidebar(nodes);

  if (selectedNodeId) {
    const found = nodes.find((n) => n.id === selectedNodeId);
    if (found) showInspector(found);
  }
}

function renderSidebar(nodes) {
  const q = el('node-search').value.trim().toLowerCase();
  const filtered = nodes.filter(
    (n) =>
      !q ||
      n.name.toLowerCase().includes(q) ||
      n.kks.toLowerCase().includes(q) ||
      n.subtitle.toLowerCase().includes(q) ||
      n.category.toLowerCase().includes(q)
  );

  const grouped = new Map();
  for (const node of filtered) {
    if (!grouped.has(node.category)) grouped.set(node.category, []);
    grouped.get(node.category).push(node);
  }

  const list = el('sidebar-list');
  list.innerHTML = '';

  for (const [category, items] of grouped.entries()) {
    const header = document.createElement('div');
    header.className = 'group-header';
    const isCollapsed = collapsedGroups.has(category);
    header.innerHTML = `<span>• ${category}</span><span>${isCollapsed ? '▸' : '▾'}</span>`;
    header.onclick = () => {
      if (collapsedGroups.has(category)) collapsedGroups.delete(category);
      else collapsedGroups.add(category);
      renderSidebar(nodes);
    };
    list.appendChild(header);

    if (isCollapsed) continue;

    for (const item of items) {
      const row = document.createElement('div');
      row.className = `node-item ${selectedNodeId === item.id ? 'active' : ''}`;
      row.innerHTML = `
        <div class="node-left">
          <div class="node-name-row">
            <span class="dot-green-sm"></span>
            <span>${item.name}</span>
            <span class="node-kks">${item.kks}</span>
          </div>
          <div class="node-sub">${item.subtitle}</div>
        </div>
        <div class="node-val-pill">${item.value}</div>
      `;
      row.onclick = () => {
        selectedNodeId = item.id;
        showInspector(item);
        renderSidebar(nodes);
      };
      list.appendChild(row);
    }
  }
}

function showInspector(node) {
  el('insp-kks').textContent = `${node.kks} • ${node.cycle}`;
  el('insp-name').textContent = node.name;
  el('insp-val').textContent = node.value;
  el('insp-details').innerHTML = Object.entries(node.details)
    .map(([k, v]) => `<div><strong>${k}:</strong> ${v}</div>`)
    .join('');
  el('node-inspector').classList.remove('hidden');
}

function applyCycleFilter(cycle) {
  selectedCycle = cycle;
  document.querySelectorAll('.cycle-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cycle === cycle);
  });
  document.querySelectorAll('.twin-node').forEach((g) => {
    const match = cycle === 'All Systems' || g.dataset.cycle === cycle;
    g.classList.toggle('dimmed', !match);
  });
}

function startPolling(ms) {
  clearInterval(refreshTimer);
  if (ms > 0) {
    refreshTimer = setInterval(fetchTelemetry, ms);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  fetchTelemetry();
  startPolling(5000);

  el('node-search').addEventListener('input', () => {
    if (currentTelemetry) renderSidebar(currentTelemetry.nodes);
  });

  el('btn-toggle-sidebar').addEventListener('click', () => {
    el('sidebar').classList.toggle('collapsed');
  });

  el('btn-expand-all').addEventListener('click', () => {
    if (collapsedGroups.size > 0) collapsedGroups.clear();
    else if (currentTelemetry) currentTelemetry.nodes.forEach((n) => collapsedGroups.add(n.category));
    if (currentTelemetry) renderSidebar(currentTelemetry.nodes);
  });

  el('refresh-rate').addEventListener('change', (e) => {
    startPolling(Number(e.target.value));
  });

  el('btn-refresh').addEventListener('click', fetchTelemetry);

  el('btn-share').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Dashboard URL copied to clipboard!');
    } catch {
      showToast(`URL: ${window.location.href}`);
    }
  });

  el('btn-snapshot').addEventListener('click', async () => {
    try {
      const res = await fetch('/api/snapshots', { method: 'POST' });
      const data = await res.json();
      showToast(`Snapshot saved (${data.source})`);
    } catch {
      showToast('Failed to save snapshot');
    }
  });

  document.querySelectorAll('.cycle-tab').forEach((btn) => {
    btn.addEventListener('click', () => applyCycleFilter(btn.dataset.cycle));
  });

  document.querySelectorAll('.flow-btn[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.flow-btn[data-speed]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const speed = Number(btn.dataset.speed);
      document.documentElement.style.setProperty('--flow-duration', `${(1.6 / speed).toFixed(2)}s`);
      el('twin-stage').classList.remove('paused');
    });
  });

  el('btn-flow-pause').addEventListener('click', () => {
    el('twin-stage').classList.toggle('paused');
  });

  document.querySelectorAll('.twin-node').forEach((g) => {
    g.addEventListener('click', () => {
      const id = g.dataset.node;
      if (!currentTelemetry) return;
      const found = currentTelemetry.nodes.find((n) => n.id === id);
      if (found) {
        selectedNodeId = found.id;
        showInspector(found);
        renderSidebar(currentTelemetry.nodes);
      }
    });
  });

  el('insp-close').addEventListener('click', () => {
    selectedNodeId = null;
    el('node-inspector').classList.add('hidden');
  });

  el('copilot-fab').addEventListener('click', () => {
    el('copilot-drawer').classList.toggle('hidden');
  });

  el('copilot-close').addEventListener('click', () => {
    el('copilot-drawer').classList.add('hidden');
  });

  el('copilot-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = el('copilot-input');
    const q = input.value.trim();
    if (!q) return;
    input.value = '';

    const box = el('copilot-messages');
    const userMsg = document.createElement('div');
    userMsg.className = 'msg-user';
    userMsg.textContent = q;
    box.appendChild(userMsg);

    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q })
      });
      const data = await res.json();
      const botMsg = document.createElement('div');
      botMsg.className = 'msg-bot';
      botMsg.textContent = data.answer;
      box.appendChild(botMsg);
    } catch {
      const botMsg = document.createElement('div');
      botMsg.className = 'msg-bot';
      botMsg.textContent = 'Backend API unreachable. Check service status.';
      box.appendChild(botMsg);
    }
    box.scrollTop = box.scrollHeight;
  });
});

