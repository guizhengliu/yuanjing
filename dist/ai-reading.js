(() => {
  const byId = id => document.getElementById(id);
  const dialog = byId('ai-reading');
  const form = byId('ai-reading-form');
  const status = byId('ai-status');
  const output = byId('ai-output');
  const submit = byId('ai-submit');
  let pending;

  byId('ai-reading-open').onclick = () => dialog.showModal();
  byId('ai-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    pending?.abort();
    byId('ai-key').value = '';
    output.textContent = status.textContent = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    output.textContent = '';
    const chart = getReadingChart();
    const currentInput = JSON.stringify(['date', 'time', 'zone', 'gender'].map(id => byId(id).value));
    if (chart.inputKey !== currentInput) {
      status.textContent = '生辰资料已有改动，请先重新排盘。';
      return;
    }
    const endpoint = new URL(byId('ai-url').value);
    const model = byId('ai-model').value.trim();
    const key = byId('ai-key').value.trim();
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || !model || !key) {
      status.textContent = '请填写 HTTPS 请求地址、模型名称和有效密钥。';
      return;
    }
    pending = new AbortController();
    const timer = setTimeout(() => pending.abort('timeout'), 60000);
    submit.disabled = true;
    status.textContent = '正在生成解读…';
    try {
      const response = await fetch(endpoint, {
        method: 'POST', redirect: 'error', credentials: 'omit', signal: pending.signal,
        headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + key},
        body: JSON.stringify({model, messages: [
          {role: 'system', content: '用简体中文作传统子平命理的娱乐解读。语气如老派命师，平实克制。按心性、才用、行事、人情四方面写，先说盘中依据，再说长处、易失之处与可行的转圜。乐观含蓄，避免宿命断语与吉凶保证。只依提供的四柱与十神，不捏造格局、用神、运势或人生事件。约六百字，纯文本。'},
          {role: 'user', content: JSON.stringify({四柱: chart.pillars, 日干: chart.dayMaster, 十神: chart.entries.filter(e => e.kind === 'stem' || e.kind === 'hidden').map(e => e.origin + ' ' + e.name)})}
        ]})
      });
      if (!response.ok) {
        status.textContent = '服务返回 HTTP ' + response.status + '。请检查地址、密钥、模型或额度。';
        return;
      }
      const result = await response.json();
      const reading = result.choices?.[0]?.message?.content;
      if (typeof reading !== 'string' || !reading.trim()) {
        status.textContent = '模型未返回解读正文，请检查模型是否支持 Chat Completions。';
        return;
      }
      if (dialog.open) {
        output.textContent = reading.trim();
        status.textContent = '解读已生成';
      }
    } catch {
      if (dialog.open) status.textContent = pending.signal.reason === 'timeout'
        ? '请求超时，请稍后重试。'
        : '连接失败。请检查地址和网络，确认服务允许浏览器跨域请求（CORS）。';
    } finally {
      clearTimeout(timer);
      pending = undefined;
      submit.disabled = false;
    }
  });
})();
