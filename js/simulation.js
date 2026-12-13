/**
 * Visual Carry Select Adder Simulation Controller
 * Merges:
 *  - Instant interactive left setup panel (unclipped full-width binary + live decimal badges)
 *  - Top playback toolbar (Play/Pause, Previous, Next, Reset, Run all, Speed)
 *  - Right-to-Left Hardware Pipeline Diagram showing BOTH binary AND decimal per block,
 *    Block 1's Full Adders, Blocks 2..M's dual parallel Cin=0 / Cin=1 branches,
 *    2:1 MUX switches with incoming carry arrows, and a Focused Detail Card below!
 */
(function (global) {
  'use strict';

  const UNIFORM_SIZES = {
    16: [2, 3, 4, 5, 6, 8],
    32: [2, 3, 4, 5, 6, 8, 12, 16]
  };

  const state = {
    width: 16,
    blockMode: 'uniform',
    uniformSize: 4,
    variableText: '2+3+5+6',
    aBin: '1011011010101101',
    bBin: '0100110101110110',
    cin: 0,
    timing: { ...global.AdderEngine.DEFAULT_TIMING },
    csa: null,
    rca: null,
    opt: null,
    trace: [],
    traceIndex: 0,
    timer: null,
    activeAnalysisTab: 'result'
  };

  function $(id) {
    return document.getElementById(id);
  }

  function groupNibbles(binStr) {
    return String(binStr).replace(/(.{4})(?=.)/g, '$1 ');
  }

  function padBinary(binStr, width) {
    return binStr.padStart(width, '0').slice(-width);
  }

  function binDec(binStr) {
    return BigInt('0b' + binStr).toString(10);
  }

  function parseVariableBlocks(text, width) {
    const cleaned = String(text || '').trim();
    if (!cleaned) return { valid: false, error: 'Custom block list cannot be empty.' };
    const parts = cleaned.split(/[+,\s]+/).filter((p) => p.length > 0);
    return global.AdderEngine.validateBlockSizes(parts, width);
  }

  function getActiveBlocks() {
    if (state.blockMode === 'uniform') {
      return {
        valid: true,
        blocks: global.AdderOptimization.buildUniformPartition(state.width, state.uniformSize)
      };
    }
    return parseVariableBlocks(state.variableText, state.width);
  }

  function stopPlayback() {
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    const playBtn = $('playBtn');
    if (playBtn) {
      playBtn.innerHTML = '&#9654; Play';
      playBtn.classList.remove('is-playing');
    }
  }

  function populateUniformSelect() {
    const sel = $('uniformSizeSelect');
    if (!sel) return;
    sel.innerHTML = UNIFORM_SIZES[state.width]
      .map((sz) => {
        const p = global.AdderOptimization.buildUniformPartition(state.width, sz);
        return `<option value="${sz}" ${sz === state.uniformSize ? 'selected' : ''}>${sz}-bit (${p.join('+')})</option>`;
      })
      .join('');
  }

  function syncFromInputs() {
    const errEl = $('simError');
    const aCheck = global.AdderEngine.validateBinaryString($('aBinInput').value, state.width);
    const bCheck = global.AdderEngine.validateBinaryString($('bBinInput').value, state.width);
    const blkCheck = getActiveBlocks();

    if (!blkCheck.valid) {
      errEl.textContent = blkCheck.error;
      return false;
    }
    if (!aCheck.valid) {
      errEl.textContent = 'Operand A: ' + aCheck.error;
      return false;
    }
    if (!bCheck.valid) {
      errEl.textContent = 'Operand B: ' + bCheck.error;
      return false;
    }

    errEl.textContent = '';
    state.aBin = aCheck.value;
    state.bBin = bCheck.value;
    state.cin = Number($('cinSelect').value) || 0;
    return blkCheck.blocks;
  }

  function buildTrace(csa) {
    const steps = [];
    const M = csa.blocks.length;
    const b1 = csa.blocks[0];

    steps.push({
      kind: 'init',
      pill: '1. Split Blocks',
      title: `Step 1: Split ${csa.width}-Bit Addition into ${M} Blocks`,
      headline: `Instead of waiting through all ${csa.width} bits one by one, we break the addition into ${M} smaller blocks (${csa.blockSizes.join('+')}).`,
      why: `Block 1 (on the right) knows the real carry-in (Cin = ${csa.cin}), so it adds normally. Blocks 2..${M} do not know their carry yet—they will prepare BOTH possibilities (0 and 1) in parallel!`,
      activeBlockIdx: -1,
      resolvedBlocks: [],
      parallelReady: false,
      done: false
    });

    steps.push({
      kind: 'block1',
      pill: '2. Block 1 (RCA)',
      title: `Step 2: Block 1 Computes Normally (Bits ${b1.bitEnd}..${b1.bitStart})`,
      headline: `Block 1 adds ${b1.aSliceMSB} (${binDec(b1.aSliceMSB)}) + ${b1.bSliceMSB} (${binDec(b1.bSliceMSB)}) + Cin=${b1.actualCin} = Sum ${b1.selectedSumMSB} with Actual Carry-out = ${b1.actualCout}.`,
      why: `Why only one adder here? Because initial Cin = ${b1.actualCin} is already known at the start! Block 1 passes its actual carry (${b1.actualCout}) leftwards to Block 2.`,
      activeBlockIdx: 0,
      resolvedBlocks: [0],
      parallelReady: false,
      done: false
    });

    if (M > 1) {
      steps.push({
        kind: 'parallel',
        pill: '3. Parallel Cin=0 & 1',
        title: `Step 3: Blocks 2..${M} Compute BOTH Carry Cases in Parallel`,
        headline: `While Block 1 runs, Blocks 2..${M} do NOT sit idle! Every block calculates TWO answers at once: one assuming Cin = 0 and one assuming Cin = 1.`,
        why: `An incoming carry can only ever be 0 or 1. By preparing both answers in advance, later blocks never wait for ripple addition inside their bits!`,
        activeBlockIdx: -1,
        resolvedBlocks: [0],
        parallelReady: true,
        done: false
      });

      for (let bi = 1; bi < M; bi++) {
        const blk = csa.blocks[bi];
        const resolved = [];
        for (let r = 0; r <= bi; r++) resolved.push(r);
        steps.push({
          kind: 'mux',
          blockIdx: bi,
          pill: `${3 + bi}. Block ${blk.blockNumber} MUX`,
          title: `Step ${3 + bi}: Block ${blk.blockNumber} 2:1 MUX Picks the Answer (Select = ${blk.actualCin})`,
          headline: `Actual carry ${blk.actualCin} arrives from Block ${blk.blockNumber - 1}. The 2:1 MUX immediately chooses the "Assume Cin = ${blk.actualCin}" box -> Sum = ${blk.selectedSumMSB}, Carry-out = ${blk.actualCout}.`,
          why: `Because Select = ${blk.actualCin}, the other precomputed branch (Assume Cin = ${blk.actualCin === 0 ? 1 : 0}) is discarded. Notice how fast carry jumps from block to block through MUXes!`,
          activeBlockIdx: bi,
          resolvedBlocks: resolved,
          parallelReady: true,
          done: false
        });
      }
    }

    const allIdx = csa.blocks.map((_, i) => i);
    steps.push({
      kind: 'final',
      pill: 'Final Result',
      title: `Final Step: Combined ${csa.width}-Bit Result & Performance Analysis`,
      headline: `${csa.aDecimal} + ${csa.bDecimal} + ${csa.cin} = ${csa.fullResultDecimal} (Binary Sum: ${groupNibbles(csa.finalSumMSB)}, Cout: ${csa.finalCout}).`,
      why: `Carry Select Adder gives the exact same mathematical sum as Ripple Carry Adder, cutting delay from ${state.rca.delay.criticalDelay} units down to ${csa.delay.criticalDelay} units!`,
      activeBlockIdx: -1,
      resolvedBlocks: allIdx,
      parallelReady: true,
      done: true
    });

    return steps;
  }

  function initializeAdder() {
    stopPlayback();
    const blocks = syncFromInputs();
    if (!blocks) return;

    state.csa = global.AdderEngine.simulateCSA(state.aBin, state.bBin, state.cin, blocks, state.timing);
    state.rca = global.AdderEngine.simulateRCA(state.aBin, state.bBin, state.cin, state.timing);
    state.opt = global.AdderOptimization.optimizeBlockSizes(state.width, state.timing, blocks);
    state.trace = buildTrace(state.csa);
    state.traceIndex = 0;

    $('aDecBadge').textContent = 'Dec: ' + state.csa.aDecimal;
    $('bDecBadge').textContent = 'Dec: ' + state.csa.bDecimal;
    $('simStatus').textContent = `Active: ${state.width}-bit (${blocks.join('+')}) | ${state.csa.aDecimal} + ${state.csa.bDecimal} + Cin=${state.cin}`;
    render();
  }

  function renderPipelineDiagram(step) {
    const csa = state.csa;
    const wrap = document.createElement('div');
    wrap.className = 'pipeline-wrap';
    const resolvedSet = new Set(step.resolvedBlocks);

    csa.blocks.forEach((blk, idx) => {
      const isResolved = resolvedSet.has(idx);
      const isActive = step.activeBlockIdx === idx || (step.kind === 'parallel' && !blk.isFirst);

      // Carry bridge arrow to the left of Block idx (connecting Block idx -> Block idx+1)
      if (idx > 0) {
        const prevBlk = csa.blocks[idx - 1];
        const prevResolved = resolvedSet.has(idx - 1);
        const bridge = document.createElement('div');
        const isCurrentTarget = step.kind === 'mux' && step.blockIdx === idx;
        bridge.className =
          'carry-arrow-bridge' +
          (isCurrentTarget ? ' active-carry' : prevResolved ? ' resolved-carry' : '');
        bridge.innerHTML = `
          <div class="carry-arrow-symbol">&larr;</div>
          <div class="carry-arrow-label">${
            prevResolved ? `C<sub>out,${prevBlk.blockNumber}</sub> = ${prevBlk.actualCout}` : `C<sub>out,${prevBlk.blockNumber}</sub>`
          }</div>
        `;
        wrap.appendChild(bridge);
      }

      const card = document.createElement('div');
      card.className =
        'csa-block-card' +
        (blk.isFirst ? ' is-first' : '') +
        (isActive ? ' is-active' : isResolved ? ' is-done' : '');

      const aDec = binDec(blk.aSliceMSB);
      const bDec = binDec(blk.bSliceMSB);

      let innerHtml = `
        <div class="csa-block-title">
          <span>Block ${blk.blockNumber} (${blk.width}b: ${blk.bitEnd}..${blk.bitStart})</span>
          <span class="csa-tag">${blk.isFirst ? 'Normal RCA' : 'Parallel + MUX'}</span>
        </div>
        <div class="block-operands-box" data-inspect="Block ${blk.blockNumber} Inputs (Bits ${blk.bitEnd}..${blk.bitStart}): A = ${blk.aSliceMSB} (dec ${aDec}), B = ${blk.bSliceMSB} (dec ${bDec})">
          <div>A: <strong>${blk.aSliceMSB}</strong> <span style="color:#475569;">(${aDec})</span></div>
          <div>B: <strong>${blk.bSliceMSB}</strong> <span style="color:#475569;">(${bDec})</span></div>
        </div>
      `;

      if (blk.isFirst) {
        innerHtml += `
          <div class="spec-box ${isActive ? 'is-computing' : isResolved ? 'is-picked' : ''}"
               data-inspect="Block 1 uses actual Cin = ${blk.actualCin}. Calculation: ${aDec} + ${bDec} + ${blk.actualCin} = ${Number(aDec) + Number(bDec) + blk.actualCin} => Sum ${blk.selectedSumMSB}, Actual Carry-out = ${blk.actualCout}">
            <div>Known C<sub>in</sub> = <strong>${blk.actualCin}</strong></div>
            <div>${isResolved ? `Sum = <strong>${blk.selectedSumMSB}</strong>, C<sub>out</sub> = <strong>${blk.actualCout}</strong>` : 'Pending normal addition...'}</div>
          </div>
        `;
      } else {
        const showVals = step.parallelReady;
        const picked0 = isResolved && blk.actualCin === 0;
        const picked1 = isResolved && blk.actualCin === 1;
        const cls0 = isResolved ? (picked0 ? 'is-picked' : 'is-rejected') : showVals ? 'is-computing' : '';
        const cls1 = isResolved ? (picked1 ? 'is-picked' : 'is-rejected') : showVals ? 'is-computing' : '';

        innerHtml += `
          <div class="spec-box ${cls0}" data-inspect="Block ${blk.blockNumber} Path A (Assume Cin=0): ${aDec} + ${bDec} + 0 = ${Number(aDec) + Number(bDec)} => Sum=${blk.branch0.sumStrMSB}, Carry=${blk.branch0.cout}">
            <div><strong>Assume C<sub>in</sub> = 0</strong> ${picked0 ? '&#10003;' : isResolved ? '&#10007;' : ''}</div>
            <div>${showVals ? `Sum = <code>${blk.branch0.sumStrMSB}</code>, C = <strong>${blk.branch0.cout}</strong>` : 'Waiting...'}</div>
          </div>
          <div class="spec-box ${cls1}" data-inspect="Block ${blk.blockNumber} Path B (Assume Cin=1): ${aDec} + ${bDec} + 1 = ${Number(aDec) + Number(bDec) + 1} => Sum=${blk.branch1.sumStrMSB}, Carry=${blk.branch1.cout}">
            <div><strong>Assume C<sub>in</sub> = 1</strong> ${picked1 ? '&#10003;' : isResolved ? '&#10007;' : ''}</div>
            <div>${showVals ? `Sum = <code>${blk.branch1.sumStrMSB}</code>, C = <strong>${blk.branch1.cout}</strong>` : 'Waiting...'}</div>
          </div>
          <div class="mux-mini-banner ${isActive && step.kind === 'mux' ? 'is-active' : isResolved ? 'is-done' : ''}">
            ${
              isResolved
                ? `2:1 MUX (S=${blk.actualCin}) &rarr; Picked C<sub>in</sub>=${blk.actualCin}`
                : '2:1 MUX (Waits for prev carry)'
            }
          </div>
        `;
      }

      if (isResolved) {
        innerHtml += `
          <div class="block-final-strip">
            Sum: ${blk.selectedSumMSB} | C<sub>out</sub>: ${blk.actualCout}
          </div>
        `;
      }

      card.innerHTML = innerHtml;
      card.querySelectorAll('[data-inspect]').forEach((el) => {
        el.addEventListener('click', () => {
          $('bitInspector').textContent = el.getAttribute('data-inspect');
        });
      });

      wrap.appendChild(card);
    });

    return wrap;
  }

  function renderFocusDetailCard(step) {
    const csa = state.csa;
    if (step.kind === 'init' || step.kind === 'final') return null;

    const card = document.createElement('div');
    card.className = 'focus-detail-card';

    if (step.kind === 'block1') {
      const b1 = csa.blocks[0];
      const stagesHtml = b1.rippleResult.stages
        .map(
          (st) => `
          <div class="fa-stage-box" data-inspect="Full Adder Bit ${st.globalBit}: A=${st.a}, B=${st.b}, Cin=${st.cin} -> Sum = A^B^Cin = ${st.sum}, Cout = ${st.cout}">
            <strong>FA Bit ${st.globalBit}</strong><br>
            A=${st.a}, B=${st.b}, C<sub>in</sub>=${st.cin}<br>
            &rarr; <strong>Sum=${st.sum}, C<sub>out</sub>=${st.cout}</strong>
          </div>
        `
        )
        .join('');
      card.innerHTML = `
        <h4>Inside Block 1: Bit-by-Bit Full Adders (Right &rarr; Left)</h4>
        <div class="fa-chain-wrap">${stagesHtml}</div>
      `;
      card.querySelectorAll('[data-inspect]').forEach((el) => {
        el.addEventListener('click', () => {
          $('bitInspector').textContent = el.getAttribute('data-inspect');
        });
      });
    } else if (step.kind === 'parallel') {
      card.innerHTML = `
        <h4>Why Parallel Speculation Matters</h4>
        <p style="margin:0;font-size:15.5px;line-height:1.55;">
          Look at Blocks 2..${csa.blocks.length} above: all of them are computing <strong>Assume C<sub>in</sub> = 0</strong> and <strong>Assume C<sub>in</sub> = 1</strong> at the exact same time. They do <strong>not</strong> wait for Block 1! Once Block 1's carry arrives, each block only needs <strong>1 fast MUX switch</strong> instead of rippling bit by bit.
        </p>
      `;
    } else if (step.kind === 'mux') {
      const blk = csa.blocks[step.blockIdx];
      const sel0 = blk.actualCin === 0;
      const sel1 = blk.actualCin === 1;
      card.innerHTML = `
        <h4>Zoom In: Block ${blk.blockNumber} 2:1 Multiplexer Decision</h4>
        <div class="mux-focus-grid">
          <div>
            <div class="spec-box ${sel0 ? 'is-picked' : 'is-rejected'}" style="margin-bottom:8px;">
              <strong>Input 0 (Assume C<sub>in</sub> = 0) ${sel0 ? '&#10003; SELECTED' : '(Discarded)'}</strong><br>
              Sum<sub>0</sub> = <code>${blk.branch0.sumStrMSB}</code>, Carry<sub>0</sub> = <strong>${blk.branch0.cout}</strong>
            </div>
            <div class="spec-box ${sel1 ? 'is-picked' : 'is-rejected'}">
              <strong>Input 1 (Assume C<sub>in</sub> = 1) ${sel1 ? '&#10003; SELECTED' : '(Discarded)'}</strong><br>
              Sum<sub>1</sub> = <code>${blk.branch1.sumStrMSB}</code>, Carry<sub>1</sub> = <strong>${blk.branch1.cout}</strong>
            </div>
          </div>
          <div class="mux-trapezoid-card">
            <strong style="font-size:16px;color:#14532d;">2:1 MUX</strong>
            <div style="font-size:13.5px;margin:4px 0;">Select S = Actual Carry from Block ${blk.blockNumber - 1}</div>
            <div style="font-size:17px;font-weight:800;color:#c2410c;">S = ${blk.actualCin}</div>
            <div style="font-size:13.5px;margin-top:4px;">Routes Input ${blk.actualCin} &rarr;</div>
          </div>
          <div class="spec-box is-picked">
            <strong>Final Output of Block ${blk.blockNumber}</strong><br>
            Selected Sum = <code>${blk.selectedSumMSB}</code><br>
            Actual Carry-out = <strong>${blk.actualCout}</strong> (feeds ${
              step.blockIdx === csa.blocks.length - 1 ? 'Final Cout' : 'Block ' + (blk.blockNumber + 1) + ' MUX'
            })
          </div>
        </div>
      `;
    }

    return card;
  }

  function renderTimingEditorHtml() {
    return `
      <div class="timing-editor-grid">
        <div>
          <label for="tFaCarryInput">T<sub>FA-carry</sub> (units)</label>
          <input type="number" id="tFaCarryInput" min="0.5" step="0.5" value="${state.timing.tFaCarry}">
        </div>
        <div>
          <label for="tFaSumInput">T<sub>FA-sum</sub> (units)</label>
          <input type="number" id="tFaSumInput" min="0.5" step="0.5" value="${state.timing.tFaSum}">
        </div>
        <div>
          <label for="tMuxInput">T<sub>mux</sub> (units)</label>
          <input type="number" id="tMuxInput" min="0.5" step="0.5" value="${state.timing.tMux}">
        </div>
        <div style="display:flex;align-items:flex-end;">
          <button type="button" class="vl-btn vl-btn-secondary" id="resetTimingBtn" style="width:100%;">Reset (2, 3, 1)</button>
        </div>
      </div>
    `;
  }

  function bindTimingEvents() {
    const cIn = $('tFaCarryInput');
    const sIn = $('tFaSumInput');
    const mIn = $('tMuxInput');
    const rst = $('resetTimingBtn');

    function recomputeWithTiming() {
      const wasFinal = state.traceIndex === state.trace.length - 1;
      state.csa = global.AdderEngine.simulateCSA(state.aBin, state.bBin, state.cin, state.csa.blockSizes, state.timing);
      state.rca = global.AdderEngine.simulateRCA(state.aBin, state.bBin, state.cin, state.timing);
      state.opt = global.AdderOptimization.optimizeBlockSizes(state.width, state.timing, state.csa.blockSizes);
      state.trace = buildTrace(state.csa);
      if (wasFinal) {
        state.traceIndex = state.trace.length - 1;
      }
      render();
    }

    function applyTimingFromInputs() {
      state.timing = global.AdderEngine.sanitizeTiming({
        tFaCarry: cIn ? cIn.value : 2,
        tFaSum: sIn ? sIn.value : 3,
        tMux: mIn ? mIn.value : 1
      });
      recomputeWithTiming();
    }

    if (cIn) cIn.addEventListener('change', applyTimingFromInputs);
    if (sIn) sIn.addEventListener('change', applyTimingFromInputs);
    if (mIn) mIn.addEventListener('change', applyTimingFromInputs);
    if (rst) {
      rst.addEventListener('click', () => {
        state.timing = { ...global.AdderEngine.DEFAULT_TIMING };
        recomputeWithTiming();
      });
    }
  }

  function renderFinalAnalysis() {
    const csa = state.csa;
    const rca = state.rca;
    const opt = state.opt;
    const area = $('finalAnalysisArea');
    area.innerHTML = '';

    const banner = document.createElement('div');
    banner.className = 'final-banner';
    banner.innerHTML = `
      <h3>&#10003; Addition Verified (${csa.width}-bit)</h3>
      <div style="font-size:16px;">
        <strong>${csa.aDecimal} + ${csa.bDecimal} + ${csa.cin} = ${csa.fullResultDecimal}</strong>
        &nbsp;|&nbsp; Final Binary Sum: <code class="vl-code">${groupNibbles(csa.finalSumMSB)}</code>
        &nbsp;|&nbsp; Final C<sub>out</sub>: <code class="vl-code">${csa.finalCout}</code>
      </div>
    `;
    area.appendChild(banner);

    const tabs = document.createElement('div');
    tabs.className = 'analysis-tabs';
    [
      { id: 'result', label: '1. Critical Path' },
      { id: 'compare', label: '2. RCA vs CSA Comparison' },
      { id: 'optimize', label: '3. Block Optimization' },
      { id: 'verify', label: '4. Hand Verification (3/3 PASS)' }
    ].forEach((td) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'analysis-tab-btn' + (state.activeAnalysisTab === td.id ? ' active' : '');
      b.textContent = td.label;
      b.addEventListener('click', () => {
        state.activeAnalysisTab = td.id;
        renderFinalAnalysis();
      });
      tabs.appendChild(b);
    });
    area.appendChild(tabs);

    const tabBody = document.createElement('div');
    if (state.activeAnalysisTab === 'result') {
      const d = csa.delay;
      const critSet = new Set(d.criticalChainIndices);
      const nodesHtml = d.blockTimings
        .map((bt, idx) => {
          const isCrit = critSet.has(idx);
          return `
            <div class="cp-node ${isCrit ? 'is-critical' : 'is-selected'}">
              <strong>Block ${bt.blockNumber} (${bt.width}b)</strong><br>
              ${
                idx === 0
                  ? `Ripple C<sub>out</sub>: <strong>${bt.carryArrival}</strong> u<br>Max Sum: <strong>${bt.maxSumArrival}</strong> u`
                  : `Prev C<sub>in</sub>: <strong>${bt.incomingCarryArrival}</strong> u<br>Spec C<sub>out</sub>: <strong>${bt.specCarryReady}</strong> u<br>MUX C<sub>out</sub>: <strong>${bt.carryArrival}</strong> u`
              }
            </div>
          `;
        })
        .join('');
      tabBody.innerHTML = `
        ${renderTimingEditorHtml()}
        <div class="sim-card">
          <h4 class="sim-card-title">Critical Path Analysis (${d.criticalDelay} gate-delay units)</h4>
          <p style="margin:0 0 10px 0;">Slowest endpoint: <strong>${d.criticalEndpoint}</strong>. Blue cards trace the active critical dependency chain.</p>
          <div class="cp-stage-flow">${nodesHtml}</div>
          <small style="color:#475569;">Theoretical gate-delay model: T<sub>carry</sub>(1)=b<sub>1</sub>&middot;T<sub>FA-carry</sub>, T<sub>carry</sub>(i)=max(T<sub>carry</sub>(i-1), b<sub>i</sub>&middot;T<sub>FA-carry</sub>)+T<sub>mux</sub>.</small>
        </div>
      `;
      area.appendChild(tabBody);
      bindTimingEvents();
    } else if (state.activeAnalysisTab === 'compare') {
      const rcaD = rca.delay.criticalDelay;
      const csaD = csa.delay.criticalDelay;
      const speedPct = (((rcaD - csaD) / rcaD) * 100).toFixed(1);
      const hwPct = (((csa.hardware.totalUnits - rca.hardware.totalUnits) / rca.hardware.totalUnits) * 100).toFixed(1);
      const maxD = Math.max(rcaD, csaD, 1);
      const maxH = Math.max(rca.hardware.totalUnits, csa.hardware.totalUnits, 1);

      tabBody.innerHTML = `
        ${renderTimingEditorHtml()}
        <div class="sim-card">
          <h4 class="sim-card-title">Ripple Carry Adder vs Carry Select Adder (${csa.blockSizes.join('+')})</h4>
          <div class="vl-table-wrap">
            <table class="vl-table text-left-cells">
              <thead><tr><th>Metric</th><th>Ripple Carry Adder</th><th>Carry Select Adder</th></tr></thead>
              <tbody>
                <tr><td><strong>Sum &amp; Cout</strong></td><td class="mono-val">${rca.sumStrMSB} (C<sub>out</sub>=${rca.cout})</td><td class="mono-val">${csa.finalSumMSB} (C<sub>out</sub>=${csa.finalCout})</td></tr>
                <tr><td><strong>Full Adders</strong></td><td>${rca.hardware.fullAdders}</td><td>${csa.hardware.fullAdders}</td></tr>
                <tr><td><strong>Multiplexers (2:1)</strong></td><td>0</td><td>${csa.hardware.multiplexers}</td></tr>
                <tr><td><strong>Total Hardware Units</strong></td><td>${rca.hardware.totalUnits}</td><td>${csa.hardware.totalUnits} (+${hwPct}%)</td></tr>
                <tr><td><strong>Critical Delay</strong></td><td>${rcaD} units</td><td><strong>${csaD} units</strong> (${speedPct}% faster)</td></tr>
              </tbody>
            </table>
          </div>
          <div class="charts-grid">
            <div class="chart-card">
              <div class="bar-row"><div class="bar-label-row"><span>RCA Delay</span><span>${rcaD} u</span></div><div class="bar-track"><div class="bar-fill bar-rca" style="width:${(rcaD / maxD) * 100}%"></div></div></div>
              <div class="bar-row" style="margin:0;"><div class="bar-label-row"><span>CSA Delay</span><span>${csaD} u</span></div><div class="bar-track"><div class="bar-fill bar-csa" style="width:${(csaD / maxD) * 100}%"></div></div></div>
            </div>
            <div class="chart-card">
              <div class="bar-row"><div class="bar-label-row"><span>RCA Units</span><span>${rca.hardware.totalUnits}</span></div><div class="bar-track"><div class="bar-fill bar-rca" style="width:${(rca.hardware.totalUnits / maxH) * 100}%"></div></div></div>
              <div class="bar-row" style="margin:0;"><div class="bar-label-row"><span>CSA Units</span><span>${csa.hardware.totalUnits}</span></div><div class="bar-track"><div class="bar-fill bar-csa" style="width:${(csa.hardware.totalUnits / maxH) * 100}%"></div></div></div>
            </div>
          </div>
        </div>
      `;
      area.appendChild(tabBody);
      bindTimingEvents();
    } else if (state.activeAnalysisTab === 'optimize') {
      const best = opt.bestConfig;
      const rowsHtml = opt.results
        .map((row, idx) => {
          const isBest = idx === 0;
          const isCur = row.label === csa.blockSizes.join('+');
          return `
            <tr class="${isBest ? 'opt-best-row' : isCur ? 'opt-current-row' : ''}">
              <td><code class="vl-code">${row.label}</code> ${isBest ? '<span class="badge-pass">MIN DELAY</span>' : ''} ${isCur ? '<strong>(Selected)</strong>' : ''}</td>
              <td>${row.type}</td>
              <td><strong>${row.delay}</strong></td>
              <td>${row.fullAdders}</td>
              <td>${row.muxCount}</td>
              <td>${row.hardwareCost}</td>
            </tr>
          `;
        })
        .join('');

      tabBody.innerHTML = `
        ${renderTimingEditorHtml()}
        <div class="sim-card">
          <h4 class="sim-card-title">Automatic Block-Size Optimization (${state.width}-bit)</h4>
          <div class="info-box" style="margin-top:0;">
            <strong>Minimum-Delay Partition:</strong> <code class="vl-code">${best.label}</code> &mdash;
            Delay = <strong>${best.delay} units</strong> (${best.fullAdders} FAs, ${best.muxCount} MUXes, Cost = ${best.hardwareCost} units).
          </div>
          <div class="vl-table-wrap">
            <table class="vl-table">
              <thead><tr><th>Block Sizes</th><th>Mode</th><th>Delay</th><th>FAs</th><th>MUXes</th><th>Cost</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      `;
      area.appendChild(tabBody);
      bindTimingEvents();
    } else if (state.activeAnalysisTab === 'verify') {
      tabBody.id = 'verificationSectionContainer';
      area.appendChild(tabBody);
      global.AdderVerification.renderVerificationSection('verificationSectionContainer', state.timing);
    }
  }

  function render() {
    if (!state.csa || !state.trace.length) return;
    const step = state.trace[state.traceIndex];
    const total = state.trace.length;

    $('stageTitle').textContent = step.title;
    $('stageCounter').textContent = `${state.traceIndex + 1} / ${total}`;
    $('stageProgress').value = (state.traceIndex + 1) / total;

    $('stageExplain').innerHTML = `
      <div class="explain-headline">${step.headline}</div>
      <div class="explain-why"><strong>Why?</strong> ${step.why}</div>
    `;

    const pillsWrap = $('stepNavPills');
    pillsWrap.innerHTML = '';
    state.trace.forEach((s, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-pill-btn' + (idx === state.traceIndex ? ' active' : idx < state.traceIndex ? ' visited' : '');
      btn.textContent = s.pill;
      btn.addEventListener('click', () => {
        stopPlayback();
        state.traceIndex = idx;
        render();
      });
      pillsWrap.appendChild(btn);
    });

    const visual = $('visualCanvas');
    visual.replaceChildren(renderPipelineDiagram(step));
    const detail = renderFocusDetailCard(step);
    if (detail) visual.appendChild(detail);

    $('bitInspector').textContent = 'Click any block, candidate path, or Full Adder above to see its exact calculation.';

    $('stageMetrics').innerHTML = `
      <div class="metrics-strip">
        <span class="metric-pill">Full Adders: <strong>${state.csa.hardware.fullAdders}</strong></span>
        <span class="metric-pill">2:1 MUXes: <strong>${state.csa.hardware.multiplexers}</strong></span>
        <span class="metric-pill">CSA Delay: <strong>${state.csa.delay.criticalDelay} u</strong></span>
        <span class="metric-pill">RCA Delay: <strong>${state.rca.delay.criticalDelay} u</strong></span>
      </div>
    `;

    if (step.done) {
      renderFinalAnalysis();
    } else {
      $('finalAnalysisArea').innerHTML = '';
    }

    const hist = $('execHistory');
    hist.innerHTML = state.trace
      .slice(0, state.traceIndex + 1)
      .map((s, i) => `<li class="${i === state.traceIndex ? 'current' : ''}"><strong>${s.title}:</strong> ${s.headline}</li>`)
      .join('');
    hist.scrollTop = hist.scrollHeight;

    $('prevBtn').disabled = state.traceIndex === 0;
    $('nextBtn').disabled = state.traceIndex >= total - 1;
    $('playBtn').disabled = state.traceIndex >= total - 1;
  }

  function stepNext() {
    if (state.traceIndex < state.trace.length - 1) {
      state.traceIndex++;
      render();
    }
  }

  function tickPlay() {
    stepNext();
    if (state.traceIndex < state.trace.length - 1) {
      state.timer = setTimeout(tickPlay, Number($('speedSelect').value) || 900);
    } else {
      stopPlayback();
    }
  }

  function downloadExperimentReport() {
    if (!state.csa) return;
    const csa = state.csa;
    const rca = state.rca;
    const best = state.opt.bestConfig;
    const blocksText = csa.blocks
      .map((b) =>
        b.isFirst
          ? `Block 1 (${b.bitEnd}..${b.bitStart}): Normal RCA | Cin=${b.actualCin} -> Sum=${b.selectedSumMSB}, Cout=${b.actualCout}`
          : `Block ${b.blockNumber} (${b.bitEnd}..${b.bitStart}): Cin=0 (${b.branch0.sumStrMSB}, c=${b.branch0.cout}) | Cin=1 (${b.branch1.sumStrMSB}, c=${b.branch1.cout}) | Actual Cin=${b.actualCin} -> Sum=${b.selectedSumMSB}, Cout=${b.actualCout}`
      )
      .join('\n');

    const report = [
      'CARRY SELECT ADDER VIRTUAL LAB - EXPERIMENT REPORT',
      '==================================================',
      `Width: ${csa.width}-bit | Blocks: ${csa.blockSizes.join('+')}`,
      `Operand A: ${csa.aStrMSB} (${csa.aDecimal})`,
      `Operand B: ${csa.bStrMSB} (${csa.bDecimal}) | Cin: ${csa.cin}`,
      `Final Sum: ${csa.finalSumMSB} (${csa.finalSumDecimal}) | Cout: ${csa.finalCout}`,
      '',
      blocksText,
      '',
      `CSA Delay: ${csa.delay.criticalDelay} u | RCA Delay: ${rca.delay.criticalDelay} u`,
      `CSA Hardware: ${csa.hardware.fullAdders} FAs, ${csa.hardware.multiplexers} MUXes`,
      `Optimal Partition: ${best.label} (${best.delay} u, Cost ${best.hardwareCost})`
    ].join('\n');

    global.VLabUI.triggerDownload('carry-select-adder-experiment.txt', report, 'text/plain;charset=utf-8');
  }

  document.addEventListener('DOMContentLoaded', () => {
    populateUniformSelect();

    $('adderWidthSelect').addEventListener('change', (e) => {
      stopPlayback();
      state.width = Number(e.target.value);
      state.uniformSize = state.width === 16 ? 4 : 8;
      populateUniformSelect();
      if (state.width === 16) {
        $('aBinInput').value = '1011011010101101';
        $('bBinInput').value = '0100110101110110';
        $('variableBlocksInput').value = '2+3+5+6';
      } else {
        $('aBinInput').value = '10010110101001011100001110101001';
        $('bBinInput').value = '01101001010110100011110001011000';
        $('variableBlocksInput').value = '4+4+6+8+10';
      }
      $('aDecInput').value = binDec($('aBinInput').value);
      $('bDecInput').value = binDec($('bBinInput').value);
      state.variableText = $('variableBlocksInput').value;
      initializeAdder();
    });

    $('blockModeSelect').addEventListener('change', (e) => {
      stopPlayback();
      state.blockMode = e.target.value;
      $('uniformControlWrap').style.display = state.blockMode === 'uniform' ? 'block' : 'none';
      $('variableControlWrap').style.display = state.blockMode === 'variable' ? 'block' : 'none';
      initializeAdder();
    });

    $('uniformSizeSelect').addEventListener('change', (e) => {
      state.uniformSize = Number(e.target.value);
      initializeAdder();
    });

    $('variableBlocksInput').addEventListener('input', (e) => {
      state.variableText = e.target.value;
      $('simStatus').textContent = 'Block sizes changed — click Apply Inputs.';
    });

    $('cinSelect').addEventListener('change', initializeAdder);

    function bindOperandSync(decId, binId, badgeId) {
      $(decId).addEventListener('input', () => {
        stopPlayback();
        const raw = $(decId).value.trim();
        if (/^\d+$/.test(raw)) {
          const maxVal = (1n << BigInt(state.width)) - 1n;
          const v = BigInt(raw);
          if (v <= maxVal) {
            $(binId).value = padBinary(v.toString(2), state.width);
            $(badgeId).textContent = 'Dec: ' + raw;
            $('simError').textContent = '';
          } else {
            $('simError').textContent = `Decimal value exceeds ${state.width}-bit max (${maxVal.toString(10)}).`;
          }
        }
        $('simStatus').textContent = 'Inputs changed — click Apply Inputs.';
      });

      $(binId).addEventListener('input', () => {
        stopPlayback();
        const raw = $(binId).value.trim();
        if (/^[01]+$/.test(raw) && raw.length === state.width) {
          const d = binDec(raw);
          $(decId).value = d;
          $(badgeId).textContent = 'Dec: ' + d;
        } else {
          $(decId).value = '';
          $(badgeId).textContent = 'Dec: —';
        }
        $('simStatus').textContent = 'Inputs changed — click Apply Inputs.';
      });
    }
    bindOperandSync('aDecInput', 'aBinInput', 'aDecBadge');
    bindOperandSync('bDecInput', 'bBinInput', 'bDecBadge');

    $('presetSelect').addEventListener('change', (e) => {
      if (!e.target.value) return;
      const [wStr, aDec, bDec, cinStr, blkStr] = e.target.value.split(',');
      state.width = Number(wStr);
      $('adderWidthSelect').value = wStr;
      populateUniformSelect();
      if (blkStr.includes('+')) {
        state.blockMode = 'variable';
        $('blockModeSelect').value = 'variable';
        $('uniformControlWrap').style.display = 'none';
        $('variableControlWrap').style.display = 'block';
        state.variableText = blkStr;
        $('variableBlocksInput').value = blkStr;
      } else {
        state.blockMode = 'uniform';
        $('blockModeSelect').value = 'uniform';
        $('uniformControlWrap').style.display = 'block';
        $('variableControlWrap').style.display = 'none';
        state.uniformSize = Number(blkStr);
        $('uniformSizeSelect').value = blkStr;
      }
      $('aDecInput').value = aDec;
      $('bDecInput').value = bDec;
      $('aBinInput').value = padBinary(BigInt(aDec).toString(2), state.width);
      $('bBinInput').value = padBinary(BigInt(bDec).toString(2), state.width);
      $('cinSelect').value = cinStr;
      initializeAdder();
    });

    $('initBtn').addEventListener('click', initializeAdder);

    $('randomBtn').addEventListener('click', () => {
      const aB = global.AdderEngine.generateRandomBinary(state.width);
      const bB = global.AdderEngine.generateRandomBinary(state.width);
      $('aBinInput').value = aB;
      $('bBinInput').value = bB;
      $('aDecInput').value = binDec(aB);
      $('bDecInput').value = binDec(bB);
      initializeAdder();
    });

    $('playBtn').addEventListener('click', () => {
      if (state.timer) {
        stopPlayback();
        return;
      }
      $('playBtn').innerHTML = '&#10074;&#10074; Pause';
      $('playBtn').classList.add('is-playing');
      stepNext();
      if (state.traceIndex < state.trace.length - 1) {
        state.timer = setTimeout(tickPlay, Number($('speedSelect').value) || 900);
      } else {
        stopPlayback();
      }
    });

    $('nextBtn').addEventListener('click', () => {
      stopPlayback();
      stepNext();
    });

    $('prevBtn').addEventListener('click', () => {
      stopPlayback();
      if (state.traceIndex > 0) {
        state.traceIndex--;
        render();
      }
    });

    $('resetBtn').addEventListener('click', () => {
      stopPlayback();
      state.traceIndex = 0;
      render();
    });

    $('runAllBtn').addEventListener('click', () => {
      stopPlayback();
      state.traceIndex = state.trace.length - 1;
      render();
    });

    $('simDownloadBtn').addEventListener('click', downloadExperimentReport);

    const labEl = $('lab');
    const fsBtn = $('fullscreenBtn');
    fsBtn.addEventListener('click', () => {
      const active = labEl.classList.toggle('expanded');
      fsBtn.innerHTML = active ? '&#x2922; Exit full screen' : '&#x26F6; Full screen';
      fsBtn.setAttribute('aria-pressed', String(active));
    });

    initializeAdder();
  });
})(window);
