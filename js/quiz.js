/**
 * Interactive Pretest & Posttest Engine (5 MCQs each)
 * Ensures answers are hidden until Submit Quiz is clicked, validates all answers,
 * displays per-question feedback + explanation, score out of 5, and Retake option.
 */
(function (global) {
  'use strict';

  const QUIZZES = {
    pretest: {
      storageKey: 'csa_vlabs_pretest_score',
      questions: [
        {
          id: 'pre_q1',
          question: '1. In single-bit binary addition, what is the result of adding 1 + 1?',
          options: [
            'Sum = 0, Carry = 1 (because 1 + 1 = 2 = 10 in binary)',
            'Sum = 1, Carry = 1',
            'Sum = 1, Carry = 0',
            'Sum = 0, Carry = 0'
          ],
          correctIndex: 0,
          explanation:
            'In base-2 arithmetic, 1 + 1 equals 2, which is written as 10 in binary: the Sum bit for that column is 0 and a Carry of 1 passes to the next column on the left.'
        },
        {
          id: 'pre_q2',
          question: '2. Why does a Ripple Carry Adder become slower as the number of bits (N) increases?',
          options: [
            'Because multiplexers consume extra clock cycles',
            'Because each full adder must wait for the carry-out from the previous less-significant stage',
            'Because the most significant bit is computed first',
            'Because full adders cannot add binary numbers larger than 4 bits'
          ],
          correctIndex: 1,
          explanation:
            'In a Ripple Carry Adder, full adders are connected in series so the carry ripples sequentially from bit 0 to bit N-1, making the worst-case propagation delay grow linearly with N.'
        },
        {
          id: 'pre_q3',
          question: '3. What are the three inputs and two outputs of a standard 1-bit Full Adder?',
          options: [
            'Inputs: A, B, Cin; Outputs: Sum, Cout',
            'Inputs: A, B; Outputs: Sum, Borrow',
            'Inputs: A, B, Select; Outputs: Sum, Difference',
            'Inputs: A, Cin; Outputs: A XOR B, Cout'
          ],
          correctIndex: 0,
          explanation:
            'A 1-bit Full Adder takes two operand bits (A and B) plus an incoming carry bit (Cin), and produces a Sum bit (A XOR B XOR Cin) and an outgoing carry bit (Cout = AB + ACin + BCin).'
        },
        {
          id: 'pre_q4',
          question: '4. What is the role of a 2:1 multiplexer in a Carry Select Adder?',
          options: [
            'To invert the binary inputs A and B before addition',
            'To generate the carry-in for the very first block',
            'To select either the Cin = 0 result or the Cin = 1 result using the actual carry from the previous block',
            'To convert binary sum bits into decimal digits'
          ],
          correctIndex: 2,
          explanation:
            'Once the actual carry-out arrives from the preceding block, it drives the select line of the 2:1 multiplexers to pass through the matching precomputed sum bits and block carry-out.'
        },
        {
          id: 'pre_q5',
          question: '5. What is the fundamental idea behind a Carry Select Adder?',
          options: [
            'Subsequent blocks compute two candidate results in parallel (for Cin = 0 and Cin = 1) before the actual carry arrives',
            'It uses fewer full adders than a Ripple Carry Adder',
            'It skips adding any block whose inputs are non-zero',
            'It avoids computing carry-out bits completely'
          ],
          correctIndex: 0,
          explanation:
            'Because an incoming carry can only be 0 or 1, subsequent blocks compute both possibilities in parallel so the correct result can be chosen immediately via multiplexers.'
        }
      ]
    },
    posttest: {
      storageKey: 'csa_vlabs_posttest_score',
      questions: [
        {
          id: 'post_q1',
          question: '1. Why is the first block (LSB block) of a Carry Select Adder NOT duplicated like subsequent blocks?',
          options: [
            'Because the first block does not produce a carry-out',
            'Because its actual input carry (Cin) is already known at the start of the addition',
            'Because multiplexers cannot operate on the least significant bits',
            'Because the first block always assumes Cin = 1'
          ],
          correctIndex: 1,
          explanation:
            'The initial carry-in (Cin) to the adder is immediately available at t = 0, so the first block computes the exact result directly using a single ripple adder chain with no speculative duplication.'
        },
        {
          id: 'post_q2',
          question: '2. Why do subsequent blocks compute two possible results before the previous block finishes?',
          options: [
            'To verify whether A is greater than B',
            'Because there are only two possible values for the incoming carry bit (0 or 1), allowing both candidates to finish in parallel',
            'To double the binary sum value',
            'Because each block receives two separate input carries at the same time'
          ],
          correctIndex: 1,
          explanation:
            'An incoming carry bit can only be 0 or 1. Computing both possibilities concurrently ensures the candidate sums and carries are ready by the time (or before) the actual carry arrives.'
        },
        {
          id: 'post_q3',
          question: '3. How does a 2:1 multiplexer select the correct sum bits for Block i (i >= 2)?',
          options: [
            'The block sum bits control the select line',
            'The actual carry-out from Block (i - 1) acts as the select signal, picking the Cin = 0 branch if 0 or Cin = 1 branch if 1',
            'It averages the two candidate sums',
            'It always picks the larger candidate sum'
          ],
          correctIndex: 1,
          explanation:
            'The actual carry-out produced by Block (i - 1) is wired to the select (S) input of Block i\'s multiplexers, routing the Cin = 0 candidate when S = 0 and the Cin = 1 candidate when S = 1.'
        },
        {
          id: 'post_q4',
          question: '4. Why does a Carry Select Adder require significantly more hardware than a Ripple Carry Adder?',
          options: [
            'Because every bit after the first block requires two full adders (for Cin = 0 and Cin = 1) plus 2:1 multiplexers for sums and block carries',
            'Because the first block uses triple modular redundancy',
            'Because it requires extra memory registers to store decimal conversions',
            'Because each full adder needs four inputs instead of three'
          ],
          correctIndex: 0,
          explanation:
            'Under this lab\'s hardware convention, FA count increases from N to b1 + 2(N - b1), and (N - b1) + (blocks - 1) multiplexers are added to select the valid precomputed outputs.'
        },
        {
          id: 'post_q5',
          question: '5. How does changing the block-size partition affect Carry Select Adder delay and hardware cost?',
          options: [
            'Smaller blocks always minimize delay regardless of multiplexer delay',
            'Block sizes only change the decimal sum, never the delay',
            'Larger later blocks increase internal ripple time while too many small blocks accumulate extra multiplexer stages; balancing block widths minimizes critical-path delay',
            'Uniform blocks always have lower delay than variable block partitions'
          ],
          correctIndex: 2,
          explanation:
            'There is a trade-off between internal block ripple delay (bi * TFA-carry) and inter-block multiplexer chain delay (Tmux per stage). Variable or carefully sized blocks match internal ripple completion with incoming carry arrival to minimize critical delay.'
        }
      ]
    }
  };

  function renderQuiz(containerId, quizType) {
    const container = document.getElementById(containerId);
    const quiz = QUIZZES[quizType];
    if (!container || !quiz) return;

    const letters = ['a', 'b', 'c', 'd'];
    let html = '<div class="quiz-container">';

    quiz.questions.forEach((q, qIdx) => {
      html += `<div class="quiz-question-card" data-qid="${q.id}">`;
      html += `<div class="quiz-question-text">${q.question}</div>`;
      html += '<div class="quiz-options">';
      q.options.forEach((optText, oIdx) => {
        const inputId = `${q.id}_opt_${oIdx}`;
        html += `
          <label class="quiz-option-label" for="${inputId}" data-opt-index="${oIdx}">
            <input type="radio" name="${q.id}" id="${inputId}" value="${oIdx}">
            <span><strong>${letters[oIdx]}:</strong> ${optText}</span>
          </label>
        `;
      });
      html += '</div>';
      html += `<div class="quiz-feedback" id="fb_${q.id}"></div>`;
      html += '</div>';
    });

    html += `
      <div class="quiz-actions">
        <button type="button" class="vl-btn vl-btn-primary" id="submitQuizBtn_${quizType}">Submit Quiz</button>
        <button type="button" class="vl-btn vl-btn-outline" id="retakeQuizBtn_${quizType}" style="display:none;">Retake Quiz</button>
      </div>
      <div class="quiz-score-banner" id="quizScoreBanner_${quizType}"></div>
    `;
    html += '</div>';

    container.innerHTML = html;

    const submitBtn = document.getElementById(`submitQuizBtn_${quizType}`);
    const retakeBtn = document.getElementById(`retakeQuizBtn_${quizType}`);
    const scoreBanner = document.getElementById(`quizScoreBanner_${quizType}`);

    submitBtn.addEventListener('click', () => {
      // Check all answered
      let unanswered = 0;
      quiz.questions.forEach((q) => {
        if (!container.querySelector(`input[name="${q.id}"]:checked`)) unanswered++;
      });
      if (unanswered > 0) {
        scoreBanner.className = 'quiz-score-banner show';
        scoreBanner.style.backgroundColor = '#fffaf3';
        scoreBanner.style.borderColor = '#f5cfa0';
        scoreBanner.style.color = '#8a4b08';
        scoreBanner.textContent = `Please answer all 5 questions before submitting (${unanswered} remaining).`;
        return;
      }

      let score = 0;
      quiz.questions.forEach((q) => {
        const card = container.querySelector(`[data-qid="${q.id}"]`);
        const selected = card.querySelector(`input[name="${q.id}"]:checked`);
        const selectedVal = Number(selected.value);
        const fb = document.getElementById(`fb_${q.id}`);
        const labels = card.querySelectorAll('.quiz-option-label');

        labels.forEach((lbl) => {
          const idx = Number(lbl.getAttribute('data-opt-index'));
          lbl.classList.remove('correct-opt', 'wrong-opt');
          if (idx === q.correctIndex) {
            lbl.classList.add('correct-opt');
          } else if (idx === selectedVal && selectedVal !== q.correctIndex) {
            lbl.classList.add('wrong-opt');
          }
          lbl.querySelector('input').disabled = true;
        });

        if (selectedVal === q.correctIndex) {
          score++;
          fb.className = 'quiz-feedback show is-correct';
          fb.innerHTML = `<strong>Correct!</strong> ${q.explanation}`;
        } else {
          fb.className = 'quiz-feedback show is-wrong';
          fb.innerHTML = `<strong>Incorrect.</strong> Correct answer: <strong>${letters[q.correctIndex]}</strong>. ${q.explanation}`;
        }
      });

      scoreBanner.className = 'quiz-score-banner show';
      scoreBanner.style.backgroundColor = '#f0f7fc';
      scoreBanner.style.borderColor = '#b8d8ee';
      scoreBanner.style.color = '#1c4d6e';
      scoreBanner.innerHTML = `Final Score: ${score} / 5 (${Math.round((score / 5) * 100)}%)`;

      try {
        localStorage.setItem(quiz.storageKey, String(score));
      } catch (e) { /* ignore */ }

      submitBtn.style.display = 'none';
      retakeBtn.style.display = 'inline-flex';
    });

    retakeBtn.addEventListener('click', () => {
      renderQuiz(containerId, quizType);
    });
  }

  global.VLabQuiz = {
    renderQuiz
  };
})(window);
