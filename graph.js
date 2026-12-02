(function (root) {
  'use strict';

  /**
   * Layouts diseñados por máquina para evitar cruces de aristas y solapamientos.
   * Si se añade una máquina nueva sin layout manual, se calcula uno circular automáticamente.
   */
  const LAYOUTS = {
    'mtd-1': {
      width: 920,
      height: 455,
      nodes: {
        q0: { x: 115, y: 180 },
        q1: { x: 335, y: 112, loopDir: 'top' },
        q2: { x: 580, y: 112, loopDir: 'top' },
        q3: { x: 580, y: 245, loopDir: 'right' },
        q4: { x: 315, y: 350, loopDir: 'bottom' },
        q5: { x: 555, y: 350, loopDir: 'bottom' },
        q_acc: { x: 785, y: 350 }
      },
      edgeCurves: {
        'q0->q4': 18,
        'q3->q0': 0,
        'q2->q3': 0
      }
    },
    'mtd-2': {
      width: 940,
      height: 320,
      nodes: {
        q_copy: { x: 135, y: 175, loopDir: 'top' },
        q_rewind: { x: 390, y: 175, loopDir: 'top' },
        q_cmp: { x: 645, y: 175, loopDir: 'top' },
        q_acc: { x: 845, y: 175 }
      },
      edgeCurves: {
        'q_rewind->q_acc': 95
      }
    },
    'mtnd-1': {
      width: 940,
      height: 405,
      nodes: {
        q_guess: { x: 115, y: 195, loopDir: 'top' },
        q_left: { x: 315, y: 195, loopDir: 'bottom' },
        q_match_a: { x: 535, y: 102, loopDir: 'top' },
        q_match_b: { x: 535, y: 288, loopDir: 'bottom' },
        q_verify: { x: 705, y: 195, loopDir: 'top' },
        q_acc: { x: 865, y: 195 }
      },
      edgeCurves: {
        'q_left->q_match_a': -28,
        'q_match_a->q_left': -28,
        'q_left->q_match_b': -28,
        'q_match_b->q_left': -28
      }
    },
    'mtnd-2': {
      width: 940,
      height: 315,
      nodes: {
        q_copy: { x: 135, y: 185, loopDir: 'top' },
        q_rewind: { x: 390, y: 185, loopDir: 'top' },
        q_cmp: { x: 645, y: 185, loopDir: 'top' },
        q_acc: { x: 845, y: 185 }
      },
      edgeCurves: {}
    }
  };

  const NODE_RADIUS = 28;

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Formatea de forma compacta una transición para etiqueta de arista.
   */
  function formatEdgeLabel(rule, tapeCount) {
    if (tapeCount === 1) {
      return `${rule.read[0]} → ${rule.write[0]}, ${rule.move[0]}`;
    }
    return `(${rule.read.join(',')})→(${rule.write.join(',')}),(${rule.move.join(',')})`;
  }

  /**
   * Obtiene el layout de la máquina o genera uno circular automático si no existe.
   */
  function getLayout(machine) {
    if (LAYOUTS[machine.id]) return LAYOUTS[machine.id];

    const width = 900;
    const height = 340;
    const cx = width / 2;
    const cy = height / 2;
    const rx = 320;
    const ry = 110;
    const nodes = {};
    const n = machine.states.length;

    machine.states.forEach((st, idx) => {
      const angle = (2 * Math.PI * idx) / n - Math.PI;
      nodes[st] = {
        x: Math.round(cx + rx * Math.cos(angle)),
        y: Math.round(cy + ry * Math.sin(angle)),
        loopDir: Math.sin(angle) <= 0 ? 'top' : 'bottom'
      };
    });

    return { width, height, nodes, edgeCurves: {} };
  }

  /**
   * Agrupa las transiciones por par (from -> to) y detecta qué reglas son bifurcaciones ND.
   */
  function buildEdgeGroups(machine) {
    const branchKeyCounts = new Map();
    machine.transitions.forEach((r) => {
      const k = `${r.from}|${r.read.join(',')}`;
      branchKeyCounts.set(k, (branchKeyCounts.get(k) || 0) + 1);
    });

    const groups = new Map();
    machine.transitions.forEach((rule, idx) => {
      const pairKey = `${rule.from}->${rule.to}`;
      if (!groups.has(pairKey)) {
        groups.set(pairKey, {
          key: pairKey,
          from: rule.from,
          to: rule.to,
          rules: []
        });
      }
      const bKey = `${rule.from}|${rule.read.join(',')}`;
      groups.get(pairKey).rules.push({
        id: idx,
        rule,
        label: formatEdgeLabel(rule, machine.tapeCount),
        isBranch: branchKeyCounts.get(bKey) > 1
      });
    });

    return Array.from(groups.values());
  }

  /**
   * Genera el SVG completo del grafo de estados para la máquina y el snapshot actual.
   */
  function renderGraphSVG(machine, snapshot) {
    const layout = getLayout(machine);
    const acceptSet = new Set(machine.acceptStates);
    const activeRuleSet = new Set((snapshot && snapshot.lastRuleIds) || []);

    // Estado actual (enfocado) y estados ocupados por otras ramas activas (MTND)
    const focusedState = snapshot ? snapshot.state : machine.startState;
    const status = snapshot ? snapshot.status : 'running';
    const otherActiveStates = new Set();

    if (snapshot && snapshot.mode === 'nondeterministic' && Array.isArray(snapshot.branches)) {
      snapshot.branches.forEach((b) => {
        if (b.id !== snapshot.selectedBranchId) {
          otherActiveStates.add(b.state);
        }
      });
    }

    const edgeGroups = buildEdgeGroups(machine);
    const pairSet = new Set(edgeGroups.map((g) => g.key));

    const edgesMarkup = [];
    const labelsMarkup = [];

    for (const group of edgeGroups) {
      const fromPos = layout.nodes[group.from];
      const toPos = layout.nodes[group.to];
      if (!fromPos || !toPos) continue;

      const isActiveEdge = group.rules.some((r) => activeRuleSet.has(r.id));
      const hasBranchRule = group.rules.some((r) => r.isBranch);

      let pathD = '';
      let labelX = 0;
      let labelY = 0;

      if (group.from === group.to) {
        // Auto-lazo (self-loop) en dirección top, bottom o right
        const dir = fromPos.loopDir || 'top';
        if (dir === 'right') {
          const startX = fromPos.x + (NODE_RADIUS - 3);
          const startY = fromPos.y - 14;
          const endX = fromPos.x + (NODE_RADIUS - 3);
          const endY = fromPos.y + 14;
          const ctrlX = fromPos.x + (NODE_RADIUS + 48);

          pathD = `M ${startX} ${startY} C ${ctrlX} ${fromPos.y - 38}, ${ctrlX} ${fromPos.y + 38}, ${endX} ${endY}`;
          const maxLenRight = Math.max(...group.rules.map((r) => r.label.length));
          const halfBox = Math.max(46, maxLenRight * 6.5 + 12) / 2;
          labelX = fromPos.x + NODE_RADIUS + 42 + halfBox;
          labelY = fromPos.y - ((group.rules.length - 1) * 7);
        } else {
          const sign = dir === 'bottom' ? 1 : -1;
          const startX = fromPos.x - 14;
          const startY = fromPos.y + sign * (NODE_RADIUS - 3);
          const endX = fromPos.x + 14;
          const endY = fromPos.y + sign * (NODE_RADIUS - 3);
          const ctrlY = fromPos.y + sign * (NODE_RADIUS + 48);

          pathD = `M ${startX} ${startY} C ${fromPos.x - 38} ${ctrlY}, ${fromPos.x + 38} ${ctrlY}, ${endX} ${endY}`;
          labelX = fromPos.x;
          labelY = dir === 'bottom'
            ? fromPos.y + NODE_RADIUS + 46
            : fromPos.y - NODE_RADIUS - 44 - (group.rules.length - 1) * 14;
        }
      } else {
        // Arista entre dos nodos distintos
        const dx = toPos.x - fromPos.x;
        const dy = toPos.y - fromPos.y;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;

        // Normal perpendicular para curvar aristas
        const nx = -uy;
        const ny = ux;

        const hasReverse = pairSet.has(`${group.to}->${group.from}`);
        let curve = 0;
        if (layout.edgeCurves && typeof layout.edgeCurves[group.key] === 'number') {
          curve = layout.edgeCurves[group.key];
        } else if (hasReverse) {
          curve = -26;
        }

        const midX = (fromPos.x + toPos.x) / 2 + nx * curve;
        const midY = (fromPos.y + toPos.y) / 2 + ny * curve;

        // Dirección tangente en origen y destino para cortar exactamente en el borde del círculo
        const startDx = midX - fromPos.x;
        const startDy = midY - fromPos.y;
        const startDist = Math.hypot(startDx, startDy) || 1;
        const sx = fromPos.x + (startDx / startDist) * NODE_RADIUS;
        const sy = fromPos.y + (startDy / startDist) * NODE_RADIUS;

        const endDx = toPos.x - midX;
        const endDy = toPos.y - midY;
        const endDist = Math.hypot(endDx, endDy) || 1;
        const ex = toPos.x - (endDx / endDist) * (NODE_RADIUS + 5);
        const ey = toPos.y - (endDy / endDist) * (NODE_RADIUS + 5);

        pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;

        // Punto medio real sobre la curva Bézier cuadrática (t = 0.5)
        const bezMidX = 0.25 * sx + 0.5 * midX + 0.25 * ex;
        const bezMidY = 0.25 * sy + 0.5 * midY + 0.25 * ey;

        // Desplazar ligeramente la etiqueta fuera de la línea
        const labelOffset = curve === 0 ? -12 : (curve > 0 ? 14 : -14);
        labelX = bezMidX + nx * labelOffset;
        labelY = bezMidY + ny * labelOffset - ((group.rules.length - 1) * 7);
      }

      const edgeClass = [
        'graph-edge',
        isActiveEdge ? 'edge-active' : '',
        hasBranchRule && !isActiveEdge ? 'edge-branch' : ''
      ]
        .filter(Boolean)
        .join(' ');

      const markerId = isActiveEdge
        ? 'arrow-active'
        : hasBranchRule
          ? 'arrow-branch'
          : 'arrow-default';

      edgesMarkup.push(
        `<path class="${edgeClass}" d="${pathD}" marker-end="url(#${markerId})" />`
      );

      // Etiquetas apiladas con fondo suave para garantizar legibilidad
      const lineHeight = 14;
      const maxLen = Math.max(...group.rules.map((r) => r.label.length));
      const boxW = Math.max(46, maxLen * 6.5 + 12);
      const boxH = group.rules.length * lineHeight + 6;
      const boxX = labelX - boxW / 2;
      const boxY = labelY - 10;

      const labelLines = group.rules
        .map((r, i) => {
          const isLineActive = activeRuleSet.has(r.id);
          const cls = [
            'graph-edge-text',
            isLineActive ? 'text-active' : '',
            r.isBranch && !isLineActive ? 'text-branch' : ''
          ]
            .filter(Boolean)
            .join(' ');
          return `<text x="${labelX.toFixed(1)}" y="${(labelY + i * lineHeight + 1).toFixed(1)}" text-anchor="middle" class="${cls}">${escapeXml(r.label)}</text>`;
        })
        .join('');

      labelsMarkup.push(`
        <g class="graph-label-group">
          <rect x="${boxX.toFixed(1)}" y="${boxY.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="4" class="graph-label-bg${isActiveEdge ? ' bg-active' : ''}" />
          ${labelLines}
        </g>
      `);
    }

    // Flecha de estado inicial
    const startPos = layout.nodes[machine.startState];
    const startArrowMarkup = startPos
      ? `<g class="graph-start-arrow">
          <line x1="${startPos.x - NODE_RADIUS - 38}" y1="${startPos.y}" x2="${startPos.x - NODE_RADIUS - 5}" y2="${startPos.y}" class="start-line" marker-end="url(#arrow-start)" />
          <text x="${startPos.x - NODE_RADIUS - 42}" y="${startPos.y + 4}" text-anchor="end" class="start-label">inicio</text>
        </g>`
      : '';

    // Nodos de estado
    const nodesMarkup = machine.states
      .map((stateName) => {
        const pos = layout.nodes[stateName];
        if (!pos) return '';

        const isAccept = acceptSet.has(stateName);
        const isFocused = stateName === focusedState;
        const isOtherBranch = otherActiveStates.has(stateName);

        const nodeClasses = ['graph-node'];
        if (isFocused) {
          nodeClasses.push('node-focused');
          if (status === 'accepted') nodeClasses.push('node-accepted');
          else if (status === 'rejected') nodeClasses.push('node-rejected');
        } else if (isOtherBranch) {
          nodeClasses.push('node-nd-other');
        }

        const innerAcceptCircle = isAccept
          ? `<circle cx="${pos.x}" cy="${pos.y}" r="${NODE_RADIUS - 5}" class="node-accept-ring" />`
          : '';

        const ndHalo = isOtherBranch && isFocused
          ? `<circle cx="${pos.x}" cy="${pos.y}" r="${NODE_RADIUS + 5}" class="node-nd-halo" />`
          : '';

        const fontSize = stateName.length > 6 ? 10 : stateName.length > 4 ? 11.5 : 13;

        return `
          <g class="${nodeClasses.join(' ')}" data-state="${escapeXml(stateName)}">
            ${ndHalo}
            <circle cx="${pos.x}" cy="${pos.y}" r="${NODE_RADIUS}" class="node-circle" />
            ${innerAcceptCircle}
            <text x="${pos.x}" y="${pos.y + 4}" text-anchor="middle" font-size="${fontSize}" class="node-label">${escapeXml(stateName)}</text>
          </g>
        `;
      })
      .join('');

    return `
      <svg class="tm-graph-svg" viewBox="0 0 ${layout.width} ${layout.height}" role="img" aria-label="Grafo de estados de ${escapeXml(machine.name)}">
        <defs>
          <marker id="arrow-default" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
          </marker>
          <marker id="arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
          </marker>
          <marker id="arrow-branch" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#c084fc" />
          </marker>
          <marker id="arrow-start" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
          </marker>
        </defs>
        <g class="graph-edges">${edgesMarkup.join('')}</g>
        ${startArrowMarkup}
        <g class="graph-nodes">${nodesMarkup}</g>
        <g class="graph-labels">${labelsMarkup.join('')}</g>
      </svg>
    `;
  }

  const api = {
    renderGraphSVG,
    getLayout,
    buildEdgeGroups
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TMGraph = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
