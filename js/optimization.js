/**
 * Automatic Block-Size Optimization Engine for Carry Select Adder
 * Evaluates uniform partitions and uses exact Dynamic Programming for variable partitions
 * so both 16-bit and 32-bit widths execute instantaneously.
 */
(function (global) {
  'use strict';

  function buildUniformPartition(width, blockSize) {
    const blocks = [];
    let rem = width;
    while (rem > 0) {
      const sz = Math.min(blockSize, rem);
      blocks.push(sz);
      rem -= sz;
    }
    return blocks;
  }

  function getUniformPartitions(width) {
    const partitions = [];
    const sizes = width === 16 ? [2, 3, 4, 5, 6, 8] : [2, 3, 4, 5, 6, 8, 12, 16];
    for (let i = 0; i < sizes.length; i++) {
      partitions.push(buildUniformPartition(width, sizes[i]));
    }
    return partitions;
  }

  /**
   * Exact DP solver: For a given target max delay D, finds the partition of `width` bits
   * that achieves criticalDelay <= D while minimizing total hardware units (FAs + MUXes).
   * Complexity: O(width^2 * D), < 2 ms for 32-bit!
   */
  function findMinHardwareForDelay(width, targetDelay, timing) {
    const t = global.AdderEngine.sanitizeTiming(timing);
    // dp[bits] maps carryArrivalTime -> { units, blocks, firstBlock }
    const dp = new Array(width + 1);
    for (let i = 0; i <= width; i++) dp[i] = new Map();

    // Initialize with Block 1 of size b1 (1 <= b1 <= width)
    for (let b1 = 1; b1 <= width; b1++) {
      const carryArr = b1 * t.tFaCarry;
      const maxSumArr = (b1 - 1) * t.tFaCarry + t.tFaSum;
      if (Math.max(carryArr, maxSumArr) > targetDelay) continue;
      // First block hardware cost: b1 FAs, 0 MUXes
      const units = b1;
      const existing = dp[b1].get(carryArr);
      if (!existing || units < existing.units) {
        dp[b1].set(carryArr, { units, blocks: [b1] });
      }
    }

    // Transition: add block i >= 2 of size bi
    for (let used = 1; used < width; used++) {
      const states = dp[used];
      if (states.size === 0) continue;

      for (const [prevCarry, state] of states.entries()) {
        const remaining = width - used;
        for (let bi = 1; bi <= remaining; bi++) {
          const specCarry = bi * t.tFaCarry;
          const specMaxSum = (bi - 1) * t.tFaCarry + t.tFaSum;
          const nextCarry = Math.max(prevCarry, specCarry) + t.tMux;
          const nextMaxSum = Math.max(prevCarry, specMaxSum) + t.tMux;
          if (Math.max(nextCarry, nextMaxSum) > targetDelay) continue;

          // Subsequent block hardware cost: 2*bi FAs + (bi + 1) MUXes = 3*bi + 1
          const nextUnits = state.units + 2 * bi + (bi + 1);
          const nextUsed = used + bi;
          const existing = dp[nextUsed].get(nextCarry);
          if (
            !existing ||
            nextUnits < existing.units ||
            (nextUnits === existing.units && state.blocks.length + 1 < existing.blocks.length)
          ) {
            dp[nextUsed].set(nextCarry, {
              units: nextUnits,
              blocks: state.blocks.concat([bi])
            });
          }
        }
      }
    }

    let best = null;
    for (const [, candidate] of dp[width].entries()) {
      if (
        !best ||
        candidate.units < best.units ||
        (candidate.units === best.units && candidate.blocks.length < best.blocks.length)
      ) {
        best = candidate;
      }
    }
    return best;
  }

  function evaluatePartition(width, blocks, typeLabel, timing) {
    const delayInfo = global.AdderEngine.computeDelayMetrics(blocks, timing);
    const hwInfo = global.AdderEngine.computeHardwareCost(width, blocks);
    return {
      label: blocks.join('+'),
      blocks: blocks.slice(),
      type: typeLabel,
      delay: delayInfo.criticalDelay,
      fullAdders: hwInfo.fullAdders,
      muxCount: hwInfo.multiplexers,
      hardwareCost: hwInfo.totalUnits,
      criticalEndpoint: delayInfo.criticalEndpoint
    };
  }

  function buildSquareRootPartition(width) {
    // Classic textbook growing block pattern (e.g., 2+2+3+4+5 for 16-bit, 2+3+4+5+6+6+6 or 4+4+6+8+10)
    if (width === 16) return [2, 2, 3, 4, 5];
    if (width === 32) return [2, 3, 4, 5, 6, 6, 6];
    return [width];
  }

  function optimizeBlockSizes(width, timing, currentBlocks) {
    const t = global.AdderEngine.sanitizeTiming(timing);
    const seen = new Set();
    const results = [];

    function addCandidate(blocks, typeLabel) {
      const key = blocks.join('+');
      if (seen.has(key)) return;
      seen.add(key);
      results.push(evaluatePartition(width, blocks, typeLabel, t));
    }

    // 1. Uniform partitions
    const uniforms = getUniformPartitions(width);
    for (let i = 0; i < uniforms.length; i++) {
      addCandidate(uniforms[i], 'Uniform');
    }

    // 2. Classic textbook variable partitions
    if (width === 16) {
      addCandidate([2, 3, 5, 6], 'Variable (Example)');
      addCandidate(buildSquareRootPartition(16), 'Variable (Square-Root)');
      addCandidate([3, 3, 3, 3, 4], 'Variable (Balanced)');
    } else if (width === 32) {
      addCandidate([4, 4, 6, 8, 10], 'Variable (Example)');
      addCandidate(buildSquareRootPartition(32), 'Variable (Square-Root)');
      addCandidate([2, 4, 6, 8, 12], 'Variable (Growing)');
    }

    // 3. Exact DP Pareto search across achievable delays
    const rcaWorst = (width - 1) * t.tFaCarry + t.tFaSum;
    const maxSearchDelay = Math.max(rcaWorst, width * t.tFaCarry);
    let minDelayFound = null;

    for (let d = Math.ceil(t.tFaSum); d <= maxSearchDelay; d += 0.5) {
      const sol = findMinHardwareForDelay(width, d, t);
      if (sol) {
        if (minDelayFound === null) minDelayFound = d;
        const isUniform = sol.blocks.every((b) => b === sol.blocks[0]);
        addCandidate(sol.blocks, isUniform ? 'Uniform (Optimal)' : 'Variable (DP Optimal)');
        // Keep a few Pareto steps near the minimum delay
        if (d > minDelayFound + 4) break;
      }
    }

    // 4. Always include user's currently selected block configuration if valid
    if (Array.isArray(currentBlocks) && currentBlocks.reduce((a, b) => a + b, 0) === width) {
      const isUniform = currentBlocks.every((b) => b === currentBlocks[0]);
      addCandidate(currentBlocks, isUniform ? 'Uniform (Current)' : 'Variable (Current)');
    }

    // Sort by Delay ASC, then Hardware Cost ASC, then Block Count ASC
    results.sort((a, b) => {
      if (a.delay !== b.delay) return a.delay - b.delay;
      if (a.hardwareCost !== b.hardwareCost) return a.hardwareCost - b.hardwareCost;
      return a.blocks.length - b.blocks.length;
    });

    const bestConfig = results[0];
    const rcaDelay = Math.max(width * t.tFaCarry, (width - 1) * t.tFaCarry + t.tFaSum);

    return {
      width,
      timing: t,
      rcaDelay,
      bestConfig,
      results
    };
  }

  global.AdderOptimization = {
    buildUniformPartition,
    getUniformPartitions,
    findMinHardwareForDelay,
    optimizeBlockSizes
  };
})(window);
