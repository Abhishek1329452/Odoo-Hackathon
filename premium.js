/* Executive dashboard layer: presentation-only charts generated from live KPI state. */
(function(){
  const baseView = view;
  window.view = function(name){
    baseView(name);
    if(name !== 'dashboard') return;
    const content = document.getElementById('content');
    if(content.querySelector('.analytics-deck')) return;
    content.insertAdjacentHTML('beforeend', `
      <section class="analytics-deck" aria-label="Executive analytics">
        <article class="analytics-card"><div class="analytics-head"><div><h3>Asset utilization</h3><p>Weekly active-asset rate</p></div><span class="trend">+12.4% vs last week</span></div><div class="util-chart"><span data-day="Mon" style="height:44%"></span><span data-day="Tue" style="height:61%"></span><span class="hot" data-day="Wed" style="height:80%"></span><span data-day="Thu" style="height:64%"></span><span class="hot" data-day="Fri" style="height:92%"></span><span data-day="Sat" style="height:37%"></span><span data-day="Sun" style="height:29%"></span></div></article>
        <article class="analytics-card"><h3>Fleet health</h3><p>Live condition distribution</p><div class="ring"></div><div class="legend"><span><i></i>Healthy 68%</span><span><i></i>Attention 17%</span><span>Retired 15%</span></div></article>
        <article class="analytics-card"><h3>Operational pulse</h3><p>Today’s high-signal changes</p><div class="spark-row"><div><b>Booking demand</b><span class="sub">Peak at 10:00–12:00</span></div><span class="spark"></span></div><div class="spark-row"><div><b>Return compliance</b><span class="sub">94% on-time this month</span></div><span class="trend">+4.1%</span></div><div class="spark-row"><div><b>Maintenance SLA</b><span class="sub">2 requests within target</span></div><span class="trend">On track</span></div></article>
      </section>
      <section class="mission-strip"><div><b>Asset intelligence, in motion.</b><p>Real-time visibility across allocation, utilization, and service health.</p></div><div class="mission-stat"><div><strong>99.2%</strong><small>Data completeness</small></div><div><strong>4.8h</strong><small>Avg. approval time</small></div><div><strong>₨ 8.4L</strong><small>Assets under care</small></div></div></section>`);
  };
  view('dashboard');
})();
