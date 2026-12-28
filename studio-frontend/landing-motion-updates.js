/* Interactive Capability Hub & Analog Workspace Clock */
(function () {
  const safeMark = typeof mark === 'string'
    ? mark
    : '<svg aria-hidden="true" viewBox="0 0 362 568" fill="currentColor"><path fill-rule="evenodd" d="M0 0H181A181 181 0 0 1 329 284A181 181 0 0 1 181 568H0V300H102V267H0ZM58 58V209H102V102H185A83 82 0 0 1 256 227A181 181 0 0 1 284 242A123 123 0 0 0 181 58ZM160 161V209H184A24 24 0 0 0 184 161ZM160 267V300H186A82 82 0 0 1 186 464H102V359H58V509H181A123 123 0 0 0 280 315C255 283 216 267 160 267ZM160 359V406H184A24 24 0 0 0 184 359Z"/></svg>';

  const convergence = document.querySelector('#connected-workflow');
  const connections = [
    ['Click-to-Source', 'Verify every requirement beside its exact original client quote.', '0', 'evidence'],
    ['Conflict Check', 'Spot contradictory timelines or vague words before quoting.', '1', 'evidence'],
    ['Readiness Score', 'Track approval progress + confirmed decisions live.', '2', 'evidence'],
    ['Version History', 'Review who edited what and keep baselines locked safely.', '3', 'tasks'],
    ['Client Questions', 'Prepare shareable clarification questions (never auto-sent).', '4', 'handoff'],
    ['Full Handoff', 'Export tailored Prompt, Questionnaire, AI README, and ZIP.', '4', 'handoff'],
  ];

  if (convergence) {
    convergence.innerHTML =
      '<h3>Everything stays<br>source-linked.</h3><div class="connection"><div class="connection-ring"><span class="connection-mark">' +
      safeMark +
      '</span>' +
      connections
        .map(
          ([name], i) =>
            '<button type="button" class="connection-chip" data-connection="' +
            i +
            '" style="--a:' +
            i * 60 +
            'deg" aria-pressed="' +
            (i === 0) +
            '">' +
            name +
            '</button>'
        )
        .join('') +
      '</div><div class="connection-stem"></div><div class="connection-card"><strong id="connectionTitle">' +
      connections[0][0] +
      '</strong><small id="connectionText">' +
      connections[0][1] +
      '</small><a id="connectionLink" href="#demo">See in live demo ↑</a></div></div><h3>Human-reviewed<br>at every step.</h3>';

    convergence.addEventListener('click', (event) => {
      const button = event.target.closest('[data-connection]');
      if (!button) return;
      const item = connections[Number(button.dataset.connection)];
      if (!item) return;
      const [name, description, stepIdx, tabName] = item;
      convergence.querySelectorAll('[data-connection]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      document.querySelector('#connectionTitle').textContent = name;
      document.querySelector('#connectionText').textContent = description;
      const link = document.querySelector('#connectionLink');
      if (link) {
        link.onclick = (e) => {
          if (window.briefreadLandingDemo) {
            e.preventDefault();
            window.briefreadLandingDemo.jumpToStep(Number(stepIdx), tabName);
          }
        };
      }
    });
  }

  const panel = document.querySelector('.clock-panel');
  if (panel) {
    panel.innerHTML =
      '<h3>Workspace clock</h3><svg id="clock" viewBox="0 0 200 200" role="img" aria-label="Current local time shown on an analog clock"></svg>';
    const clock = panel.querySelector('#clock');
    clock.innerHTML =
      '<circle cx="100" cy="100" r="97" fill="#fafaf8"/>' +
      Array.from(
        { length: 60 },
        (_, i) =>
          '<path d="M100 8v' +
          (i % 5 === 0 ? 9 : 3) +
          '" transform="rotate(' +
          i * 6 +
          ' 100 100)" stroke="#151515" stroke-width="' +
          (i % 5 === 0 ? 2.6 : 1) +
          '"/>'
      ).join('') +
      '<g id="hourHand"><path d="M100 105V55" stroke="#151515" stroke-width="5" stroke-linecap="round"/></g>' +
      '<g id="minuteHand"><path d="M100 106V33" stroke="#151515" stroke-width="3.5" stroke-linecap="round"/></g>' +
      '<g id="secondHand"><path d="M100 111V22" stroke="#e4673c" stroke-width="2" stroke-linecap="round"/></g><circle cx="100" cy="100" r="4.5" fill="#151515"/>';
    function update() {
      const now = new Date();
      const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
      const minutes = now.getMinutes() + seconds / 60;
      const hours = (now.getHours() % 12) + minutes / 60;
      [
        ['hourHand', hours * 30],
        ['minuteHand', minutes * 6],
        ['secondHand', seconds * 6],
      ].forEach(([id, angle]) => {
        clock.querySelector('#' + id)?.setAttribute('transform', 'rotate(' + angle + ' 100 100)');
      });
    }
    update();
    setInterval(update, 1000);
  }
})();
