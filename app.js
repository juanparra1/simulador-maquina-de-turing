(function () {
  'use strict';

  const { createSimulator, validateInput } = window.TMEngine;
  const { renderGraphSVG } = window.TMGraph;
  const EXAMPLES = window.TMExamples;

  let currentMachine = EXAMPLES[0];
  let simulator = null;
  let timerId = null;

  // Referencias DOM
  const els = {
    selector: document.getElementById('machineSelector'),
    title: document.getElementById('machineTitle'),
    language: document.getElementById('machineLanguage'),
    typePill: document.getElementById('machineTypePill'),
    summary: document.getElementById('machineSummary'),
    strategy: document.getElementById('machineStrategy'),
    tupleGrid: document.getElementById('tupleGrid'),
    input: document.getElementById('inputString'),
    btnLoad: document.getElementById('btnLoad'),
    presets: document.getElementById('presetsContainer'),
    inputError: document.getElementById('inputError'),
    btnStep: document.getElementById('btnStep'),
    btnRun: document.getElementById('btnRun'),
    btnFastForward: document.getElementById('btnFastForward'),
    btnReset: document.getElementById('btnReset'),
    speedRange: document.getElementById('speedRange'),
    speedLabel: document.getElementById('speedLabel'),
    statusBadge: document.getElementById('statusBadge'),
    currentState: document.getElementById('currentState'),
    stepMetricLabel: document.getElementById('stepMetricLabel'),
    stepCount: document.getElementById('stepCount'),
    branchMetric: document.getElementById('branchMetric'),
    activeBranchCount: document.getElementById('activeBranchCount'),
    statusMessage: document.getElementById('statusMessage'),
    focusedBranchNote: document.getElementById('focusedBranchNote'),
    tapesContainer: document.getElementById('tapesContainer'),
    graphContainer: document.getElementById('graphContainer'),
    legendNdItem: document.getElementById('legendNdItem'),
    ndPanel: document.getElementById('ndPanel'),
    branchesGrid: document.getElementById('branchesGrid'),
    winningTrace: document.getElementById('winningTrace'),
    deltaSignature: document.getElementById('deltaSignature'),
    deltaTableBody: document.getElementById('deltaTableBody')
  };

  function stopAutoRun() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
      els.btnRun.textContent = '▶ Ejecutar';
    }
  }

  function renderSelector() {
    els.selector.innerHTML = '';
    EXAMPLES.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `machine-tab${m.nondeterministic ? ' is-nd' : ''}${m.id === currentMachine.id ? ' active' : ''}`;
      btn.innerHTML = `
        <span class="tab-tag">${m.shortTag}</span>
        <span class="tab-name">${m.name}</span>
        <span class="tab-lang">${m.languageNotation}</span>
      `;
      btn.addEventListener('click', () => selectMachine(m.id));
      els.selector.appendChild(btn);
    });
  }

  function renderMachineInfo() {
    const m = currentMachine;
    els.title.textContent = m.name;
    els.language.textContent = m.languageNotation;
    els.typePill.textContent = m.shortTag;
    els.typePill.className = `type-pill${m.nondeterministic ? ' nd' : ''}`;
    els.summary.textContent = m.summary;
    els.strategy.textContent = m.strategy;

    const tupleItems = [
      { label: 'Q (Estados)', value: `{ ${m.states.join(', ')} }` },
      { label: 'Σ (Alfabeto entrada)', value: `{ ${m.inputAlphabet.join(', ')} }` },
      { label: 'Γ (Alfabeto cinta)', value: `{ ${m.tapeAlphabet.join(', ')} }` },
      { label: 'q₀ (Inicial) / B (Blanco)', value: `${m.startState}  /  ${m.blank}` },
      { label: 'F (Aceptación)', value: `{ ${m.acceptStates.join(', ')} }` },
      { label: 'Cintas (k)', value: `${m.tapeCount}` }
    ];

    els.tupleGrid.innerHTML = tupleItems
      .map(
        (item) => `
        <div class="tuple-item">
          <span>${item.label}</span>
          <code>${item.value}</code>
        </div>`
      )
      .join('');

    // Firma de la función delta
    const kSup = m.tapeCount === 1 ? '' : `^${m.tapeCount}`;
    const moveSet = m.tapeCount === 1 ? '{L, R, S}' : `{L, R, S}^${m.tapeCount}`;
    els.deltaSignature.textContent = m.nondeterministic
      ? `δ : Q × Γ${kSup} → P(Q × Γ${kSup} × ${moveSet})   (⚡ indica bifurcación no determinista)`
      : `δ : Q × Γ${kSup} → Q × Γ${kSup} × ${moveSet}`;

    // Botones de pruebas rápidas
    els.presets.innerHTML = '';
    m.presets.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `preset-btn ${p.expected === 'accepted' ? 'accept' : 'reject'}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        els.input.value = p.value;
        loadInput(p.value);
      });
      els.presets.appendChild(btn);
    });

    renderDeltaTable([]);
  }

  function renderDeltaTable(activeRuleIds) {
    const m = currentMachine;
    const activeSet = new Set(activeRuleIds);

    // Detectar qué pares (estado, lectura) tienen más de una regla (bifurcación)
    const keyCounts = new Map();
    m.transitions.forEach((r) => {
      const key = `${r.from}|${r.read.join(',')}`;
      keyCounts.set(key, (keyCounts.get(key) || 0) + 1);
    });

    els.deltaTableBody.innerHTML = m.transitions
      .map((r, idx) => {
        const key = `${r.from}|${r.read.join(',')}`;
        const isBranch = keyCounts.get(key) > 1;
        const isActive = activeSet.has(idx);
        const readStr = m.tapeCount === 1 ? r.read[0] : `(${r.read.join(', ')})`;
        const writeStr = m.tapeCount === 1 ? r.write[0] : `(${r.write.join(', ')})`;
        const moveStr = m.tapeCount === 1 ? r.move[0] : `(${r.move.join(', ')})`;
        const classes = [
          isActive ? 'rule-active' : '',
          isBranch ? 'rule-branch-pair' : ''
        ]
          .filter(Boolean)
          .join(' ');

        return `
          <tr class="${classes}">
            <td class="mono">${r.from}</td>
            <td class="mono">${readStr}</td>
            <td class="mono">${r.to}</td>
            <td class="mono">${writeStr}</td>
            <td class="mono">${moveStr}</td>
            <td>${r.note || ''}</td>
          </tr>`;
      })
      .join('');
  }

  function renderTapes(tapes) {
    const inputAlphabetSet = new Set(currentMachine.inputAlphabet);
    const blank = currentMachine.blank;

    els.tapesContainer.innerHTML = tapes
      .map((tape, tIdx) => {
        const { min, max } = tape.getBounds(3);
        const cellsHtml = [];

        for (let i = min; i <= max; i++) {
          const symbol = tape.cells.has(i) ? tape.cells.get(i) : blank;
          const isHead = i === tape.head;
          const isBlank = symbol === blank;
          const isMarked = !isBlank && !inputAlphabetSet.has(symbol);
          const cellClasses = [
            'cell',
            isHead ? 'active-head' : '',
            isBlank ? 'blank' : '',
            isMarked ? 'marked' : ''
          ]
            .filter(Boolean)
            .join(' ');

          cellsHtml.push(`
            <div class="cell-wrap">
              <div class="head-pointer">${isHead ? '▼' : ''}</div>
              <div class="${cellClasses}">${symbol}</div>
              <div class="cell-index">${i}</div>
            </div>
          `);
        }

        return `
          <div class="tape-block">
            <div class="tape-header">
              <strong>Cinta ${tIdx + 1}</strong>
              <span>Cabezal en índice <code>${tape.head}</code> · Leyendo <code>${tape.read()}</code></span>
            </div>
            <div class="tape-strip">
              <span class="tape-ellipsis">…</span>
              ${cellsHtml.join('')}
              <span class="tape-ellipsis">…</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderNonDeterministicPanel(snap) {
    if (snap.mode !== 'nondeterministic') {
      els.ndPanel.classList.add('hidden');
      els.branchMetric.classList.add('hidden');
      els.focusedBranchNote.classList.add('hidden');
      return;
    }

    els.ndPanel.classList.remove('hidden');
    els.branchMetric.classList.remove('hidden');
    els.activeBranchCount.textContent = String(snap.branches.length);

    if (snap.focusedBranch) {
      els.focusedBranchNote.classList.remove('hidden');
      const statusLabel =
        snap.focusedBranch.status === 'accepted'
          ? 'ACEPTA'
          : snap.focusedBranch.status === 'dead'
            ? 'DESCARTADA'
            : 'ACTIVA';
      els.focusedBranchNote.textContent =
        `Inspeccionando Rama #${snap.focusedBranch.id} [${statusLabel}] · Última transición: ${snap.focusedBranch.lastRuleText}`;
    } else {
      els.focusedBranchNote.classList.add('hidden');
    }

    const allCards = [];

    snap.branches.forEach((b) => {
      allCards.push(createBranchCardHtml(b, b.id === snap.selectedBranchId));
    });

    snap.deadBranches.forEach((b) => {
      allCards.push(createBranchCardHtml(b, b.id === snap.selectedBranchId));
    });

    els.branchesGrid.innerHTML = allCards.join('');

    els.branchesGrid.querySelectorAll('.branch-card').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number(el.dataset.branchId);
        simulator.selectBranch(id);
        renderSimulation();
      });
    });

    if (snap.winningBranch) {
      els.winningTrace.classList.remove('hidden');
      const items = snap.winningBranch.path
        .map(
          (p) =>
            `<li>Nivel ${p.depth} · <strong>${p.state}</strong> · ${p.tapesID
              .map((s, idx) => (currentMachine.tapeCount > 1 ? `C${idx + 1}:${s}` : s))
              .join(' | ')} <em>(${p.ruleText})</em></li>`
        )
        .join('');
      els.winningTrace.innerHTML = `
        <h4>Camino de aceptación (Rama #${snap.winningBranch.id})</h4>
        <ol class="trace-list">${items}</ol>
      `;
    } else {
      els.winningTrace.classList.add('hidden');
    }
  }

  function createBranchCardHtml(branch, isSelected) {
    const classes = [
      'branch-card',
      isSelected ? 'selected' : '',
      branch.status === 'accepted' ? 'accepted' : '',
      branch.status === 'dead' ? 'dead' : ''
    ]
      .filter(Boolean)
      .join(' ');

    const badge =
      branch.status === 'accepted'
        ? '✓ Acepta'
        : branch.status === 'dead'
          ? '✕ Muerta'
          : '● Activa';

    const tapesLine = branch.tapes
      .map((t, i) => (currentMachine.tapeCount > 1 ? `C${i + 1}: ${t.toIDString()}` : t.toIDString()))
      .join('<br />');

    const footer = branch.status === 'dead' ? branch.deathReason : branch.lastRuleText;

    return `
      <div class="${classes}" data-branch-id="${branch.id}">
        <div class="branch-top">
          <span class="branch-id">Rama #${branch.id} (${badge})</span>
          <span class="branch-state">${branch.state}</span>
        </div>
        <div class="branch-tapes">${tapesLine}</div>
        <div class="branch-rule">${footer}</div>
      </div>
    `;
  }

  function renderSimulation() {
    const snap = simulator.getSnapshot();

    const statusLabels = {
      running: 'En ejecución',
      accepted: 'Aceptada',
      rejected: 'Rechazada',
      halted_limit: 'Límite alcanzado'
    };

    els.statusBadge.textContent = statusLabels[snap.status] || snap.status;
    els.statusBadge.className = `status-badge ${snap.status}`;
    els.currentState.textContent = snap.state;
    els.stepMetricLabel.textContent = snap.mode === 'nondeterministic' ? 'Nivel BFS' : 'Pasos';
    els.stepCount.textContent = String(snap.steps);
    els.statusMessage.textContent = snap.message;

    const isDone = snap.status !== 'running';
    els.btnStep.disabled = isDone;
    els.btnRun.disabled = isDone;
    els.btnFastForward.disabled = isDone;
    if (isDone) stopAutoRun();

    renderTapes(snap.tapes);
    els.legendNdItem.classList.toggle('hidden', snap.mode !== 'nondeterministic');
    els.graphContainer.innerHTML = renderGraphSVG(currentMachine, snap);
    renderNonDeterministicPanel(snap);
    renderDeltaTable(snap.lastRuleIds);
  }

  function loadInput(rawValue) {
    stopAutoRun();
    const cleaned = rawValue.trim();
    const invalid = validateInput(currentMachine, cleaned);

    if (invalid.length > 0) {
      els.inputError.textContent =
        `Símbolo(s) fuera del alfabeto Σ = { ${currentMachine.inputAlphabet.join(', ')} }: ${invalid.join(', ')}`;
      els.inputError.classList.remove('hidden');
      return;
    }

    els.inputError.classList.add('hidden');
    simulator = createSimulator(currentMachine, cleaned);
    renderSimulation();
  }

  function selectMachine(machineId) {
    stopAutoRun();
    currentMachine = EXAMPLES.find((m) => m.id === machineId) || EXAMPLES[0];
    renderSelector();
    renderMachineInfo();
    const defaultInput = currentMachine.presets[0].value;
    els.input.value = defaultInput;
    loadInput(defaultInput);
  }

  function toggleAutoRun() {
    if (timerId !== null) {
      stopAutoRun();
      return;
    }
    if (simulator.getSnapshot().status !== 'running') return;

    els.btnRun.textContent = '⏸ Pausar';
    const intervalMs = Number(els.speedRange.value);
    timerId = setInterval(() => {
      const snap = simulator.step();
      renderSimulation();
      if (snap.status !== 'running') {
        stopAutoRun();
      }
    }, intervalMs);
  }

  // Eventos
  els.btnLoad.addEventListener('click', () => loadInput(els.input.value));
  els.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadInput(els.input.value);
  });

  els.btnStep.addEventListener('click', () => {
    stopAutoRun();
    simulator.step();
    renderSimulation();
  });

  els.btnRun.addEventListener('click', toggleAutoRun);

  els.btnFastForward.addEventListener('click', () => {
    stopAutoRun();
    simulator.runToCompletion();
    renderSimulation();
  });

  els.btnReset.addEventListener('click', () => loadInput(els.input.value));

  els.speedRange.addEventListener('input', () => {
    els.speedLabel.textContent = `${els.speedRange.value} ms`;
    if (timerId !== null) {
      stopAutoRun();
      toggleAutoRun();
    }
  });

  // Inicialización
  selectMachine(EXAMPLES[0].id);
})();
