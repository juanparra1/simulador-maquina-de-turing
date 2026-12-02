(function (root) {
  'use strict';

  /**
   * Cinta infinita simulada mediante un Map<number, string>.
   * Cualquier celda no escrita contiene el símbolo blanco (blank).
   */
  class Tape {
    constructor(input = '', blank = 'B') {
      this.blank = blank;
      this.cells = new Map();
      this.head = 0;

      if (typeof input === 'string' && input.length > 0) {
        for (let i = 0; i < input.length; i++) {
          if (input[i] !== blank) {
            this.cells.set(i, input[i]);
          }
        }
      }
    }

    read() {
      return this.cells.has(this.head) ? this.cells.get(this.head) : this.blank;
    }

    write(symbol) {
      if (symbol === this.blank) {
        this.cells.delete(this.head);
      } else {
        this.cells.set(this.head, symbol);
      }
    }

    move(dir) {
      if (dir === 'L') this.head -= 1;
      else if (dir === 'R') this.head += 1;
      // 'S' (Stay) mantiene el cabezal en su posición actual.
    }

    clone() {
      const copy = new Tape('', this.blank);
      copy.cells = new Map(this.cells);
      copy.head = this.head;
      return copy;
    }

    /**
     * Devuelve el rango visible de índices alrededor de las celdas usadas y del cabezal.
     */
    getBounds(padding = 2) {
      let min = this.head;
      let max = this.head;
      for (const idx of this.cells.keys()) {
        if (idx < min) min = idx;
        if (idx > max) max = idx;
      }
      return { min: min - padding, max: max + padding };
    }

    /**
     * Devuelve una representación compacta de la Descripción Instantánea (ID)
     * marcando la posición del cabezal con [símbolo].
     */
    toIDString() {
      const { min, max } = this.getBounds(0);
      let out = '';
      for (let i = min; i <= max; i++) {
        const ch = this.cells.has(i) ? this.cells.get(i) : this.blank;
        out += i === this.head ? `[${ch}]` : ch;
      }
      return out;
    }

    /**
     * Firma canónica para deduplicación de configuraciones en búsqueda BFS.
     */
    signature() {
      const keys = Array.from(this.cells.keys()).sort((a, b) => a - b);
      const content = keys.map((k) => `${k}:${this.cells.get(k)}`).join(',');
      return `${this.head}|${content}`;
    }
  }

  /**
   * Construye la clave de búsqueda para la función de transición δ(q, s_1, ..., s_k).
   */
  function makeTransitionKey(state, symbols) {
    return `${state}|${symbols.join(',')}`;
  }

  /**
   * Formatea una regla de transición en notación formal legible.
   */
  function formatRule(rule, tapeCount) {
    const readStr = tapeCount === 1 ? rule.read[0] : `(${rule.read.join(', ')})`;
    const writeStr = tapeCount === 1 ? rule.write[0] : `(${rule.write.join(', ')})`;
    const moveStr = tapeCount === 1 ? rule.move[0] : `(${rule.move.join(', ')})`;
    return `δ(${rule.from}, ${readStr}) → (${rule.to}, ${writeStr}, ${moveStr})`;
  }

  /**
   * Indexa las reglas de una máquina en un Map: "estado|s1,s2,..." -> Array<Rule>.
   * Sirve tanto para máquinas deterministas (lista de 1 regla) como no deterministas (1..n reglas).
   */
  function indexTransitions(machine) {
    const map = new Map();
    machine.transitions.forEach((rule, index) => {
      const normalized = {
        id: index,
        from: rule.from,
        read: Array.isArray(rule.read) ? rule.read : [rule.read],
        to: rule.to,
        write: Array.isArray(rule.write) ? rule.write : [rule.write],
        move: Array.isArray(rule.move) ? rule.move : [rule.move],
        note: rule.note || ''
      };
      const key = makeTransitionKey(normalized.from, normalized.read);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(normalized);
    });
    return map;
  }

  /**
   * Crea las k cintas iniciales (cinta 1 con la entrada, cintas 2..k en blanco).
   */
  function createInitialTapes(machine, input) {
    const tapes = [];
    for (let i = 0; i < machine.tapeCount; i++) {
      tapes.push(new Tape(i === 0 ? input : '', machine.blank));
    }
    return tapes;
  }

  /**
   * Valida que la entrada solo contenga símbolos de Σ.
   */
  function validateInput(machine, input) {
    const allowed = new Set(machine.inputAlphabet);
    const invalid = [];
    for (const ch of input) {
      if (!allowed.has(ch) && !invalid.includes(ch)) {
        invalid.push(ch);
      }
    }
    return invalid;
  }

  /**
   * Simulador de Máquina de Turing Determinista (soporta k >= 1 cintas).
   */
  class DeterministicTM {
    constructor(machine, input = '', options = {}) {
      this.machine = machine;
      this.maxSteps = options.maxSteps || 500;
      this.transitionMap = indexTransitions(machine);
      this.acceptSet = new Set(machine.acceptStates);
      this.reset(input);
    }

    reset(input = '') {
      this.input = input;
      this.tapes = createInitialTapes(this.machine, input);
      this.state = this.machine.startState;
      this.steps = 0;
      this.lastRuleId = null;
      this.lastRuleText = null;
      this.history = [];
      this.status = this.acceptSet.has(this.state) ? 'accepted' : 'running';
      this.message = this.status === 'accepted'
        ? `Estado inicial ${this.state} es de aceptación.`
        : 'Listo para ejecutar.';
    }

    step() {
      if (this.status !== 'running') return this.getSnapshot();

      if (this.steps >= this.maxSteps) {
        this.status = 'halted_limit';
        this.message = `Límite de seguridad alcanzado (${this.maxSteps} pasos).`;
        return this.getSnapshot();
      }

      const symbols = this.tapes.map((t) => t.read());
      const key = makeTransitionKey(this.state, symbols);
      const candidates = this.transitionMap.get(key);

      if (!candidates || candidates.length === 0) {
        this.status = 'rejected';
        this.lastRuleId = null;
        this.lastRuleText = null;
        const symLabel = this.machine.tapeCount === 1 ? symbols[0] : `(${symbols.join(', ')})`;
        this.message = `Sin transición definida para (${this.state}, ${symLabel}). Cadena rechazada.`;
        return this.getSnapshot();
      }

      const rule = candidates[0];
      for (let i = 0; i < this.machine.tapeCount; i++) {
        this.tapes[i].write(rule.write[i]);
        this.tapes[i].move(rule.move[i]);
      }

      this.state = rule.to;
      this.steps += 1;
      this.lastRuleId = rule.id;
      this.lastRuleText = formatRule(rule, this.machine.tapeCount);
      this.history.push({
        step: this.steps,
        ruleId: rule.id,
        ruleText: this.lastRuleText,
        state: this.state,
        tapesID: this.tapes.map((t) => t.toIDString())
      });

      if (this.acceptSet.has(this.state)) {
        this.status = 'accepted';
        this.message = `Cadena aceptada en ${this.steps} paso(s) al alcanzar ${this.state}.`;
      } else {
        this.message = rule.note
          ? `Paso ${this.steps}: ${rule.note}`
          : `Paso ${this.steps}: aplicada ${this.lastRuleText}`;
      }

      return this.getSnapshot();
    }

    runToCompletion() {
      while (this.status === 'running') {
        this.step();
      }
      return this.getSnapshot();
    }

    getSnapshot() {
      return {
        mode: 'deterministic',
        status: this.status,
        state: this.state,
        steps: this.steps,
        tapes: this.tapes,
        lastRuleIds: this.lastRuleId !== null ? [this.lastRuleId] : [],
        lastRuleText: this.lastRuleText,
        message: this.message,
        history: this.history
      };
    }
  }

  /**
   * Simulador de Máquina de Turing No Determinista (soporta k >= 1 cintas).
   * Explora el árbol de cómputo mediante Búsqueda en Anchura (BFS) nivel por nivel:
   * cada llamada a step() avanza un nivel completo de todas las ramas activas.
   */
  class NonDeterministicTM {
    constructor(machine, input = '', options = {}) {
      this.machine = machine;
      this.maxDepth = options.maxDepth || 120;
      this.maxActiveBranches = options.maxActiveBranches || 64;
      this.transitionMap = indexTransitions(machine);
      this.acceptSet = new Set(machine.acceptStates);
      this.reset(input);
    }

    reset(input = '') {
      this.input = input;
      this.depth = 0;
      this.nextBranchId = 1;
      this.visited = new Set();

      const rootTapes = createInitialTapes(this.machine, input);
      const rootStatus = this.acceptSet.has(this.machine.startState) ? 'accepted' : 'active';
      const root = {
        id: this.nextBranchId++,
        parentId: null,
        state: this.machine.startState,
        tapes: rootTapes,
        status: rootStatus,
        lastRuleId: null,
        lastRuleText: 'Configuración inicial',
        path: [{
          depth: 0,
          state: this.machine.startState,
          ruleText: 'Inicio',
          tapesID: rootTapes.map((t) => t.toIDString())
        }]
      };

      this.visited.add(this._configSignature(root.state, root.tapes));
      this.branches = [root];
      this.deadInLastStep = [];
      this.lastRuleIds = [];
      this.selectedBranchId = root.id;
      this.winningBranch = rootStatus === 'accepted' ? root : null;
      this.status = rootStatus === 'accepted' ? 'accepted' : 'running';
      this.message = this.status === 'accepted'
        ? `La rama #${root.id} acepta en el nivel 0.`
        : 'Listo para explorar ramas en anchura (BFS).';
    }

    _configSignature(state, tapes) {
      return `${state}##${tapes.map((t) => t.signature()).join('||')}`;
    }

    selectBranch(branchId) {
      const exists = this.branches.some((b) => b.id === branchId) ||
        this.deadInLastStep.some((b) => b.id === branchId) ||
        (this.winningBranch && this.winningBranch.id === branchId);
      if (exists) {
        this.selectedBranchId = branchId;
      }
    }

    step() {
      if (this.status !== 'running') return this.getSnapshot();

      if (this.depth >= this.maxDepth) {
        this.status = 'halted_limit';
        this.message = `Límite de profundidad BFS alcanzado (${this.maxDepth} niveles).`;
        return this.getSnapshot();
      }

      const nextBranches = [];
      const deadThisStep = [];
      const appliedRuleIds = new Set();
      let winner = null;
      let truncated = false;

      for (const branch of this.branches) {
        if (branch.status !== 'active') continue;

        const symbols = branch.tapes.map((t) => t.read());
        const key = makeTransitionKey(branch.state, symbols);
        const candidates = this.transitionMap.get(key);

        if (!candidates || candidates.length === 0) {
          deadThisStep.push({
            ...branch,
            status: 'dead',
            deathReason: `Sin transición para (${branch.state}, ${
              this.machine.tapeCount === 1 ? symbols[0] : `(${symbols.join(', ')})`
            })`
          });
          continue;
        }

        for (const rule of candidates) {
          if (nextBranches.length >= this.maxActiveBranches) {
            truncated = true;
            break;
          }

          const newTapes = branch.tapes.map((t) => t.clone());
          for (let i = 0; i < this.machine.tapeCount; i++) {
            newTapes[i].write(rule.write[i]);
            newTapes[i].move(rule.move[i]);
          }

          const sig = this._configSignature(rule.to, newTapes);
          if (this.visited.has(sig)) {
            continue;
          }
          this.visited.add(sig);

          appliedRuleIds.add(rule.id);
          const ruleText = formatRule(rule, this.machine.tapeCount);
          const isAccept = this.acceptSet.has(rule.to);

          const child = {
            id: this.nextBranchId++,
            parentId: branch.id,
            state: rule.to,
            tapes: newTapes,
            status: isAccept ? 'accepted' : 'active',
            lastRuleId: rule.id,
            lastRuleText: ruleText,
            path: branch.path.concat([{
              depth: this.depth + 1,
              state: rule.to,
              ruleText,
              tapesID: newTapes.map((t) => t.toIDString())
            }])
          };

          nextBranches.push(child);
          if (isAccept && !winner) {
            winner = child;
          }
        }
      }

      this.depth += 1;
      this.branches = nextBranches;
      this.deadInLastStep = deadThisStep;
      this.lastRuleIds = Array.from(appliedRuleIds);

      if (winner) {
        this.winningBranch = winner;
        this.selectedBranchId = winner.id;
        this.status = 'accepted';
        this.message = `Cadena aceptada en el nivel ${this.depth} por la rama #${winner.id} (estado ${winner.state}).`;
      } else if (nextBranches.length === 0) {
        this.status = 'rejected';
        if (deadThisStep.length > 0) {
          this.selectedBranchId = deadThisStep[0].id;
        }
        this.message = `Todas las ramas murieron al llegar al nivel ${this.depth}. Cadena rechazada.`;
      } else {
        // Mantener la selección si sigue viva, o enfocarse en la primera rama activa.
        if (!nextBranches.some((b) => b.id === this.selectedBranchId)) {
          this.selectedBranchId = nextBranches[0].id;
        }
        const extra = truncated ? ' (frontera acotada por límite de ramas)' : '';
        this.message = `Nivel ${this.depth}: ${nextBranches.length} rama(s) activa(s), ${deadThisStep.length} descartada(s).${extra}`;
      }

      return this.getSnapshot();
    }

    runToCompletion() {
      while (this.status === 'running') {
        this.step();
      }
      return this.getSnapshot();
    }

    getFocusedBranch() {
      if (this.winningBranch && this.selectedBranchId === this.winningBranch.id) {
        return this.winningBranch;
      }
      return (
        this.branches.find((b) => b.id === this.selectedBranchId) ||
        this.deadInLastStep.find((b) => b.id === this.selectedBranchId) ||
        this.branches[0] ||
        this.deadInLastStep[0] ||
        null
      );
    }

    getSnapshot() {
      const focused = this.getFocusedBranch();
      return {
        mode: 'nondeterministic',
        status: this.status,
        state: focused ? focused.state : this.machine.startState,
        steps: this.depth,
        tapes: focused ? focused.tapes : createInitialTapes(this.machine, this.input),
        lastRuleIds: this.lastRuleIds,
        lastRuleText: focused ? focused.lastRuleText : null,
        message: this.message,
        branches: this.branches,
        deadBranches: this.deadInLastStep,
        selectedBranchId: focused ? focused.id : null,
        winningBranch: this.winningBranch,
        focusedBranch: focused
      };
    }
  }

  function createSimulator(machine, input = '', options = {}) {
    return machine.nondeterministic
      ? new NonDeterministicTM(machine, input, options)
      : new DeterministicTM(machine, input, options);
  }

  const api = {
    Tape,
    DeterministicTM,
    NonDeterministicTM,
    createSimulator,
    validateInput,
    formatRule
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TMEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
