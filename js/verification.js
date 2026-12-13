/**
 * Independent Hand-Calculated Verification Engine & Report Generator
 * Verifies the Carry Select Adder engine against 3 independently worked-out
 * binary addition cases (16-bit Cin=0, 16-bit Cin=1, 32-bit Cin=0) and
 * exports downloadable HTML and CSV verification reports.
 */
(function (global) {
  'use strict';

  const HAND_TEST_CASES = [
    {
      id: 'TC1',
      title: 'Test Case 1: 16-bit Addition (Cin = 0, Uniform 4+4+4+4)',
      width: 16,
      inputA: '1011011010101101',
      inputB: '0100110101110110',
      cin: 0,
      blockSizes: [4, 4, 4, 4],
      handSum: '0000010000100011',
      handCout: 1,
      handSteps: [
        'Decimal check: A = 46765 (0xB6AD), B = 19830 (0x4D76), Cin = 0 -> Total = 66595 = 65536 (Cout=1) + 1059 (0x0423).',
        'Block 1 (bits 3..0, width 4): 1101 (13) + 0110 (6) + Cin=0 = 19 -> Sum = 0011, actual Cout = 1.',
        'Block 2 (bits 7..4, width 4): 1010 (10) + 0111 (7) -> (Cin=0 -> 0001, c=1), (Cin=1 -> 0010, c=1). Select Cin=1 -> Sum = 0010, Cout = 1.',
        'Block 3 (bits 11..8, width 4): 0110 (6) + 1101 (13) -> (Cin=0 -> 0011, c=1), (Cin=1 -> 0100, c=1). Select Cin=1 -> Sum = 0100, Cout = 1.',
        'Block 4 (bits 15..12, width 4): 1011 (11) + 0100 (4) -> (Cin=0 -> 1111, c=0), (Cin=1 -> 0000, c=1). Select Cin=1 -> Sum = 0000, Cout = 1.'
      ]
    },
    {
      id: 'TC2',
      title: 'Test Case 2: 16-bit Addition (Cin = 1, Variable 2+3+5+6)',
      width: 16,
      inputA: '0101110010101011',
      inputB: '0011011001011100',
      cin: 1,
      blockSizes: [2, 3, 5, 6],
      handSum: '1001001100001000',
      handCout: 0,
      handSteps: [
        'Decimal check: A = 23723 (0x5CAB), B = 13916 (0x365C), Cin = 1 -> Total = 37640 (0x9308), Cout = 0.',
        'Block 1 (bits 1..0, width 2): 11 (3) + 00 (0) + Cin=1 = 4 -> Sum = 00, actual Cout = 1.',
        'Block 2 (bits 4..2, width 3): 010 (2) + 111 (7) -> (Cin=0 -> 001, c=1), (Cin=1 -> 010, c=1). Select Cin=1 -> Sum = 010, Cout = 1.',
        'Block 3 (bits 9..5, width 5): 00101 (5) + 10010 (18) -> (Cin=0 -> 10111, c=0), (Cin=1 -> 11000, c=0). Select Cin=1 -> Sum = 11000, Cout = 0.',
        'Block 4 (bits 15..10, width 6): 010111 (23) + 001101 (13) -> (Cin=0 -> 100100, c=0), (Cin=1 -> 100101, c=0). Select Cin=0 -> Sum = 100100, Cout = 0.'
      ]
    },
    {
      id: 'TC3',
      title: 'Test Case 3: 32-bit Addition (Cin = 0, Variable 4+4+6+8+10)',
      width: 32,
      inputA: '10010110101001011100001110101001',
      inputB: '01101001010110100011110001011000',
      cin: 0,
      blockSizes: [4, 4, 6, 8, 10],
      handSum: '00000000000000000000000000000001',
      handCout: 1,
      handSteps: [
        'Decimal check: A = 2527445929 (0x96A5C3A9), B = 1767521368 (0x695A3C58), Cin = 0 -> Total = 4294967297 = 2^32 (Cout=1) + 1.',
        'Block 1 (bits 3..0, width 4): 1001 (9) + 1000 (8) + Cin=0 = 17 -> Sum = 0001, actual Cout = 1.',
        'Block 2 (bits 7..4, width 4): 1010 (10) + 0101 (5) -> (Cin=0 -> 1111, c=0), (Cin=1 -> 0000, c=1). Select Cin=1 -> Sum = 0000, Cout = 1.',
        'Block 3 (bits 13..8, width 6): 000011 (3) + 111100 (60) -> (Cin=0 -> 111111, c=0), (Cin=1 -> 000000, c=1). Select Cin=1 -> Sum = 000000, Cout = 1.',
        'Block 4 (bits 21..14, width 8): 10010111 (151) + 01101000 (104) -> (Cin=0 -> 11111111, c=0), (Cin=1 -> 00000000, c=1). Select Cin=1 -> Sum = 00000000, Cout = 1.',
        'Block 5 (bits 31..22, width 10): 1001011010 (602) + 0110100101 (421) -> (Cin=0 -> 1111111111, c=0), (Cin=1 -> 0000000000, c=1). Select Cin=1 -> Sum = 0000000000, Cout = 1.'
      ]
    }
  ];

  function groupNibbles(binStr) {
    return String(binStr).replace(/(.{4})(?=.)/g, '$1 ');
  }

  function runVerificationSuite(timing) {
    const results = HAND_TEST_CASES.map((tc) => {
      const sim = global.AdderEngine.simulateCSA(tc.inputA, tc.inputB, tc.cin, tc.blockSizes, timing);
      const rca = global.AdderEngine.simulateRCA(tc.inputA, tc.inputB, tc.cin, timing);
      const passed =
        sim.finalSumMSB === tc.handSum &&
        sim.finalCout === tc.handCout &&
        rca.sumStrMSB === tc.handSum &&
        rca.cout === tc.handCout &&
        sim.arithmeticVerified;
      return {
        ...tc,
        blockConfigStr: tc.blockSizes.join('+'),
        simSum: sim.finalSumMSB,
        simCout: sim.finalCout,
        rcaSum: rca.sumStrMSB,
        rcaCout: rca.cout,
        csaDelay: sim.delay.criticalDelay,
        rcaDelay: rca.delay.criticalDelay,
        fullAdders: sim.hardware.fullAdders,
        multiplexers: sim.hardware.multiplexers,
        passed
      };
    });

    const allPassed = results.every((r) => r.passed);
    return { allPassed, results };
  }

  function generateVerificationCSV(suite) {
    const headers = [
      'Test Case',
      'Width',
      'Input A',
      'Input B',
      'Cin',
      'Block Configuration',
      'Hand-Calculated Sum',
      'Hand-Calculated Cout',
      'Simulator Sum',
      'Simulator Cout',
      'RCA Delay (units)',
      'CSA Delay (units)',
      'Full Adders',
      'Multiplexers',
      'Verification Status'
    ];
    const rows = suite.results.map((r) => [
      `"${r.title}"`,
      r.width,
      `="${r.inputA}"`,
      `="${r.inputB}"`,
      r.cin,
      `"${r.blockConfigStr}"`,
      `="${r.handSum}"`,
      r.handCout,
      `="${r.simSum}"`,
      r.simCout,
      r.rcaDelay,
      r.csaDelay,
      r.fullAdders,
      r.multiplexers,
      r.passed ? 'PASS' : 'FAIL'
    ]);
    return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
  }

  function generateVerificationHTML(suite) {
    const rowsHtml = suite.results
      .map(
        (r) => `
      <tr>
        <td><strong>${r.title}</strong></td>
        <td><code>${r.inputA}</code></td>
        <td><code>${r.inputB}</code></td>
        <td>${r.cin}</td>
        <td>${r.blockConfigStr}</td>
        <td><code>${r.handSum}</code> (Cout=${r.handCout})</td>
        <td><code>${r.simSum}</code> (Cout=${r.simCout})</td>
        <td>${r.fullAdders} FAs, ${r.multiplexers} MUXes<br>CSA: ${r.csaDelay} vs RCA: ${r.rcaDelay}</td>
        <td style="color:${r.passed ? '#155724' : '#721c24'};font-weight:bold;">${r.passed ? 'PASS' : 'FAIL'}</td>
      </tr>
      <tr>
        <td colspan="9" style="text-align:left;background:#fafcfe;font-size:0.9em;">
          <strong>Intermediate Hand Calculation:</strong>
          <ul style="margin:4px 0 4px 18px;">
            ${r.handSteps.map((s) => `<li>${s}</li>`).join('')}
          </ul>
        </td>
      </tr>
    `
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Carry Select Adder - Verification Report</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; margin: 28px; color: #222; }
  h1 { color: #438DBD; border-bottom: 3px solid #F47721; padding-bottom: 8px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px; }
  th, td { border: 1px solid #ccc; padding: 8px; text-align: center; }
  th { background: #f1f6fa; }
  code { font-family: Consolas, monospace; font-size: 13px; }
  .summary { padding: 10px 14px; background: #ebf7ed; border-left: 4px solid #28a745; margin: 12px 0; font-weight: bold; }
</style>
</head>
<body>
  <h1>Carry Select Adder Virtual Lab — Hand-Calculated Verification Report</h1>
  <p>Generated on: ${new Date().toLocaleString()} | Institute: Dayalbagh Educational Institute (Student Serial Numbers: 9 &amp; 12)</p>
  <div class="summary">Overall Verification Status: ${suite.allPassed ? 'ALL 3 TEST CASES PASSED' : 'VERIFICATION FAILED'}</div>
  <table>
    <thead>
      <tr>
        <th>Test Case</th>
        <th>Input A</th>
        <th>Input B</th>
        <th>Cin</th>
        <th>Block Config</th>
        <th>Hand-Calculated</th>
        <th>Simulator Output</th>
        <th>Hardware &amp; Delay</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;
  }

  function renderVerificationSection(containerId, timing) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const suite = runVerificationSuite(timing);

    let html = `
      <div class="sim-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;">
          <div>
            <h4 class="sim-card-title" style="margin:0 0 6px 0;">Hand-Calculated Verification Suite (3 Independent Test Cases)</h4>
            <div style="font-size:15px;color:#334155;">
              Overall Status: ${
                suite.allPassed
                  ? '<span class="badge-pass">ALL 3 TEST CASES VERIFIED (PASS)</span>'
                  : '<span class="badge-fail">VERIFICATION FAILED</span>'
              }
            </div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="vl-btn vl-btn-primary" id="dlVerifyHtmlBtn">Download Verification Report (HTML)</button>
            <button type="button" class="vl-btn vl-btn-outline" id="dlVerifyCsvBtn">Download Verification Report (CSV)</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:14px;">
    `;

    suite.results.forEach((r) => {
      html += `
        <div style="border:1px solid #d5dfe8;border-radius:8px;padding:14px 16px;background:#ffffff;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #eef2f6;">
            <strong style="font-size:16.5px;color:#1d3557;">${r.title}</strong>
            <span>${r.passed ? '<span class="badge-pass">PASS</span>' : '<span class="badge-fail">FAIL</span>'}</span>
          </div>

          <div class="result-summary-grid" style="margin-bottom:10px;">
            <div class="result-metric-box" style="background:#f8fafc;">
              <div class="result-metric-label">Configuration</div>
              <div style="font-size:15.5px;font-weight:600;color:#1e293b;">${r.width}-bit &bull; C<sub>in</sub> = ${r.cin} &bull; Blocks: <code class="vl-code">${r.blockConfigStr}</code></div>
            </div>
            <div class="result-metric-box" style="background:#f8fafc;">
              <div class="result-metric-label">Inputs (A &amp; B)</div>
              <div style="font-family:var(--font-family-mono);font-size:14.5px;line-height:1.6;color:#1e293b;">
                A: ${groupNibbles(r.inputA)}<br>
                B: ${groupNibbles(r.inputB)}
              </div>
            </div>
            <div class="result-metric-box" style="background:#f8fafc;">
              <div class="result-metric-label">Hand-Calculated Result</div>
              <div style="font-family:var(--font-family-mono);font-size:14.5px;line-height:1.6;color:#1e293b;">
                Sum: ${groupNibbles(r.handSum)}<br>
                C<sub>out</sub>: <strong>${r.handCout}</strong>
              </div>
            </div>
            <div class="result-metric-box" style="background:#edf9f0;border-color:#9bd3a4;">
              <div class="result-metric-label">Simulator Result</div>
              <div style="font-family:var(--font-family-mono);font-size:14.5px;line-height:1.6;color:#155724;">
                Sum: ${groupNibbles(r.simSum)}<br>
                C<sub>out</sub>: <strong>${r.simCout}</strong>
              </div>
            </div>
          </div>

          <details style="background:#f8fbfd;border:1px solid #dbe7f3;border-radius:6px;padding:8px 12px;">
            <summary style="cursor:pointer;font-weight:600;font-size:15px;color:#1c4d6e;">
              View Intermediate Hand-Calculation Steps
            </summary>
            <ul style="margin:8px 0 4px 20px;padding:0;font-size:15px;line-height:1.6;color:#222222;">
              ${r.handSteps.map((st) => `<li style="margin-bottom:4px;">${st}</li>`).join('')}
            </ul>
          </details>
        </div>
      `;
    });

    html += '</div></div>';
    container.innerHTML = html;

    document.getElementById('dlVerifyHtmlBtn').addEventListener('click', () => {
      global.VLabUI.triggerDownload(
        'carry-select-adder-verification-report.html',
        generateVerificationHTML(suite),
        'text/html;charset=utf-8'
      );
    });
    document.getElementById('dlVerifyCsvBtn').addEventListener('click', () => {
      global.VLabUI.triggerDownload(
        'carry-select-adder-verification-report.csv',
        generateVerificationCSV(suite),
        'text/csv;charset=utf-8'
      );
    });
  }

  global.AdderVerification = {
    HAND_TEST_CASES,
    runVerificationSuite,
    generateVerificationCSV,
    generateVerificationHTML,
    renderVerificationSection
  };
})(window);
