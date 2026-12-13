# Carry Select Adder Virtual Lab

An interactive educational Virtual Lab for **Problem 5: Carry Select Adder**, built with **HTML5, CSS3, and Vanilla JavaScript** following the Dayalbagh Educational Institute (DEI) Virtual Labs design language.

## Live Demo

- **Hosted VLab (Vercel):** [https://aaa-sage-one.vercel.app/](https://aaa-sage-one.vercel.app/)
- **Direct Simulation Link:** [https://aaa-sage-one.vercel.app/simulation.html](https://aaa-sage-one.vercel.app/simulation.html)

## Team & Attribution

- **Subject Matter Expert (Mentor):** Dr. V. Prem Prakash (`vpremprakash@dei.ac.in`), Dayalbagh Educational Institute
- **Developers:**
  - Apar Saran (ID: `2301362`, Serial No. `9`), Dayalbagh Educational Institute
  - Amrit Satsangi (ID: `2301356`, Serial No. `12`), Dayalbagh Educational Institute

## Key Features

1. **Complete 9-Section Virtual Lab Structure:**
   - **Aim**, **Theory** (Sections 4.1–4.10 with Full Adder, RCA, CSA, 2:1 MUX diagrams, truth tables, and worked examples), **Pretest** (5 MCQs), **Procedure** (13 numbered steps), **Simulation**, **Posttest** (5 MCQs), **References**, **Contributors**, and **Feedback**.
2. **Interactive Carry Select Adder Simulator (`simulation.html`):**
   - **16-bit & 32-bit** binary addition with **Cin = 0** or **Cin = 1**.
   - **Uniform** (including non-divisible remainder blocks such as `5+5+5+1`) and **User-Defined Variable** block partitions (e.g., `2+3+5+6`, `4+4+6+8+10`) with live validation.
   - **Step-by-Step Visual Pipeline:** Right-to-left block flow showing Block 1 (normal Ripple Carry Adder with bit-by-bit Full Adders), Blocks `2..M` parallel speculative paths (`Assume Cin = 0` and `Assume Cin = 1`), and 2:1 Multiplexer selection driven by the actual carry-out from the preceding block.
   - **Interactive Controls:** `Play / Pause`, `Previous`, `Next`, `Reset`, `Run all`, `Slow / Normal / Fast` playback speed, click-to-inspect blocks/Full Adders, `Full screen` mode, and `Download Report`.
3. **Performance, Delay & Optimization Engines:**
   - **Critical Path Analysis** with editable gate-delay parameters (`T_FA-carry = 2`, `T_FA-sum = 3`, `T_mux = 1`).
   - **Ripple Carry Adder vs. Carry Select Adder** comparison table and bar charts.
   - **Automatic Block-Size Optimization** using dynamic programming (`findMinHardwareForDelay`) to identify the minimum-delay partition for 16-bit and 32-bit widths.
4. **Independent Hand-Calculated Verification Suite:**
   - Verifies 3 independent test cases (16-bit `Cin=0`, 16-bit `Cin=1`, 32-bit `Cin=0`) against `BigInt` and bit-level execution, with downloadable HTML and CSV reports.

## Project Structure

```text
carry-select-adder/
├── index.html              # Aim page (default entry)
├── aim.html                # Aim mirror page
├── theory.html             # Beginner-friendly theory (4.1 - 4.10)
├── pretest.html            # 5-question Pretest quiz
├── procedure.html          # 13-step lab procedure
├── simulation.html         # Interactive CSA simulator
├── posttest.html           # 5-question Posttest quiz
├── references.html         # Academic textbook references
├── contributors.html       # Mentor & student developers
├── feedback.html           # Feedback form (localStorage)
├── vercel.json             # Static Vercel configuration
├── css/
│   ├── layout.css          # Virtual Labs header, sidebar, footer, typography tokens
│   ├── style.css           # Content, tables, quiz, form, and diagram styles
│   └── simulation.css      # Simulator pipeline, controls, and responsive styles
├── js/
│   ├── main.js             # Header ratings, bug report modal, drawer nav, downloads
│   ├── adder-engine.js     # Full Adder, RCA, CSA, hardware cost & delay engine
│   ├── optimization.js     # Uniform & DP variable block-size optimizer
│   ├── verification.js     # 3-case hand-calculated verification & CSV/HTML export
│   ├── simulation.js       # Step-by-step simulation UI & playback controller
│   └── quiz.js             # Pretest & Posttest MCQ engine
└── assets/
    └── images/
        ├── vlabs-color-small-moe.jpg
        └── vlabs-logo.svg
```

## Run Instructions (Local)

No backend, database, or build step is required.

### Option 1: Using Python (Recommended)
```bash
cd carry-select-adder
python -m http.server 8765
```
Open `http://localhost:8765/index.html` in any modern web browser.

### Option 2: Using Node.js (`serve`)
```bash
cd carry-select-adder
npx serve .
```

### Option 3: VS Code Live Server
Open the project folder in VS Code, right-click `index.html`, and choose **Open with Live Server**.

## License

Aligned with Virtual Labs attribution: **AGPL 3.0 & Creative Commons (CC BY-NC-SA 4.0)**.
