/**
 * Digital Logic & Delay Engine for Carry Select Adder Virtual Lab
 * Pure Vanilla JS using exact bit-level Full Adder & 2:1 MUX simulation.
 */
(function (global) {
  'use strict';

  const DEFAULT_TIMING = {
    tFaCarry: 2,
    tFaSum: 3,
    tMux: 1
  };

  function sanitizeTiming(timing) {
    const t = timing || {};
    const tFaCarry = Math.max(0.5, Number(t.tFaCarry) || DEFAULT_TIMING.tFaCarry);
    const tFaSum = Math.max(0.5, Number(t.tFaSum) || DEFAULT_TIMING.tFaSum);
    const tMux = Math.max(0.5, Number(t.tMux) || DEFAULT_TIMING.tMux);
    return { tFaCarry, tFaSum, tMux };
  }

  function validateBinaryString(str, width) {
    if (typeof str !== 'string') return { valid: false, error: 'Input must be a string.' };
    const trimmed = str.trim();
    if (!trimmed.length) return { valid: false, error: 'Input cannot be empty.' };
    if (!/^[01]+$/.test(trimmed)) return { valid: false, error: 'Only binary digits 0 and 1 are allowed.' };
    if (trimmed.length !== width) {
      return { valid: false, error: `Input must be exactly ${width} bits long (currently ${trimmed.length} bits).` };
    }
    return { valid: true, value: trimmed };
  }

  function validateBlockSizes(blockSizes, width) {
    if (!Array.isArray(blockSizes) || blockSizes.length === 0) {
      return { valid: false, error: 'At least one block is required.' };
    }
    if (blockSizes.length > width) {
      return {
        valid: false,
        error: `Excessive number of blocks (${blockSizes.length}). Cannot exceed adder width of ${width} bits.`
      };
    }
    let sum = 0;
    for (let i = 0; i < blockSizes.length; i++) {
      const raw = blockSizes[i];
      if (raw === '' || raw === null || raw === undefined) {
        return { valid: false, error: `Block ${i + 1} cannot be empty.` };
      }
      const strRaw = String(raw).trim();
      if (!/^-?\d+$/.test(strRaw)) {
        return { valid: false, error: `Block ${i + 1} ("${strRaw}") must be a positive integer.` };
      }
      const b = Number(strRaw);
      if (!Number.isInteger(b) || b <= 0) {
        return { valid: false, error: `Block ${i + 1} must be a positive integer greater than 0.` };
      }
      if (sum + b > width) {
        return { valid: false, error: `Block ${i + 1} (${b} bits) exceeds remaining width (${width - sum} bits).` };
      }
      sum += b;
    }
    if (sum !== width) {
      return { valid: false, error: `Sum of block sizes (${sum}) must equal ${width} bits.` };
    }
    return { valid: true, blocks: blockSizes.map(Number) };
  }

  function msbStringToLsbArray(binStr) {
    const arr = new Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      arr[i] = binStr[binStr.length - 1 - i] === '1' ? 1 : 0;
    }
    return arr;
  }

  function lsbArrayToMsbString(arr) {
    let out = '';
    for (let i = arr.length - 1; i >= 0; i--) {
      out += arr[i] ? '1' : '0';
    }
    return out;
  }

  function binaryToDecimalString(binStr) {
    return BigInt('0b' + binStr).toString(10);
  }

  function fullAdder(a, b, cin) {
    const sum = a ^ b ^ cin;
    const cout = (a & b) | (a & cin) | (b & cin);
    return { sum, cout };
  }

  function runRippleBlock(aBitsLSB, bBitsLSB, cin, globalBitOffset) {
    const width = aBitsLSB.length;
    const stages = [];
    const sumBitsLSB = new Array(width);
    let carry = cin ? 1 : 0;

    for (let j = 0; j < width; j++) {
      const res = fullAdder(aBitsLSB[j], bBitsLSB[j], carry);
      stages.push({
        localBit: j,
        globalBit: globalBitOffset + j,
        a: aBitsLSB[j],
        b: bBitsLSB[j],
        cin: carry,
        sum: res.sum,
        cout: res.cout
      });
      sumBitsLSB[j] = res.sum;
      carry = res.cout;
    }

    return {
      cin: cin ? 1 : 0,
      stages,
      sumBitsLSB,
      sumStrMSB: lsbArrayToMsbString(sumBitsLSB),
      cout: carry
    };
  }

  function computeHardwareCost(width, blockSizes) {
    const b1 = blockSizes[0];
    const numBlocks = blockSizes.length;
    const fullAdders = b1 + 2 * (width - b1);
    const duplicatedFullAdders = 2 * (width - b1);
    const extraFullAddersVsRca = width - b1;
    const sumMuxes = width - b1;
    const carryMuxes = numBlocks - 1;
    const multiplexers = sumMuxes + carryMuxes;
    const totalUnits = fullAdders + multiplexers;
    return {
      width,
      firstBlockSize: b1,
      numBlocks,
      fullAdders,
      duplicatedFullAdders,
      extraFullAddersVsRca,
      sumMuxes,
      carryMuxes,
      multiplexers,
      totalUnits
    };
  }

  function computeDelayMetrics(blockSizes, timing) {
    const t = sanitizeTiming(timing);
    const blockTimings = [];
    let maxOutputArrival = 0;
    let criticalEndpoint = '';
    let criticalBlockIndex = 0;

    for (let i = 0; i < blockSizes.length; i++) {
      const bi = blockSizes[i];
      if (i === 0) {
        const carryArrival = bi * t.tFaCarry;
        const sumArrivals = [];
        for (let j = 0; j < bi; j++) {
          const arr = j * t.tFaCarry + t.tFaSum;
          sumArrivals.push(arr);
          if (arr >= maxOutputArrival) {
            maxOutputArrival = arr;
            criticalEndpoint = `Block 1 Sum S${j}`;
            criticalBlockIndex = 0;
          }
        }
        if (carryArrival > maxOutputArrival) {
          maxOutputArrival = carryArrival;
          criticalEndpoint = `Block 1 Carry-out`;
          criticalBlockIndex = 0;
        }
        blockTimings.push({
          blockIndex: i,
          blockNumber: 1,
          width: bi,
          incomingCarryArrival: 0,
          specCarryReady: carryArrival,
          carryArrival,
          sumArrivals,
          maxSumArrival: Math.max(...sumArrivals),
          carryDrivenBy: 'local-ripple'
        });
      } else {
        const prevCarryArrival = blockTimings[i - 1].carryArrival;
        const specCarryReady = bi * t.tFaCarry;
        const carryArrival = Math.max(prevCarryArrival, specCarryReady) + t.tMux;
        const carryDrivenBy = prevCarryArrival >= specCarryReady ? 'prev-carry' : 'local-speculative';

        const sumArrivals = [];
        for (let j = 0; j < bi; j++) {
          const specSumReady = j * t.tFaCarry + t.tFaSum;
          const arr = Math.max(prevCarryArrival, specSumReady) + t.tMux;
          sumArrivals.push(arr);
          if (arr >= maxOutputArrival) {
            maxOutputArrival = arr;
            const globalBit = blockSizes.slice(0, i).reduce((a, b) => a + b, 0) + j;
            criticalEndpoint = `Block ${i + 1} Sum S${globalBit} (MUX)`;
            criticalBlockIndex = i;
          }
        }
        if (carryArrival >= maxOutputArrival) {
          maxOutputArrival = carryArrival;
          criticalEndpoint = i === blockSizes.length - 1
            ? `Final Carry-out C${blockSizes.reduce((a, b) => a + b, 0)} (Block ${i + 1} MUX)`
            : `Block ${i + 1} Carry-out (MUX)`;
          criticalBlockIndex = i;
        }

        blockTimings.push({
          blockIndex: i,
          blockNumber: i + 1,
          width: bi,
          incomingCarryArrival: prevCarryArrival,
          specCarryReady,
          carryArrival,
          sumArrivals,
          maxSumArrival: Math.max(...sumArrivals),
          carryDrivenBy
        });
      }
    }

    // Backtrack critical chain from criticalBlockIndex back to Block 1
    const criticalChainIndices = new Set();
    let cur = criticalBlockIndex;
    while (cur >= 0) {
      criticalChainIndices.add(cur);
      if (cur === 0) break;
      const bt = blockTimings[cur];
      if (bt.carryDrivenBy === 'local-speculative' && cur === criticalBlockIndex && bt.maxSumArrival <= bt.carryArrival) {
        // Speculative ripple inside this block dominated carry arrival
        break;
      }
      cur = cur - 1;
    }

    return {
      timing: t,
      blockTimings,
      finalCarryArrival: blockTimings[blockTimings.length - 1].carryArrival,
      criticalDelay: maxOutputArrival,
      criticalEndpoint,
      criticalBlockIndex,
      criticalChainIndices: Array.from(criticalChainIndices)
    };
  }

  function simulateRCA(aStrMSB, bStrMSB, cin, timing) {
    const t = sanitizeTiming(timing);
    const width = aStrMSB.length;
    const aLSB = msbStringToLsbArray(aStrMSB);
    const bLSB = msbStringToLsbArray(bStrMSB);
    const res = runRippleBlock(aLSB, bLSB, cin, 0);

    const carryDelay = width * t.tFaCarry;
    const msbSumDelay = (width - 1) * t.tFaCarry + t.tFaSum;
    const criticalDelay = Math.max(carryDelay, msbSumDelay);

    return {
      width,
      aStrMSB,
      bStrMSB,
      cin: cin ? 1 : 0,
      stages: res.stages,
      sumBitsLSB: res.sumBitsLSB,
      sumStrMSB: res.sumStrMSB,
      cout: res.cout,
      hardware: {
        fullAdders: width,
        multiplexers: 0,
        totalUnits: width
      },
      delay: {
        timing: t,
        carryDelay,
        msbSumDelay,
        criticalDelay
      }
    };
  }

  function simulateCSA(aStrMSB, bStrMSB, cin, blockSizes, timing) {
    const width = aStrMSB.length;
    const aCheck = validateBinaryString(aStrMSB, width);
    const bCheck = validateBinaryString(bStrMSB, width);
    const blkCheck = validateBlockSizes(blockSizes, width);
    if (!aCheck.valid) throw new Error('Input A invalid: ' + aCheck.error);
    if (!bCheck.valid) throw new Error('Input B invalid: ' + bCheck.error);
    if (!blkCheck.valid) throw new Error('Blocks invalid: ' + blkCheck.error);

    const aLSB = msbStringToLsbArray(aCheck.value);
    const bLSB = msbStringToLsbArray(bCheck.value);
    const t = sanitizeTiming(timing);

    const blocks = [];
    const finalSumLSB = [];
    let bitOffset = 0;
    let prevCarry = cin ? 1 : 0;

    for (let i = 0; i < blkCheck.blocks.length; i++) {
      const bi = blkCheck.blocks[i];
      const aSlice = aLSB.slice(bitOffset, bitOffset + bi);
      const bSlice = bLSB.slice(bitOffset, bitOffset + bi);
      const aSliceMSB = lsbArrayToMsbString(aSlice);
      const bSliceMSB = lsbArrayToMsbString(bSlice);

      if (i === 0) {
        const res = runRippleBlock(aSlice, bSlice, prevCarry, bitOffset);
        blocks.push({
          blockIndex: i,
          blockNumber: 1,
          width: bi,
          bitStart: bitOffset,
          bitEnd: bitOffset + bi - 1,
          isFirst: true,
          aSliceMSB,
          bSliceMSB,
          actualCin: prevCarry,
          rippleResult: res,
          branch0: null,
          branch1: null,
          selectedBranch: res,
          selectedSumMSB: res.sumStrMSB,
          actualCout: res.cout
        });
        for (let k = 0; k < res.sumBitsLSB.length; k++) {
          finalSumLSB.push(res.sumBitsLSB[k]);
        }
        prevCarry = res.cout;
      } else {
        const branch0 = runRippleBlock(aSlice, bSlice, 0, bitOffset);
        const branch1 = runRippleBlock(aSlice, bSlice, 1, bitOffset);
        const selectedBranch = prevCarry === 0 ? branch0 : branch1;

        blocks.push({
          blockIndex: i,
          blockNumber: i + 1,
          width: bi,
          bitStart: bitOffset,
          bitEnd: bitOffset + bi - 1,
          isFirst: false,
          aSliceMSB,
          bSliceMSB,
          actualCin: prevCarry,
          rippleResult: null,
          branch0,
          branch1,
          selectedBranch,
          selectedSumMSB: selectedBranch.sumStrMSB,
          actualCout: selectedBranch.cout
        });
        for (let k = 0; k < selectedBranch.sumBitsLSB.length; k++) {
          finalSumLSB.push(selectedBranch.sumBitsLSB[k]);
        }
        prevCarry = selectedBranch.cout;
      }

      bitOffset += bi;
    }

    const finalSumMSB = lsbArrayToMsbString(finalSumLSB);
    const finalCout = prevCarry;

    // Independent BigInt arithmetic cross-check
    const bigA = BigInt('0b' + aCheck.value);
    const bigB = BigInt('0b' + bCheck.value);
    const bigCin = BigInt(cin ? 1 : 0);
    const expectedTotal = bigA + bigB + bigCin;
    const actualTotal = BigInt('0b' + String(finalCout) + finalSumMSB);
    const arithmeticVerified = expectedTotal === actualTotal;

    const hardware = computeHardwareCost(width, blkCheck.blocks);
    const delay = computeDelayMetrics(blkCheck.blocks, t);

    return {
      width,
      aStrMSB: aCheck.value,
      bStrMSB: bCheck.value,
      aDecimal: bigA.toString(10),
      bDecimal: bigB.toString(10),
      cin: cin ? 1 : 0,
      blockSizes: blkCheck.blocks,
      blocks,
      finalSumMSB,
      finalCout,
      finalSumDecimal: BigInt('0b' + finalSumMSB).toString(10),
      fullResultDecimal: actualTotal.toString(10),
      arithmeticVerified,
      hardware,
      delay
    };
  }

  function generateRandomBinary(width) {
    let s = '';
    for (let i = 0; i < width; i++) {
      s += Math.random() < 0.5 ? '0' : '1';
    }
    return s;
  }

  /**
   * Approximate textbook 4-bit-group Carry Look-Ahead (CLA) delay estimate
   * on the same gate-delay basis (1-level PG/GG lookahead per 4-bit group)
   * for optional reference comparison alongside RCA and CSA.
   */
  function estimateCLADelay(width, timing) {
    const t = sanitizeTiming(timing);
    // Educational 2-level CLA estimate: PG gen + CLA carry tree + sum XOR
    const levels = width <= 16 ? 2 : 3;
    const claDelay = t.tFaSum + levels * Math.max(1, t.tFaCarry);
    return claDelay;
  }

  global.AdderEngine = {
    DEFAULT_TIMING,
    sanitizeTiming,
    validateBinaryString,
    validateBlockSizes,
    binaryToDecimalString,
    fullAdder,
    runRippleBlock,
    computeHardwareCost,
    computeDelayMetrics,
    simulateRCA,
    simulateCSA,
    generateRandomBinary,
    estimateCLADelay
  };
})(window);
