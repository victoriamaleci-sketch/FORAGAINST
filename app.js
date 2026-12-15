(function () {
  const menu = document.getElementById('mobile-menu');
  const openers = document.querySelectorAll('[data-menu-open]');
  const closers = document.querySelectorAll('[data-menu-close]');
  const modal = document.getElementById('action-modal');
  const modalTitle = document.getElementById('action-modal-title');
  const modalCopy = document.getElementById('action-modal-copy');
  const modalClosers = document.querySelectorAll('[data-modal-close]');

  function openMenu() {
    if (!menu) return;
    menu.classList.add('open');
    menu.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    if (!menu) return;
    menu.classList.remove('open');
    menu.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function closeAction() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  openers.forEach((el) => el.addEventListener('click', openMenu));
  closers.forEach((el) => el.addEventListener('click', closeMenu));
  modalClosers.forEach((el) => el.addEventListener('click', closeAction));

  const attendUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSc2KplcGoBEpEavcpGJtzcpIcQ2W0gwwFubUsxVW1GB2KgeUw/viewform';
  const applyUrl = 'https://docs.google.com/forms/d/1VSDn1wjBnTFXPcEMYN31O1VCTMkJJHQWkX8ZEG6eFmo/viewform?edit_requested=true';

  document.querySelectorAll('[data-attend]').forEach((el) => {
    el.addEventListener('click', () => {
      closeMenu();
      window.location.assign(attendUrl);
    });
  });

  document.querySelectorAll('[data-apply]').forEach((el) => {
    el.addEventListener('click', () => {
      closeMenu();
      window.location.assign(applyUrl);
    });
  });

  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeAction();
    });
  }

  /* Persistent cumulative FOR / AGAINST voting. */
  const voteButtons = document.querySelectorAll('[data-vote]');
  const forPctEls = document.querySelectorAll('[data-for-pct]');
  const againstPctEls = document.querySelectorAll('[data-against-pct]');
  const voteStatus = document.getElementById('vote-status');
  const config = window.FORAGAINST_CONFIG || {};
  const editionId = String(config.editionId || '001');
  const projectUrl = String(config.supabaseUrl || '').replace(/\/$/, '');
  const publishableKey = String(config.supabasePublishableKey || '');
  const configured = /^https:\/\/[^/]+\.supabase\.co$/.test(projectUrl)
    && publishableKey
    && !publishableKey.includes('PASTE_');

  function setVoteStatus(message) {
    if (voteStatus) voteStatus.textContent = message;
  }

  function renderResults(forVotes, againstVotes) {
    const f = Number(forVotes) || 0;
    const a = Number(againstVotes) || 0;
    const total = f + a;
    let forPct = 0;
    let againstPct = 0;
    if (total > 0) {
      forPct = Math.round((f / total) * 100);
      againstPct = 100 - forPct;
    }
    forPctEls.forEach((el) => { el.textContent = `${forPct}%`; });
    againstPctEls.forEach((el) => { el.textContent = `${againstPct}%`; });
    return { forPct, againstPct, total };
  }

  async function callRpc(functionName, payload) {
    if (!configured) throw new Error('Vote database is not configured yet.');
    const response = await fetch(`${projectUrl}/rest/v1/rpc/${functionName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': publishableKey
      },
      body: JSON.stringify(payload || {})
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(detail || `Vote request failed (${response.status}).`);
    }
    return response.json();
  }

  function firstResult(data) {
    return Array.isArray(data) ? (data[0] || {}) : (data || {});
  }

  function getVoterToken() {
    const key = `foragainst_voter_${editionId}`;
    let token = localStorage.getItem(key);
    if (!token) {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        token = window.crypto.randomUUID();
      } else {
        token = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
          const r = Math.random() * 16 | 0;
          const v = c === 'x' ? r : (r & 0x3 | 0x8);
          return v.toString(16);
        });
      }
      localStorage.setItem(key, token);
    }
    return token;
  }

  async function refreshVoteResults() {
    if (!voteButtons.length) return;
    if (!configured) {
      renderResults(0, 0);
      setVoteStatus('Voting database setup is not complete yet.');
      return;
    }
    try {
      const data = await callRpc('get_vote_results', { p_edition_id: editionId });
      const result = firstResult(data);
      renderResults(result.for_votes, result.against_votes);
      setVoteStatus('Vote totals loaded.');
    } catch (error) {
      console.error('FORAGAINST vote totals:', error);
      setVoteStatus('Vote totals could not be loaded.');
    }
  }

  async function submitVote(choice) {
    if (!configured) {
      setVoteStatus('Voting database setup is not complete yet.');
      return;
    }

    voteButtons.forEach((button) => { button.disabled = true; });
    setVoteStatus('Saving your vote…');
    try {
      const data = await callRpc('submit_vote', {
        p_edition_id: editionId,
        p_choice: choice,
        p_voter_token: getVoterToken()
      });
      const result = firstResult(data);
      const rendered = renderResults(result.for_votes, result.against_votes);
      localStorage.setItem(`foragainst_choice_${editionId}`, choice);
      setVoteStatus(`Vote saved. Current result: ${rendered.forPct}% for, ${rendered.againstPct}% against.`);
    } catch (error) {
      console.error('FORAGAINST vote submission:', error);
      setVoteStatus('Your vote could not be saved. Please try again.');
    } finally {
      voteButtons.forEach((button) => { button.disabled = false; });
    }
  }

  voteButtons.forEach((button) => {
    button.addEventListener('click', () => submitVote(button.dataset.vote));
  });

  if (voteButtons.length) {
    refreshVoteResults();
    // Keep an open page reasonably current without requiring a refresh.
    window.setInterval(refreshVoteResults, 30000);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeMenu();
      closeAction();
    }
  });
})();
