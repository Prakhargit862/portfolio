// Live integration map: systems Prakhar has connected, with data packets
// travelling between them and an event log of what each hop would look like.
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const nodes = [
    { id: 'hub',   x: 280, y: 210, w: 150, title: 'FastAPI services', sub: 'python · oauth 2.0', hub: true,
      text: 'The hub. Python services that receive webhooks, refresh OAuth tokens and keep every system in step.' },
    { id: 'zoho',  x: 108, y: 74,  w: 142, title: 'Zoho CRM', sub: 'leads · workflows', color: '#2E4BF0',
      text: 'The system of record. Every conversation, call and score lands on the lead, created or updated through the Zoho CRM API.' },
    { id: 'canvas',x: 452, y: 74,  w: 146, title: 'Canvas LMS', sub: 'students · courses', color: '#178A7A',
      text: 'Student copilots read course data and write conversation history back, so the LMS and CRM share one timeline.' },
    { id: 'vapi',  x: 70,  y: 210, w: 116, title: 'Vapi voice', sub: 'ai calls', color: '#E9A23B',
      text: 'Voice calls that create new leads, recognise returning ones and pick the conversation back up with full context.' },
    { id: 'n8n',   x: 490, y: 210, w: 104, title: 'n8n', sub: 'automations', color: '#E9A23B',
      text: 'Recurring data pipelines and cross-team processes, automated and scheduled.' },
    { id: 'email', x: 120, y: 346, w: 122, title: 'Email', sub: 'drafts · sends', color: '#2E4BF0',
      text: 'Advisor-ready email drafts built from live lead data, with every send logged for audit.' },
    { id: 'sms',   x: 280, y: 370, w: 130, title: 'SMS', sub: 'consent-checked', color: '#178A7A',
      text: 'Outbound texts that pass consent and contact-window checks before they go out.' },
    { id: 'score', x: 440, y: 346, w: 132, title: 'Lead scoring', sub: 'multi-signal', color: '#2E4BF0',
      text: 'Scores and re-scores leads from multiple signals to drive a prioritised outreach queue.' },
  ];
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const H = 46;

  // What travels along each connection (spoke ↔ hub)
  const flows = [
    { from: 'zoho',   label: 'lead.updated',      log: ['POST', '/webhooks/zoho',        'lead.updated',      '200'] },
    { to: 'zoho',     label: 'upsert lead',       log: ['PUT',  '/crm/v2/Leads',          'dedupe: email+phone','202'] },
    { from: 'canvas', label: 'message.created',   log: ['POST', '/webhooks/canvas',       'message.created',   '200'] },
    { to: 'canvas',   label: 'sync history',      log: ['POST', '/api/v1/conversations',  'history synced',    '201'] },
    { from: 'vapi',   label: 'call.ended',        log: ['POST', '/webhooks/vapi',         'call.ended · 2m14s','200'] },
    { to: 'vapi',     label: 'resume context',    log: ['POST', '/call',                  'returning lead',    '201'] },
    { to: 'email',    label: 'draft',             log: ['POST', '/email/draft',           'from live lead data','201'] },
    { to: 'sms',      label: 'consent ok',        log: ['POST', '/sms/send',              'contact window ok', '202'] },
    { from: 'score',  label: 'score: 82',         log: ['POST', '/scores/recompute',      'queue reprioritised','200'] },
    { from: 'n8n',    label: 'nightly sync',      log: ['POST', '/jobs/sync',             'scheduled run',     '200'] },
    { to: 'zoho',     label: 'token refresh',     log: ['POST', '/oauth/v2/token',        'access token renewed','200'] },
  ];

  const svg = document.querySelector('.map-svg');
  if (!svg) return;
  const gEdges = svg.querySelector('#edges');
  const gPackets = svg.querySelector('#packets');
  const gNodes = svg.querySelector('#nodes');
  const card = { title: document.getElementById('ncTitle'), text: document.getElementById('ncText') };

  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  // Curved edge from hub to each spoke
  const hub = byId.hub;
  const edgePath = {};
  nodes.filter(n => !n.hub).forEach(n => {
    const mx = (hub.x + n.x) / 2, my = (hub.y + n.y) / 2;
    const dx = n.x - hub.x, dy = n.y - hub.y;
    const cx = mx - dy * 0.18, cy = my + dx * 0.18;
    const d = `M${hub.x},${hub.y} Q${cx},${cy} ${n.x},${n.y}`;
    const p = el('path', { d, class: 'edge', 'data-to': n.id }, gEdges);
    edgePath[n.id] = p;
  });

  // Nodes
  const nodeEls = {};
  nodes.forEach(n => {
    const g = el('g', { class: 'node' + (n.hub ? ' hub' : ''), tabindex: '0', role: 'button', 'aria-label': n.title + ': ' + n.text, 'data-id': n.id }, gNodes);
    el('rect', { x: n.x - n.w / 2, y: n.y - H / 2, width: n.w, height: H, rx: 12 }, g);
    if (!n.hub) el('circle', { class: 'pip', cx: n.x - n.w / 2 + 14, cy: n.y - 6, r: 4, fill: n.color }, g);
    const tx = n.hub ? n.x : n.x - n.w / 2 + 24;
    const anchor = n.hub ? 'middle' : 'start';
    const t1 = el('text', { x: tx, y: n.y - 2, 'text-anchor': anchor }, g); t1.textContent = n.title;
    const t2 = el('text', { x: n.hub ? n.x : n.x - n.w / 2 + 14, y: n.y + 14, 'text-anchor': anchor, class: 'sub' }, g); t2.textContent = n.sub;
    nodeEls[n.id] = g;
    const show = () => focusNode(n.id);
    g.addEventListener('mouseenter', show);
    g.addEventListener('focus', show);
    g.addEventListener('click', show);
    g.addEventListener('mouseleave', () => focusNode(null));
    g.addEventListener('blur', () => focusNode(null));
  });

  let focused = null;
  function focusNode(id) {
    focused = id;
    const n = byId[id || 'hub'];
    card.title.textContent = n.title;
    card.text.textContent = n.text;
    Object.entries(nodeEls).forEach(([k, g]) => {
      g.classList.toggle('on', k === id);
      g.classList.toggle('dim', !!id && id !== 'hub' && k !== id && k !== 'hub');
    });
    Object.entries(edgePath).forEach(([k, p]) => {
      const on = id === 'hub' || k === id;
      p.classList.toggle('on', !!id && on);
      p.classList.toggle('dim', !!id && !on);
    });
  }

  // Event log
  const log = document.getElementById('log');
  const pad = n => String(n).padStart(2, '0');
  function addLog(f) {
    if (!log) return;
    const now = new Date();
    const li = document.createElement('li');
    const [m, path, ev, code] = f.log;
    li.innerHTML = `<span class="t">${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}</span> <span class="m">${m}</span> ${path} <span class="ev">${ev}</span> <span class="ok">${code}</span>`;
    log.appendChild(li);
    while (log.children.length > 5) log.removeChild(log.firstChild);
  }

  // Packets travelling along the edges
  function sendPacket(f) {
    const spoke = f.from || f.to;
    const path = edgePath[spoke];
    if (!path) return;
    const len = path.getTotalLength();
    const color = byId[spoke].color;
    const g = el('g', { class: 'packet' }, gPackets);
    el('circle', { r: 9, fill: color, opacity: 0.18 }, g);
    el('circle', { r: 4.5, fill: color }, g);
    const label = el('text', { class: 'packet-label', x: 9, y: -9 }, g);
    label.textContent = f.label;
    const reverse = !!f.from;           // spoke → hub when the event comes from the spoke
    const dur = 1700 + Math.random() * 500;
    const t0 = performance.now();
    path.classList.add('on');
    function step(t) {
      let k = Math.min(1, (t - t0) / dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const pt = path.getPointAtLength((reverse ? 1 - e : e) * len);
      g.setAttribute('transform', `translate(${pt.x},${pt.y})`);
      if (k < 1) requestAnimationFrame(step);
      else {
        g.remove();
        if (focused !== spoke && focused !== 'hub') path.classList.remove('on');
        addLog(f);
      }
    }
    requestAnimationFrame(step);
  }

  if (reduced) {
    // Static: show a few log lines, no motion.
    flows.slice(0, 5).forEach(addLog);
  } else {
    let i = 0;
    const tick = () => {
      if (!document.hidden) { sendPacket(flows[i % flows.length]); i++; }
    };
    setTimeout(() => { tick(); setTimeout(tick, 650); }, 500);
    setInterval(tick, 1400);
  }

  // Header border once the page scrolls
  const top = document.querySelector('.top');
  const onScroll = () => top && top.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
