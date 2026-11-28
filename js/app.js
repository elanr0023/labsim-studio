// LabSim Studio — Ana Uygulama Kontrolcüsü, Sürükle-Bırak Tezgah & UI Bağlantıları

(() => {
  const { GLASSWARE, CHEMICALS, MACHINES, SENSORS, EXPERIMENTS } = window.LAB_DATA;
  const CHEM = window.LAB_CHEM;
  const RENDER = window.LAB_RENDERER;
  const AUDIO = window.LAB_AUDIO;

  const canvas = document.getElementById('lab-canvas');
  const ctx = canvas.getContext('2d');

  const state = {
    items: [],
    selectedId: null,
    dropTargetId: null,
    mode: 'interact', // interact | pipette | stir
    selectedChemId: null,
    activeCategory: 'glassware',
    searchQuery: '',
    ambientTemp: 22.0,
    fumeHood: false,
    pourAnim: null,
    nextUid: 1,
    logCount: 0,
    activeExperiment: null
  };

  let dragState = null; // { item, offsetX, offsetY, startX, startY, moved }
  let lastTime = performance.now();
  let bubbleSoundCooldown = 0;

  // DOM Referansları
  const inventoryList = document.getElementById('inventory-list');
  const searchInput = document.getElementById('inventory-search');
  const pourAmountEl = document.getElementById('pour-amount');
  const benchStatusEl = document.getElementById('bench-status');
  const pipetteHud = document.getElementById('pipette-hud');
  const pipetteChemName = document.getElementById('pipette-chem-name');
  const alertBanner = document.getElementById('alert-banner');
  const alertText = document.getElementById('alert-text');

  // --- Başlatma ---
  function init() {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    bindTopbarEvents();
    bindInventoryEvents();
    bindCanvasEvents();
    bindRightPanelEvents();
    bindModalEvents();
    renderInventory();

    // Başlangıçta kullanıcıyı boş bırakmamak için temel bir tezgah kurulumu yap
    loadExperimentSetup('default');
    requestAnimationFrame(loop);
  }

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(240, Math.floor((rect.height - 40) * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getBenchY() {
    const h = canvas.clientHeight || 500;
    return Math.round(h * 0.78);
  }

  function createMachineState(template, x, y) {
    const uid = `item_${state.nextUid++}`;
    return {
      uid,
      templateId: template.id,
      name: template.name,
      kind: 'machine',
      machineType: template.machineType,
      width: template.width,
      height: template.height,
      x,
      y,
      burnerLevel: 0, // 0: kapalı, 1: sarı, 2: mavi
      activeFlameTestColor: null,
      rpm: template.machineType === 'centrifuge' ? 4000 : 0,
      heatTemp: 22,
      rawMass: 0,
      tareOffset: 0,
      running: false,
      rotorAngle: 0,
      hasTube: false,
      wavelength: 635,
      lastReading: { abs: 0, trans: 100 }
    };
  }

  function createSensorState(template, x, y) {
    const uid = `item_${state.nextUid++}`;
    return {
      uid,
      templateId: template.id,
      name: template.name,
      kind: 'sensor',
      sensorType: template.sensorType,
      width: template.width,
      height: template.height,
      x,
      y,
      measuredPh: null,
      measuredTemp: null,
      running: false,
      elapsed: 0
    };
  }

  function addItemToBench(template, customX, customY) {
    const cw = canvas.clientWidth || 760;
    const benchY = getBenchY();
    const x = customX ?? Math.max(24, Math.min(cw - template.width - 24, cw * 0.25 + (state.items.length % 5) * 95));
    const y = customY ?? (benchY - template.height);

    let item;
    if (template.kind === 'vessel') {
      item = CHEM.createVesselState(template, x, y, `item_${state.nextUid++}`);
    } else if (template.kind === 'machine') {
      item = createMachineState(template, x, y);
    } else {
      item = createSensorState(template, x, y);
    }
    state.items.push(item);
    selectItem(item.uid);
    AUDIO.playBeep(660, 0.05);
    return item;
  }

  // --- Sol Menü Envanter Çizimi ---
  function renderInventory() {
    const q = state.searchQuery.trim().toLowerCase();
    inventoryList.innerHTML = '';

    if (state.activeCategory === 'glassware' || q) {
      const matches = GLASSWARE.filter(g => !q || g.name.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q));
      if (matches.length) {
        appendSectionTitle('Cam Malzemeler & Kaplar');
        matches.forEach(item => appendTemplateItem(item));
      }
    }

    if (state.activeCategory === 'chemicals' || q) {
      const chems = Object.values(CHEMICALS).filter(c =>
        !q || c.name.toLowerCase().includes(q) || c.formula.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
      );
      const groups = [...new Set(chems.map(c => c.group))];
      groups.forEach(grp => {
        appendSectionTitle(grp);
        chems.filter(c => c.group === grp).forEach(chem => appendChemicalItem(chem));
      });
    }

    if (state.activeCategory === 'machines' || q) {
      const matches = MACHINES.filter(m => !q || m.name.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q));
      if (matches.length) {
        appendSectionTitle('Laboratuvar Cihazları & Makineler');
        matches.forEach(item => appendTemplateItem(item));
      }
    }

    if (state.activeCategory === 'sensors' || q) {
      const matches = SENSORS.filter(s => !q || s.name.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q));
      if (matches.length) {
        appendSectionTitle('Ölçüm Aletleri & Problar');
        matches.forEach(item => appendTemplateItem(item));
      }
    }

    if (!inventoryList.children.length) {
      inventoryList.innerHTML = '<div class="empty-state">Aramanızla eşleşen malzeme bulunamadı.</div>';
    }
  }

  function appendSectionTitle(text) {
    const el = document.createElement('div');
    el.className = 'inv-section-title';
    el.textContent = text;
    inventoryList.appendChild(el);
  }

  function appendTemplateItem(tpl) {
    const el = document.createElement('div');
    el.className = 'inv-item';
    el.draggable = true;
    el.innerHTML = `
      <div class="inv-icon">${tpl.icon}</div>
      <div class="inv-info">
        <div class="inv-title"><span>${tpl.name}</span></div>
        <div class="inv-desc" title="${tpl.desc}">${tpl.desc}</div>
      </div>
      <button class="inv-add-btn" type="button">+ Ekle</button>
    `;
    el.querySelector('.inv-add-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      addItemToBench(tpl);
      setStatus(`${tpl.name} tezgaha eklendi.`);
    });
    el.addEventListener('click', () => {
      addItemToBench(tpl);
      setStatus(`${tpl.name} tezgaha eklendi.`);
    });
    el.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('application/json', JSON.stringify({ kind: 'template', id: tpl.id }));
    });
    inventoryList.appendChild(el);
  }

  function appendChemicalItem(chem) {
    const el = document.createElement('div');
    el.className = 'inv-item' + (state.selectedChemId === chem.id && state.mode === 'pipette' ? ' selected-chem' : '');
    el.draggable = true;
    el.innerHTML = `
      <div class="inv-icon"><span class="chem-swatch" style="background:${chem.color}"></span></div>
      <div class="inv-info">
        <div class="inv-title">
          <span>${chem.name}</span>
          <span class="inv-formula">${chem.formula}</span>
        </div>
        <div class="inv-desc" title="${chem.desc}">${chem.desc}</div>
      </div>
      <button class="inv-add-btn" type="button">💧 Seç</button>
    `;

    const activatePipette = () => {
      state.selectedChemId = chem.id;
      setMode('pipette');
      renderInventory();
    };

    el.addEventListener('click', activatePipette);
    el.querySelector('.inv-add-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      activatePipette();
    });
    el.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('application/json', JSON.stringify({ kind: 'chemical', id: chem.id }));
    });
    inventoryList.appendChild(el);
  }

  // --- Olay Bağlantıları ---
  function bindTopbarEvents() {
    document.getElementById('btn-mode-interact').addEventListener('click', () => setMode('interact'));
    document.getElementById('btn-mode-pipette').addEventListener('click', () => {
      if (!state.selectedChemId) state.selectedChemId = 'HCl';
      setMode('pipette');
      renderInventory();
    });
    document.getElementById('btn-mode-stir').addEventListener('click', () => setMode('stir'));

    document.getElementById('btn-exit-pipette').addEventListener('click', () => {
      setMode('interact');
      renderInventory();
    });

    const fumeBtn = document.getElementById('btn-fume-hood');
    fumeBtn.addEventListener('click', () => {
      state.fumeHood = !state.fumeHood;
      fumeBtn.classList.toggle('active', state.fumeHood);
      document.getElementById('fume-status').textContent = state.fumeHood ? 'Açık' : 'Kapalı';
      addLog(state.fumeHood ? 'Çeker ocak havalandırması açıldı.' : 'Çeker ocak kapatıldı.', 'info');
    });

    const soundBtn = document.getElementById('btn-sound');
    soundBtn.addEventListener('click', () => {
      const next = !AUDIO.isEnabled();
      AUDIO.setEnabled(next);
      soundBtn.textContent = next ? '🔊' : '🔇';
    });

    document.getElementById('btn-clear-bench').addEventListener('click', () => {
      state.items = [];
      state.selectedId = null;
      state.activeExperiment = null;
      document.getElementById('guided-hud').classList.add('hidden');
      updateInspector();
      setStatus('Laboratuvar tezgahı temizlendi.');
    });

    document.getElementById('btn-sample-setup').addEventListener('click', () => loadExperimentSetup('default'));
    document.getElementById('btn-empty-selected').addEventListener('click', emptySelectedVessel);
    document.getElementById('btn-delete-selected').addEventListener('click', deleteSelectedItem);
    document.getElementById('alert-close').addEventListener('click', () => alertBanner.classList.add('hidden'));
  }

  function bindInventoryEvents() {
    document.querySelectorAll('.cat-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        state.activeCategory = tab.dataset.cat;
        renderInventory();
      });
    });

    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value;
      renderInventory();
    });
  }

  function bindRightPanelEvents() {
    document.querySelectorAll('.panel-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.panel-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.panel-content').forEach(c => c.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(`panel-${tab.dataset.panel}`).classList.add('active');
      });
    });

    document.getElementById('btn-clear-log').addEventListener('click', () => {
      document.getElementById('notebook-entries').innerHTML = '';
      state.logCount = 0;
      document.getElementById('log-count').textContent = '0';
    });

    document.getElementById('btn-stir-vessel').addEventListener('click', () => {
      const item = getSelectedItem();
      if (item && item.kind === 'vessel') {
        item.sloshVel += 0.5;
        item.stirSpeed = 400;
        setTimeout(() => { item.stirSpeed = 0; }, 1200);
        AUDIO.playPour();
      }
    });

    document.getElementById('btn-pour-mode').addEventListener('click', () => {
      setStatus('Dökme: Seçili kabı başka bir kabın üzerine sürükleyip bırakın.');
      setMode('interact');
    });

    document.getElementById('btn-flame-sample').addEventListener('click', () => {
      const v = getSelectedItem();
      if (!v || v.kind !== 'vessel') return;
      const burner = state.items.find(i => i.kind === 'machine' && i.machineType === 'burner');
      if (!burner) {
        showAlert('Alev testi için önce sol menüden bir Bunsen Beki ekleyin!', 'warning');
        return;
      }
      if (burner.burnerLevel === 0) burner.burnerLevel = 2;
      if (v.flameColor) {
        burner.activeFlameTestColor = v.flameColor;
        addLog(`Alev Testi (${v.name}): Karakteristik emisyon rengi gözlendi!`, 'reaction');
        setTimeout(() => { burner.activeFlameTestColor = null; }, 3500);
      } else {
        showAlert('Bu kaptaki çözeltide karakteristik alev rengi veren metal iyonu (Na⁺, Cu²⁺, K⁺, Ca²⁺) yok.', 'warning');
      }
    });
  }

  function bindModalEvents() {
    const modal = document.getElementById('experiments-modal');
    const grid = document.getElementById('experiments-grid');

    document.getElementById('btn-guided').addEventListener('click', () => {
      grid.innerHTML = '';
      EXPERIMENTS.forEach(exp => {
        const card = document.createElement('div');
        card.className = 'exp-card';
        card.innerHTML = `
          <span class="exp-tag">${exp.tag}</span>
          <h4>${exp.title}</h4>
          <p>${exp.desc}</p>
        `;
        card.addEventListener('click', () => {
          modal.classList.add('hidden');
          startGuidedExperiment(exp);
        });
        grid.appendChild(card);
      });
      modal.classList.remove('hidden');
    });

    document.getElementById('btn-close-modal').addEventListener('click', () => modal.classList.add('hidden'));
    document.getElementById('btn-close-guided').addEventListener('click', () => {
      document.getElementById('guided-hud').classList.add('hidden');
      state.activeExperiment = null;
    });
  }

  // --- Canvas Fare & Sürükle-Bırak Etkileşimleri ---
  function bindCanvasEvents() {
    canvas.addEventListener('dragover', (e) => e.preventDefault());
    canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const payload = JSON.parse(raw);
      const pos = getCanvasPos(e);

      if (payload.kind === 'template') {
        const tpl = [...GLASSWARE, ...MACHINES, ...SENSORS].find(t => t.id === payload.id);
        if (tpl) {
          const placed = addItemToBench(tpl, pos.x - tpl.width / 2, pos.y - tpl.height / 2);
          snapItemToSupport(placed);
        }
      } else if (payload.kind === 'chemical') {
        const target = findTopVesselAt(pos.x, pos.y);
        if (target) {
          pourChemicalIntoVessel(payload.id, target);
        } else {
          showAlert('Kimyasalı eklemek için tezgah üzerindeki bir cam kabın üzerine bırakın.', 'warning');
        }
      }
    });

    canvas.addEventListener('mousedown', (e) => {
      const pos = getCanvasPos(e);
      const hit = findTopItemAt(pos.x, pos.y);

      if (state.mode === 'pipette') {
        if (hit && hit.kind === 'vessel' && state.selectedChemId) {
          pourChemicalIntoVessel(state.selectedChemId, hit);
          selectItem(hit.uid);
        } else if (!hit) {
          setStatus('Pipet modu aktif: Eklemek için bir cam kabın üzerine tıklayın.');
        }
        return;
      }

      if (state.mode === 'stir') {
        if (hit && hit.kind === 'vessel') {
          hit.sloshVel += 0.55;
          hit.stirSpeed = 480;
          setTimeout(() => { hit.stirSpeed = 0; }, 1100);
          AUDIO.playPour();
          selectItem(hit.uid);
          setStatus(`${hit.name} cam baget ile karıştırıldı.`);
        }
        return;
      }

      if (hit) {
        selectItem(hit.uid);
        dragState = {
          item: hit,
          offsetX: pos.x - hit.x,
          offsetY: pos.y - hit.y,
          startX: hit.x,
          startY: hit.y,
          moved: false
        };
      } else {
        selectItem(null);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragState) return;
      const pos = getCanvasPos(e);
      const item = dragState.item;
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;

      item.x = Math.max(8, Math.min(cw - item.width - 8, pos.x - dragState.offsetX));
      item.y = Math.max(8, Math.min(ch - item.height - 8, pos.y - dragState.offsetY));
      if (Math.hypot(item.x - dragState.startX, item.y - dragState.startY) > 5) {
        dragState.moved = true;
      }

      // Dökme hedefi vurgusu
      state.dropTargetId = null;
      if (item.kind === 'vessel' && dragState.moved) {
        const cx = item.x + item.width / 2;
        const cy = item.y + item.height / 2;
        const otherVessel = state.items.find(v =>
          v.kind === 'vessel' && v.uid !== item.uid &&
          cx >= v.x - 16 && cx <= v.x + v.width + 16 &&
          cy >= v.y - 24 && cy <= v.y + v.height + 16
        );
        if (otherVessel) state.dropTargetId = otherVessel.uid;
      }
    });

    window.addEventListener('mouseup', () => {
      if (!dragState) return;
      const { item, moved } = dragState;

      if (moved && item.kind === 'vessel' && state.dropTargetId) {
        const target = state.items.find(v => v.uid === state.dropTargetId);
        if (target && getTotalVesselAmount(item) > 0.05) {
          const req = pourAmountEl.value;
          const movedQty = CHEM.transfer(item, target, req);
          if (movedQty > 0) {
            AUDIO.playPour();
            state.pourAnim = {
              x1: item.x + item.width / 2,
              y1: item.y + item.height * 0.25,
              x2: target.x + target.width / 2,
              y2: target.y + target.height * 0.45,
              color: item.liquidColor,
              timer: 0.38
            };
            addLog(`${item.name} kabından ${target.name} kabına ${movedQty.toFixed(1)} mL/birim aktarıldı.`, 'info');
            selectItem(target.uid);
          }
          // Aktarma sonrası kabı eski konumuna geri döndür ki üst üste binmesinler
          item.x = dragState.startX;
          item.y = dragState.startY;
        }
      } else if (moved) {
        snapItemToSupport(item);
      }

      state.dropTargetId = null;
      dragState = null;
      updateInspector();
    });
  }

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  function findTopItemAt(x, y) {
    // Önce sensörler, sonra kaplar, sonra makineler
    const ordered = [
      ...state.items.filter(i => i.kind === 'sensor').reverse(),
      ...state.items.filter(i => i.kind === 'vessel').reverse(),
      ...state.items.filter(i => i.kind === 'machine').reverse()
    ];
    return ordered.find(i => x >= i.x && x <= i.x + i.width && y >= i.y && y <= i.y + i.height);
  }

  function findTopVesselAt(x, y) {
    return [...state.items].reverse().find(i =>
      i.kind === 'vessel' && x >= i.x - 10 && x <= i.x + i.width + 10 && y >= i.y - 10 && y <= i.y + i.height + 10
    );
  }

  function snapItemToSupport(item) {
    const benchY = getBenchY();
    if (item.kind === 'machine') {
      item.y = benchY - item.height;
      return;
    }
    if (item.kind === 'sensor') {
      // Sensör yakındaki kabın içine daldırılabilir, yoksa tezgaha konur
      return;
    }

    // Kap bir makinenin üzerine bırakıldıysa ona hizala
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height;
    const machine = state.items.find(m =>
      m.kind === 'machine' &&
      cx >= m.x - 10 && cx <= m.x + m.width + 10 &&
      Math.abs(cy - m.y) < 75
    );

    if (machine) {
      if (machine.machineType === 'balance') {
        item.x = machine.x + (machine.width - item.width) / 2;
        item.y = machine.y + 5 - item.height;
      } else if (machine.machineType === 'stirrer') {
        item.x = machine.x + (machine.width - item.width) / 2;
        item.y = machine.y + 4 - item.height;
      } else if (machine.machineType === 'burner') {
        item.x = machine.x + (machine.width - item.width) / 2;
        item.y = machine.y - item.height + 6;
      } else if (machine.machineType === 'centrifuge') {
        item.x = machine.x + (machine.width - item.width) / 2;
        item.y = machine.y - item.height + 16;
      } else if (machine.machineType === 'spectro') {
        item.x = machine.x + 16;
        item.y = machine.y - item.height + 10;
      } else if (machine.machineType === 'stand' && item.isBurette) {
        item.x = machine.x + machine.width - 18 - item.width / 2;
        item.y = machine.y + 18;
      }
    } else if (item.y + item.height > benchY - 25) {
      item.y = benchY - item.height;
    }
  }

  function pourChemicalIntoVessel(chemId, vessel) {
    const chem = CHEMICALS[chemId];
    if (!chem) return;
    const rawAmt = pourAmountEl.value;
    const amt = rawAmt === 'all' ? 50 : Number(rawAmt);
    const { added, overflow } = CHEM.addChemical(vessel, chemId, amt);

    if (added > 0) {
      AUDIO.playPour();
      RENDER.spawnParticles([{
        kind: 'drop',
        x: vessel.x + vessel.width / 2,
        y: vessel.y - 14,
        vx: 0,
        vy: 140,
        r: 4,
        life: 0.22,
        maxLife: 0.22,
        color: chem.color
      }]);
      addLog(`${vessel.name} içine ${added.toFixed(1)} ${chem.state === 'solid' ? 'g' : 'mL'} ${chem.name} (${chem.formula}) eklendi.`, 'info');
      setStatus(`${chem.name} → ${vessel.name} kabına eklendi.`);
    }
    if (overflow) {
      showAlert(`${vessel.name} kapasitesi (${vessel.capacity} mL) doldu! Daha fazla eklenemedi.`, 'warning');
    }
    updateInspector();
  }

  function getTotalVesselAmount(vessel) {
    return Object.values(vessel.contents).reduce((a, b) => a + b, 0);
  }

  // --- Modlar & Seçim ---
  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    if (mode === 'pipette' && state.selectedChemId && CHEMICALS[state.selectedChemId]) {
      pipetteChemName.textContent = `${CHEMICALS[state.selectedChemId].name} (${CHEMICALS[state.selectedChemId].formula})`;
      pipetteHud.classList.remove('hidden');
      canvas.style.cursor = 'crosshair';
    } else {
      pipetteHud.classList.add('hidden');
      canvas.style.cursor = mode === 'stir' ? 'pointer' : 'default';
    }
  }

  function selectItem(uid) {
    state.selectedId = uid;
    updateInspector();
  }

  function getSelectedItem() {
    return state.items.find(i => i.uid === state.selectedId) || null;
  }

  function emptySelectedVessel() {
    const item = getSelectedItem();
    if (!item || item.kind !== 'vessel') return;
    item.contents = {};
    item.precipitates = [];
    item.complexColor = null;
    item.gasRate = 0;
    item.steamRate = 0;
    item.reactedPairs.clear();
    item.temp = state.ambientTemp;
    CHEM.recalculate(item);
    updateInspector();
    setStatus(`${item.name} boşaltıldı.`);
  }

  function deleteSelectedItem() {
    if (!state.selectedId) return;
    state.items = state.items.filter(i => i.uid !== state.selectedId);
    state.selectedId = null;
    updateInspector();
  }

  // --- Sağ Panel Güncelleme ---
  function updateInspector() {
    const item = getSelectedItem();
    const emptyBox = document.getElementById('inspector-empty');
    const detailBox = document.getElementById('inspector-details');

    if (!item) {
      emptyBox.classList.remove('hidden');
      detailBox.classList.add('hidden');
      return;
    }

    emptyBox.classList.add('hidden');
    detailBox.classList.remove('hidden');
    document.getElementById('insp-name').textContent = item.name;
    document.getElementById('insp-type').textContent =
      item.kind === 'vessel' ? 'Cam Kap' : (item.kind === 'machine' ? 'Lab Cihazı' : 'Ölçüm Aleti');

    const vesselMetrics = document.getElementById('vessel-metrics');
    const phBarBox = document.getElementById('ph-bar-box');
    const contentsBox = document.getElementById('vessel-contents-box');
    const quickActions = document.getElementById('vessel-quick-actions');
    const machineBox = document.getElementById('machine-controls');

    if (item.kind === 'vessel') {
      vesselMetrics.classList.remove('hidden');
      phBarBox.classList.remove('hidden');
      contentsBox.classList.remove('hidden');
      quickActions.classList.remove('hidden');

      document.getElementById('m-volume').textContent = `${item.volume.toFixed(1)} / ${item.capacity} mL`;
      document.getElementById('m-temp').textContent = `${item.temp.toFixed(1)} °C`;
      document.getElementById('m-ph').textContent = item.volume > 0.1 ? item.ph.toFixed(2) : '—';
      document.getElementById('m-mass').textContent = `${item.mass.toFixed(2)} g`;

      const phPercent = Math.max(0, Math.min(100, (item.ph / 14) * 100));
      document.getElementById('ph-marker').style.left = `${phPercent}%`;

      const listEl = document.getElementById('vessel-contents-list');
      listEl.innerHTML = '';
      const entries = Object.entries(item.contents);
      if (!entries.length && !item.precipitates.length) {
        listEl.innerHTML = '<li style="color:#8fa3bf">Kap şu anda boş.</li>';
      } else {
        for (const [chemId, qty] of entries) {
          const c = CHEMICALS[chemId];
          if (!c) continue;
          const li = document.createElement('li');
          li.innerHTML = `
            <span class="c-name"><span class="c-dot" style="background:${c.color}"></span>${c.name} (${c.formula})</span>
            <span>${qty.toFixed(1)} ${c.state === 'solid' ? 'g' : 'mL'}</span>
          `;
          listEl.appendChild(li);
        }
      }

      const precEl = document.getElementById('vessel-precipitate');
      if (item.precipitates.length > 0) {
        precEl.classList.remove('hidden');
        precEl.textContent = 'Çökelti: ' + item.precipitates.map(p => `${p.name} (${p.formula})`).join(', ');
      } else {
        precEl.classList.add('hidden');
      }

      const gasEl = document.getElementById('vessel-gas');
      if (item.gasRate > 0.05 && item.gasLabel) {
        gasEl.classList.remove('hidden');
        gasEl.textContent = `Gaz Çıkışı: ${item.gasLabel}`;
      } else {
        gasEl.classList.add('hidden');
      }

      if (item.isBurette) {
        machineBox.classList.remove('hidden');
        renderBuretteControls(item);
      } else {
        machineBox.classList.add('hidden');
      }
    } else {
      vesselMetrics.classList.add('hidden');
      phBarBox.classList.add('hidden');
      contentsBox.classList.add('hidden');
      quickActions.classList.add('hidden');
      machineBox.classList.remove('hidden');
      renderMachineOrSensorControls(item);
    }
  }

  function renderBuretteControls(burette) {
    const body = document.getElementById('machine-controls-body');
    body.innerHTML = `
      <div class="control-row">
        <div class="control-label"><span>Büret Musluğu</span><strong>${burette.buretteOpen ? 'Açık (Damlıyor)' : 'Kapalı'}</strong></div>
        <div class="btn-group">
          <button class="ctrl-btn ${burette.buretteOpen ? 'active' : ''}" id="ctrl-burette-toggle">
            ${burette.buretteOpen ? '⏹ Musluğu Kapat' : '💧 Musluğu Aç (Damlat)'}
          </button>
        </div>
      </div>
    `;
    document.getElementById('ctrl-burette-toggle').addEventListener('click', () => {
      burette.buretteOpen = !burette.buretteOpen;
      updateInspector();
    });
  }

  function renderMachineOrSensorControls(item) {
    const body = document.getElementById('machine-controls-body');
    if (item.kind === 'machine') {
      if (item.machineType === 'burner') {
        body.innerHTML = `
          <div class="control-row">
            <div class="control-label"><span>Alev Modu</span><strong>${['Kapalı', 'Sarı Alev', 'Mavi Alev'][item.burnerLevel]}</strong></div>
            <div class="btn-group">
              <button class="ctrl-btn ${item.burnerLevel === 0 ? 'active' : ''}" data-lvl="0">Kapalı</button>
              <button class="ctrl-btn ${item.burnerLevel === 1 ? 'active' : ''}" data-lvl="1">Sarı</button>
              <button class="ctrl-btn ${item.burnerLevel === 2 ? 'active' : ''}" data-lvl="2">Mavi (Sıcak)</button>
            </div>
          </div>
        `;
        body.querySelectorAll('.ctrl-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            item.burnerLevel = Number(btn.dataset.lvl);
            AUDIO.playBeep(520, 0.05);
            renderMachineOrSensorControls(item);
          });
        });
      } else if (item.machineType === 'stirrer') {
        body.innerHTML = `
          <div class="control-row">
            <div class="control-label"><span>Karıştırma Hızı</span><strong>${item.rpm} RPM</strong></div>
            <input type="range" id="ctrl-rpm" min="0" max="1200" step="100" value="${item.rpm}" />
          </div>
          <div class="control-row">
            <div class="control-label"><span>Isıtıcı Tabla Hedefi</span><strong>${item.heatTemp} °C</strong></div>
            <input type="range" id="ctrl-heat" min="22" max="220" step="5" value="${item.heatTemp}" />
          </div>
        `;
        document.getElementById('ctrl-rpm').addEventListener('input', (e) => {
          item.rpm = Number(e.target.value);
          renderMachineOrSensorControls(item);
        });
        document.getElementById('ctrl-heat').addEventListener('input', (e) => {
          item.heatTemp = Number(e.target.value);
          renderMachineOrSensorControls(item);
        });
      } else if (item.machineType === 'balance') {
        const net = (item.rawMass || 0) - (item.tareOffset || 0);
        body.innerHTML = `
          <div class="lcd-readout">${net.toFixed(2)} g</div>
          <div class="btn-group">
            <button class="ctrl-btn" id="ctrl-tare">⚖️ Dara Al (Sıfırla)</button>
            <button class="ctrl-btn" id="ctrl-reset-tare">Sıfırlamayı İptal Et</button>
          </div>
        `;
        document.getElementById('ctrl-tare').addEventListener('click', () => {
          item.tareOffset = item.rawMass || 0;
          AUDIO.playBeep(920, 0.06);
          renderMachineOrSensorControls(item);
        });
        document.getElementById('ctrl-reset-tare').addEventListener('click', () => {
          item.tareOffset = 0;
          AUDIO.playBeep(700, 0.06);
          renderMachineOrSensorControls(item);
        });
      } else if (item.machineType === 'centrifuge') {
        body.innerHTML = `
          <div class="control-row">
            <div class="control-label"><span>Santrifüj Hızı</span><strong>${item.rpm} RPM</strong></div>
            <input type="range" id="ctrl-cent-rpm" min="1000" max="8000" step="500" value="${item.rpm}" />
          </div>
          <div class="btn-group">
            <button class="ctrl-btn ${item.running ? 'active' : ''}" id="ctrl-cent-run">
              ${item.running ? '🔄 Çalışıyor...' : '▶ Santrifüjü Başlat (4 sn)'}
            </button>
          </div>
        `;
        document.getElementById('ctrl-cent-rpm').addEventListener('input', (e) => {
          item.rpm = Number(e.target.value);
          renderMachineOrSensorControls(item);
        });
        document.getElementById('ctrl-cent-run').addEventListener('click', () => {
          if (item.running) return;
          runCentrifuge(item);
        });
      } else if (item.machineType === 'spectro') {
        const r = item.lastReading || { abs: 0, trans: 100 };
        body.innerHTML = `
          <div class="lcd-readout">Abs: ${r.abs.toFixed(3)} | %T: ${r.trans.toFixed(1)}%</div>
          <div class="control-row">
            <div class="control-label"><span>Dalga Boyu (λ)</span><strong>${item.wavelength} nm</strong></div>
            <input type="range" id="ctrl-wave" min="380" max="750" step="5" value="${item.wavelength}" />
          </div>
        `;
        document.getElementById('ctrl-wave').addEventListener('input', (e) => {
          item.wavelength = Number(e.target.value);
          renderMachineOrSensorControls(item);
        });
      } else if (item.machineType === 'stand') {
        body.innerHTML = '<p style="font-size:12px;color:#8fa3bf;">Büreti kıskacın üzerine sürükleyip altına bir Erlenmayer yerleştirin.</p>';
      }
    } else if (item.kind === 'sensor') {
      if (item.sensorType === 'ph') {
        body.innerHTML = `
          <div class="lcd-readout">${item.measuredPh != null ? `pH ${item.measuredPh.toFixed(2)}` : 'Ölçüm yok — Kabın içine sürükleyin'}</div>
        `;
      } else if (item.sensorType === 'temp') {
        const val = item.measuredTemp != null ? item.measuredTemp : state.ambientTemp;
        body.innerHTML = `
          <div class="lcd-readout amber">${val.toFixed(1)} °C (${(val + 273.15).toFixed(1)} K)</div>
        `;
      } else if (item.sensorType === 'stopwatch') {
        body.innerHTML = `
          <div class="lcd-readout">${(item.elapsed || 0).toFixed(1)} sn</div>
          <div class="btn-group">
            <button class="ctrl-btn ${item.running ? 'active' : ''}" id="ctrl-sw-toggle">${item.running ? '⏸ Durdur' : '▶ Başlat'}</button>
            <button class="ctrl-btn" id="ctrl-sw-reset">↺ Sıfırla</button>
          </div>
        `;
        document.getElementById('ctrl-sw-toggle').addEventListener('click', () => {
          item.running = !item.running;
          AUDIO.playBeep(800, 0.05);
          renderMachineOrSensorControls(item);
        });
        document.getElementById('ctrl-sw-reset').addEventListener('click', () => {
          item.running = false;
          item.elapsed = 0;
          renderMachineOrSensorControls(item);
        });
      }
    }
  }

  function runCentrifuge(machine) {
    const tube = state.items.find(v =>
      v.kind === 'vessel' &&
      Math.abs((v.x + v.width / 2) - (machine.x + machine.width / 2)) < 75 &&
      Math.abs((v.y + v.height) - machine.y) < 60
    );
    if (!tube) {
      showAlert('Santrifüjlemek için üzerine çökelti içeren bir deney tüpü veya kap yerleştirin!', 'warning');
      return;
    }

    machine.running = true;
    machine.hasTube = true;
    AUDIO.playCentrifugeHum();
    renderMachineOrSensorControls(machine);

    setTimeout(() => {
      machine.running = false;
      for (const p of tube.precipitates) {
        p.settled = 1.0;
      }
      addLog(`Santrifüj (${machine.rpm} RPM): ${tube.name} içindeki çökelti tamamen dibe ayrıştırıldı.`, 'reaction');
      AUDIO.playBeep(980, 0.12);
      updateInspector();
    }, 3600);
  }

  // --- Hazır Deney Kurulumları ---
  function startGuidedExperiment(exp) {
    state.activeExperiment = exp;
    loadExperimentSetup(exp.setup);
    document.getElementById('guided-title').textContent = exp.title;
    const stepsEl = document.getElementById('guided-steps');
    stepsEl.innerHTML = '';
    exp.steps.forEach(s => {
      const li = document.createElement('li');
      li.textContent = s;
      li.addEventListener('click', () => li.classList.toggle('done'));
      stepsEl.appendChild(li);
    });
    document.getElementById('guided-hud').classList.remove('hidden');
    addLog(`Rehberli Deney Başlatıldı: ${exp.title}`, 'info');
  }

  function loadExperimentSetup(type) {
    state.items = [];
    state.selectedId = null;
    const benchY = getBenchY();
    const tpl = (id) => [...GLASSWARE, ...MACHINES, ...SENSORS].find(t => t.id === id);

    if (type === 'default') {
      const cw = canvas.clientWidth || 820;
      const scaleX = Math.min(1, cw / 840);
      const stirrer = addItemToBench(tpl('magnetic_stirrer'), Math.round(90 * scaleX), benchY - 68);
      stirrer.rpm = 300;
      const beaker = addItemToBench(tpl('beaker_250'), stirrer.x + 21, stirrer.y + 4 - 118);
      CHEM.addChemical(beaker, 'CuSO4', 80);

      addItemToBench(tpl('bunsen_burner'), Math.round(290 * scaleX), benchY - 92);
      const erlen = addItemToBench(tpl('erlenmeyer_250'), Math.round(450 * scaleX), benchY - 126);
      CHEM.addChemical(erlen, 'HCl', 60);
      CHEM.addChemical(erlen, 'Phenolphthalein', 3);

      addItemToBench(tpl('analytical_balance'), Math.round(620 * scaleX), benchY - 66);
      addItemToBench(tpl('ph_meter'), erlen.x + 12, erlen.y - 40);

      selectItem(beaker.uid);
      setStatus('Örnek tezgah kuruldu! Sol menüden kimyasal veya cihaz ekleyerek deneyin.');
      return;
    }

    if (type === 'titration') {
      const stand = addItemToBench(tpl('retort_stand'), 240, benchY - 196);
      const burette = addItemToBench(tpl('burette'), stand.x + stand.width - 18 - 23, stand.y + 18);
      CHEM.addChemical(burette, 'NaOH', 45);
      const erlen = addItemToBench(tpl('erlenmeyer_250'), burette.x - 28, benchY - 126);
      CHEM.addChemical(erlen, 'HCl', 40);
      CHEM.addChemical(erlen, 'Phenolphthalein', 4);
      addItemToBench(tpl('ph_meter'), erlen.x + 20, erlen.y - 35);
      selectItem(burette.uid);
    } else if (type === 'precipitation') {
      const cent = addItemToBench(tpl('centrifuge'), 420, benchY - 118);
      const t1 = addItemToBench(tpl('test_tube'), 180, benchY - 122);
      CHEM.addChemical(t1, 'AgNO3', 20);
      const t2 = addItemToBench(tpl('test_tube'), 270, benchY - 122);
      CHEM.addChemical(t2, 'NaCl', 20);
      selectItem(t2.uid);
    } else if (type === 'gas_mass') {
      const bal = addItemToBench(tpl('analytical_balance'), 260, benchY - 66);
      const beaker = addItemToBench(tpl('beaker_250'), bal.x + 23, bal.y + 5 - 118);
      CHEM.addChemical(beaker, 'CaCO3', 12);
      const cyl = addItemToBench(tpl('grad_cylinder'), 480, benchY - 148);
      CHEM.addChemical(cyl, 'HCl', 60);
      selectItem(cyl.uid);
    } else if (type === 'elephant') {
      const beaker = addItemToBench(tpl('beaker_250'), 240, benchY - 118);
      CHEM.addChemical(beaker, 'H2O2', 80);
      addItemToBench(tpl('thermometer'), beaker.x + 24, beaker.y - 36);
      const tube = addItemToBench(tpl('test_tube'), 420, benchY - 122);
      CHEM.addChemical(tube, 'KI', 25);
      selectItem(tube.uid);
    } else if (type === 'flame') {
      const burner = addItemToBench(tpl('bunsen_burner'), 240, benchY - 92);
      burner.burnerLevel = 2;
      const t1 = addItemToBench(tpl('test_tube'), 410, benchY - 122);
      CHEM.addChemical(t1, 'CuSO4', 25);
      const t2 = addItemToBench(tpl('test_tube'), 490, benchY - 122);
      CHEM.addChemical(t2, 'NaCl', 25);
      const t3 = addItemToBench(tpl('test_tube'), 570, benchY - 122);
      CHEM.addChemical(t3, 'KMnO4', 25);
      selectItem(t1.uid);
    } else if (type === 'spectro') {
      const spectro = addItemToBench(tpl('spectrophotometer'), 260, benchY - 110);
      const tube = addItemToBench(tpl('test_tube'), spectro.x + 16, spectro.y - 122 + 10);
      CHEM.addChemical(tube, 'CuSO4', 35);
      const waterBeaker = addItemToBench(tpl('beaker_250'), 500, benchY - 118);
      CHEM.addChemical(waterBeaker, 'H2O', 100);
      selectItem(spectro.uid);
    }
  }

  // --- Simülasyon Döngüsü ---
  let inspectorTick = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    bubbleSoundCooldown = Math.max(0, bubbleSoundCooldown - dt);

    stepSimulation(dt);
    RENDER.updateParticles(dt);

    const w = canvas.clientWidth || 760;
    const h = canvas.clientHeight || 500;
    RENDER.drawScene(ctx, w, h, state);

    inspectorTick += dt;
    if (inspectorTick > 0.2) {
      inspectorTick = 0;
      refreshLiveReadouts();
    }

    requestAnimationFrame(loop);
  }

  function stepSimulation(dt) {
    if (state.pourAnim) {
      state.pourAnim.timer -= dt;
      if (state.pourAnim.timer <= 0) state.pourAnim = null;
    }

    const machines = state.items.filter(i => i.kind === 'machine');
    const vessels = state.items.filter(i => i.kind === 'vessel');
    const sensors = state.items.filter(i => i.kind === 'sensor');

    // Makineleri sıfırla / güncelle
    for (const m of machines) {
      if (m.machineType === 'balance') m.rawMass = 0;
      if (m.machineType === 'burner') m.activeFlameTestColor = m.activeFlameTestColor || null;
      if (m.machineType === 'centrifuge' && m.running) m.rotorAngle += (m.rpm / 220) * dt;
      if (m.machineType === 'spectro') m.lastReading = { abs: 0, trans: 100 };
    }

    // Büret damlama kontrolü
    for (const b of vessels) {
      if (b.isBurette && b.buretteOpen && getTotalVesselAmount(b) > 0.1) {
        const below = vessels.find(t =>
          t.uid !== b.uid &&
          Math.abs((t.x + t.width / 2) - (b.x + b.width / 2)) < 55 &&
          t.y > b.y + b.height - 25
        );
        const dropAmt = 2.6 * dt;
        if (below) {
          CHEM.transfer(b, below, dropAmt);
        } else {
          // Boşa damlar
          const firstKey = Object.keys(b.contents)[0];
          if (firstKey) {
            b.contents[firstKey] -= Math.min(b.contents[firstKey], dropAmt);
            if (b.contents[firstKey] <= 0.01) delete b.contents[firstKey];
            CHEM.recalculate(b);
          }
        }
        if (Math.random() < 0.35) {
          RENDER.spawnParticles([{
            kind: 'drop',
            x: b.x + b.width / 2,
            y: b.y + b.height + 2,
            vx: 0,
            vy: 150,
            r: 3,
            life: 0.25,
            maxLife: 0.25,
            color: b.liquidColor
          }]);
        }
      }
    }

    // Her kap için makinelerle etkileşim + kimyasal adım
    for (const v of vessels) {
      let heatWatt = 0;
      let stirRpm = 0;
      const cx = v.x + v.width / 2;
      const bottomY = v.y + v.height;

      for (const m of machines) {
        const onTopX = Math.abs(cx - (m.x + m.width / 2)) < (m.width * 0.55);
        const onTopY = Math.abs(bottomY - m.y) < 42;
        if (!onTopX || !onTopY) continue;

        if (m.machineType === 'burner' && m.burnerLevel > 0) {
          heatWatt += m.burnerLevel === 2 ? 420 : 210;
          if (v.flameColor && m.burnerLevel > 0) {
            m.activeFlameTestColor = v.flameColor;
          }
        } else if (m.machineType === 'stirrer') {
          stirRpm = Math.max(stirRpm, m.rpm);
          if (m.heatTemp > v.temp) {
            heatWatt += (m.heatTemp - v.temp) * 4.5;
          }
        } else if (m.machineType === 'balance') {
          m.rawMass += v.mass;
        } else if (m.machineType === 'spectro') {
          m.lastReading = CHEM.getSpectroReading(v, m.wavelength);
        }
      }

      if (stirRpm > 0) {
        v.stirSpeed = stirRpm;
        v.stirAngle += (stirRpm / 35) * dt;
      } else if (v.stirSpeed > 0 && state.mode !== 'stir') {
        v.stirSpeed = Math.max(0, v.stirSpeed - 300 * dt);
      }

      CHEM.stepVessel(v, dt, state.ambientTemp, heatWatt, stirRpm, handleReactionEvent);

      // Partiküller (Kabarcık, Buhar, Kıvılcım)
      if (v.gasRate > 0.08 && v.volume > 1 && Math.random() < v.gasRate * 0.75) {
        RENDER.spawnParticles([{
          kind: 'bubble',
          x: v.x + 14 + Math.random() * Math.max(8, v.width - 28),
          y: v.y + v.height - 10,
          vx: (Math.random() - 0.5) * 14,
          vy: -45 - Math.random() * 45,
          r: 2 + Math.random() * 3,
          life: 0.65,
          maxLife: 0.65
        }]);
        if (bubbleSoundCooldown <= 0 && v.gasRate > 0.4) {
          AUDIO.playBubble();
          bubbleSoundCooldown = 0.22;
        }
      }

      if (v.steamRate > 0.12 && Math.random() < v.steamRate * 0.45) {
        RENDER.spawnParticles([{
          kind: 'steam',
          x: v.x + v.width * 0.3 + Math.random() * v.width * 0.4,
          y: v.y + 4,
          vx: (Math.random() - 0.5) * 18 - (state.fumeHood ? 12 : 0),
          vy: -32 - Math.random() * 25 - (state.fumeHood ? 35 : 0),
          r: 5 + Math.random() * 6,
          life: 1.1,
          maxLife: 1.1
        }]);
      }

      if (v.sparkTimer > 0 && Math.random() < 0.7) {
        RENDER.spawnParticles([{
          kind: 'spark',
          x: v.x + v.width / 2,
          y: v.y + v.height * 0.45,
          vx: (Math.random() - 0.5) * 120,
          vy: -80 - Math.random() * 90,
          gravity: 260,
          r: 2.5 + Math.random() * 2,
          life: 0.45,
          maxLife: 0.45,
          color: '#fde047'
        }]);
      }
    }

    // Sensör probları
    for (const s of sensors) {
      if (s.sensorType === 'stopwatch') {
        if (s.running) s.elapsed = (s.elapsed || 0) + dt;
        continue;
      }
      const probeX = s.x + s.width / 2;
      const probeY = s.y + s.height;
      const target = vessels.find(v =>
        probeX >= v.x - 8 && probeX <= v.x + v.width + 8 &&
        probeY >= v.y && probeY <= v.y + v.height + 16
      );
      if (s.sensorType === 'ph') {
        s.measuredPh = target && target.volume > 0.1 ? target.ph : null;
      } else if (s.sensorType === 'temp') {
        s.measuredTemp = target ? target.temp : null;
      }
    }
  }

  function refreshLiveReadouts() {
    const sel = getSelectedItem();
    if (!sel) return;
    if (sel.kind === 'vessel') {
      document.getElementById('m-volume').textContent = `${sel.volume.toFixed(1)} / ${sel.capacity} mL`;
      document.getElementById('m-temp').textContent = `${sel.temp.toFixed(1)} °C`;
      document.getElementById('m-ph').textContent = sel.volume > 0.1 ? sel.ph.toFixed(2) : '—';
      document.getElementById('m-mass').textContent = `${sel.mass.toFixed(2)} g`;
      const phPercent = Math.max(0, Math.min(100, (sel.ph / 14) * 100));
      document.getElementById('ph-marker').style.left = `${phPercent}%`;
    } else if (sel.kind === 'machine' && (sel.machineType === 'balance' || sel.machineType === 'spectro')) {
      const lcd = document.querySelector('#machine-controls-body .lcd-readout');
      if (lcd) {
        if (sel.machineType === 'balance') {
          lcd.textContent = `${((sel.rawMass || 0) - (sel.tareOffset || 0)).toFixed(2)} g`;
        } else {
          const r = sel.lastReading || { abs: 0, trans: 100 };
          lcd.textContent = `Abs: ${r.abs.toFixed(3)} | %T: ${r.trans.toFixed(1)}%`;
        }
      }
    } else if (sel.kind === 'sensor') {
      const lcd = document.querySelector('#machine-controls-body .lcd-readout');
      if (lcd) {
        if (sel.sensorType === 'ph') lcd.textContent = sel.measuredPh != null ? `pH ${sel.measuredPh.toFixed(2)}` : 'Ölçüm yok — Kabın içine sürükleyin';
        else if (sel.sensorType === 'temp') {
          const val = sel.measuredTemp != null ? sel.measuredTemp : state.ambientTemp;
          lcd.textContent = `${val.toFixed(1)} °C (${(val + 273.15).toFixed(1)} K)`;
        } else if (sel.sensorType === 'stopwatch') {
          lcd.textContent = `${(sel.elapsed || 0).toFixed(1)} sn`;
        }
      }
    }
  }

  function handleReactionEvent(ev) {
    addLog(ev.message, ev.type, ev.equation);
    if (ev.type === 'danger') {
      showAlert(ev.message, 'danger');
      AUDIO.playAlert();
    } else {
      setStatus(ev.message);
    }
    if (state.selectedId && ev.vessel && state.selectedId === ev.vessel.uid) {
      updateInspector();
    }
  }

  function showAlert(msg, level = 'warning') {
    alertBanner.className = `alert-banner ${level}`;
    alertText.textContent = msg;
    alertBanner.classList.remove('hidden');
    clearTimeout(showAlert._t);
    showAlert._t = setTimeout(() => alertBanner.classList.add('hidden'), 5000);
  }

  function setStatus(msg) {
    benchStatusEl.textContent = msg;
  }

  function addLog(text, type = 'info', equation = '') {
    const container = document.getElementById('notebook-entries');
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    const time = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    entry.innerHTML = `
      <span class="log-time">${time}</span>
      <p>${text}</p>
      ${equation ? `<code class="log-equation">${equation}</code>` : ''}
    `;
    container.prepend(entry);
    state.logCount += 1;
    document.getElementById('log-count').textContent = String(state.logCount);
  }

  init();
})();
