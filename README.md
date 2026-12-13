# Carry Select Adder Virtual Lab

An interactive educational Virtual Lab for **Problem 5: Carry Select Adder** following the DEI Virtual Labs design language (`HTML5`, `CSS3`, `Vanilla JavaScript`).

## Features

- **Virtual Labs Navigation & Structure:** Consistent header, breadcrumbs (`Computer Science and Engineering > Computer Architecture Virtual Laboratory > Experiments`), left vertical sidebar, and footer across all 9 sections (`Aim`, `Theory`, `Pretest`, `Procedure`, `Simulation`, `Posttest`, `References`, `Contributors`, `Feedback`).
- **Interactive Carry Select Adder Simulator:**
  - Supports **16-bit** and **32-bit** addition with `Cin = 0` or `Cin = 1`.
  - Supports **Uniform** (including non-divisible remainder blocks) and **User-Defined Variable** block partitions with strict validation.
  - Right-to-Left visual hardware pipeline showing Block 1 (normal Ripple Carry Adder), Blocks `2..M` parallel speculative paths (`Assume Cin = 0` and `Assume Cin = 1`), and 2:1 Multiplexer selection driven by the actual previous carry.
  - Step-by-step playback controls (`Play / Pause`, `Previous`, `Next`, `Reset`, `Run all`, `Slow / Normal / Fast` speed, and `Full screen` mode).
  - **Critical Path Analysis** with configurable gate-delay parameters (`T_FA-carry = 2`, `T_FA-sum = 3`, `T_mux = 1`).
  - **Ripple Carry Adder vs. Carry Select Adder** comparison table and charts.
  - **Automatic Block-Size Optimization** using dynamic programming for 16-bit and 32-bit widths.
  - **3-Case Hand-Calculated Verification Suite** with downloadable HTML and CSV reports.
- **Assessments:** 5-question Pretest and 5-question Posttest with instant grading, per-question explanations, and retry support.

## Contributors

- **Subject Matter Expert:** Dr. V. Prem Prakash (`vpremprakash@dei.ac.in`), Dayalbagh Educational Institute
- **Developers:** Apar Saran (`2301362`), Amrit Satsangi (`2301356`), Dayalbagh Educational Institute

## Running Locally

Open `index.html` directly or serve the folder over HTTP:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765/index.html` in your browser.
