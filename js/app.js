/* Celia gallery. Paintings and the ledger live in data/*.json, so new
   paintings can be added by editing those files (or through a CMS later). */
{
  const SITE = {
    donateUrl: "",          // BC Children's Hospital Foundation donation page, added before launch
    contactEmail: "celiasgallery66@gmail.com", // shown to buyers
    formId: "84e6424260a51938d280d3adab506f49", // FormSubmit alias for the gallery inbox
    currency: "CAD"
  };

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => "$" + Number(n || 0).toLocaleString("en-CA") + " " + SITE.currency;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const when = d => { const [y, m] = String(d).split("-"); return m ? MONTHS[+m - 1] + " " + y : y; };
  const day = d => { const [y, m, dd] = String(d).split("-"); return (dd ? +dd + " " : "") + MONTHS[+m - 1] + " " + y; };

  let paintings = [], ledger = { donations: [], costs: [] }, current = -1;

  const mountains = `<svg class="mountains" viewBox="0 0 1440 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path class="far" d="M0 170 L0 120 L90 100 L170 70 L240 95 L330 55 L400 80 L470 62 L560 90 L650 50 L730 85 L820 65 L900 40 L980 75 L1060 55 L1150 90 L1240 60 L1330 95 L1440 80 L1440 170Z"/>
    <path class="snow" d="M314 64 L330 55 L346 64 L338 62 L330 67 L322 62Z M634 59 L650 50 L666 59 L658 57 L650 62 L642 57Z M882 50 L900 40 L918 50 L909 48 L900 53 L891 48Z"/>
    <path class="mid" d="M0 170 L0 140 L120 115 L220 135 L320 100 L420 125 L520 88 L560 62 L590 86 L620 60 L660 92 L760 120 L860 105 L960 130 L1080 95 L1180 125 L1300 110 L1440 135 L1440 170Z"/>
    <path class="snow" d="M546 72 L560 62 L574 73 L566 71 L560 76 L553 71Z M606 70 L620 60 L634 71 L626 69 L620 74 L613 69Z"/>
    <path class="near" d="M0 172 L0 158 Q120 145 240 156 T480 152 T720 158 T960 150 T1200 156 T1440 152 L1440 172Z"/>
    <defs><linearGradient id="lake-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe4fa"/><stop offset=".5" stop-color="#a9d8f5"/><stop offset="1" stop-color="#b6def7"/></linearGradient></defs>
    <path class="water" d="M0 170 Q180 163 360 169 T720 168 T1080 170 T1440 167 L1440 230 L0 230Z"><animate attributeName="d" dur="11s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1" keyTimes="0;.33;.66;1" values="M0 170 Q180 163 360 169 T720 168 T1080 170 T1440 167 L1440 230 L0 230Z;M0 168 Q180 175 360 166 T720 171 T1080 165 T1440 170 L1440 230 L0 230Z;M0 171 Q180 160 360 171 T720 165 T1080 172 T1440 165 L1440 230 L0 230Z;M0 170 Q180 163 360 169 T720 168 T1080 170 T1440 167 L1440 230 L0 230Z"/></path>
    <ellipse class="glow" cx="590" cy="184" rx="170" ry="9"/>
    <ellipse class="glow" cx="900" cy="190" rx="120" ry="6"/>
    <path class="ripple-line r1" d="M380 186 q35 -3 70 0 t70 0 M760 197 q35 -3 70 0 t70 0 M150 214 q30 -3 60 0 t60 0"/>
    <path class="ripple-line r2" d="M610 181 q20 -2 40 0 t40 0 M980 190 q25 -3 50 0 t50 0 M1220 206 q30 -3 60 0 t60 0"/>
    <path class="ripple-line r3" d="M520 208 q30 -3 60 0 t60 0 M240 199 q22 -2 45 0 t45 0 M700 219 q20 -2 40 0 t40 0 M1120 222 q25 -2 50 0 t50 0"/>
  </svg>`;

  /* two works per row, one wide and one tall, mirrored row by row */
  function wallRows() {
    const wide = paintings.filter(p => (p.ar || 1) >= 1), tall = paintings.filter(p => (p.ar || 1) < 1);
    const rows = [];
    while (wide.length && tall.length) rows.push([wide.shift(), tall.shift()]);
    const rest = wide.concat(tall);
    while (rest.length) rows.push(rest.splice(0, 2));
    return rows.map((r, i) => i % 2 ? r.reverse() : r);
  }

  /* each frame takes the shape of its painting */
  const measure = p => new Promise(done => {
    const img = new Image();
    img.onload = () => { p.ar = +(img.naturalWidth / img.naturalHeight).toFixed(3); done(); };
    img.onerror = done; img.src = p.image; setTimeout(done, 6000);
  });

  /* the wall fits one screen: try every row count, keep the one with the biggest paintings */
  function layoutWall() {
    const hang = $("wall-hang"); if (!hang) return;
    const small = innerWidth <= 600;
    const fp = small ? 4 : 8, mp = small ? 6 : 12, gx = small ? 12 : 28, gy = small ? 14 : 22, labelH = 26;
    const e = 2 * (fp + mp), v = 2 * (fp + mp) + labelH;
    const wall = hang.closest(".wall"), bar = document.querySelector(".bar");
    const cs = getComputedStyle(wall);
    const padV = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const W = hang.clientWidth;
    const H = innerHeight - (bar ? bar.offsetHeight : 0) - padV - 24;
    const list = wallRows().flat();
    if (!list.length || W <= 0) { hang.innerHTML = ""; return; }
    const n = list.length, ar = list.map(p => p.ar || 1);
    const rowH = (i, j) => { let t = 0; for (let x = i; x < j; x++) t += ar[x]; return (W - (j - i - 1) * gx - (j - i) * e) / t; };
    let best = null;
    for (let k = 1; k <= n; k++) {
      /* dp[j][i]: best smallest-row height for the first i works in j rows */
      const dp = Array.from({ length: k + 1 }, () => Array(n + 1).fill(-Infinity)), cut = dp.map(r => r.map(() => 0));
      dp[0][0] = Infinity;
      for (let j = 1; j <= k; j++) for (let i = j; i <= n; i++) for (let m = j - 1; m < i; m++) {
        const val = Math.min(dp[j - 1][m], rowH(m, i));
        if (val > dp[j][i]) { dp[j][i] = val; cut[j][i] = m; }
      }
      const hH = (H - (k - 1) * gy - k * v) / k;
      const h = Math.min(dp[k][n], hH, small ? 360 : 380);
      if (!best || h > best.h + 0.5) {
        const rows = []; let i = n;
        for (let j = k; j > 0; j--) { const m = cut[j][i]; rows.unshift(list.slice(m, i)); i = m; }
        best = { h, rows };
      }
    }
    const h = Math.max(40, Math.floor(best.h));
    hang.style.cssText = `--fp:${fp}px;--mp:${mp}px;gap:${gy}px`;
    hang.innerHTML = best.rows.map(r => `<div class="hung-row" style="gap:${gx}px">${r.map(p => `<a class="hung" href="#p-${esc(p.id)}" data-art>
      <div class="frame"><div class="mat"><img src="${esc(p.image)}" alt="${esc(p.title)}" draggable="false" style="height:${h}px;width:${Math.round(h * (p.ar || 1))}px"></div></div>
      <span class="tag-label" style="max-width:${Math.max(80, Math.round(h * (p.ar || 1)) + e)}px">${esc(p.title)}${p.status === "sold" ? ' <i class="dot" aria-label="sold"></i>' : ""}</span></a>`).join("")}</div>`).join("");
  }
  let wallTimer = 0;
  addEventListener("resize", () => { clearTimeout(wallTimer); wallTimer = setTimeout(layoutWall, 120); });

  function home() {
    const years = {};
    paintings.forEach((p, i) => (years[String(p.date).slice(0, 4)] ??= []).push(i));
    const ys = Object.keys(years).sort();
    const first = ys[0];
    return `
      <section class="hero">
        <div>
          <h1 class="name">Celia's Gallery</h1>
          <p class="tag">Paintings of the West Coast, in pencil, watercolour and oil</p>
          <p class="tag-sub">80% of every sale goes to <b>BC Children's Hospital</b>.</p>
          <p class="scroll-hint">the collection <span>↓</span></p>
        </div>
        ${mountains}
      </section>
      <div class="wrap">
        <p class="intro">Works from ${esc(first)} to today. Open any work to read its story.</p>
      </div>
      <section class="wall-wrap" aria-label="All works on one wall">
        <div class="wall">
          <div class="wall-hang" id="wall-hang"></div>
        </div>
      </section>
      <section class="strip-wrap" aria-label="Browse paintings">
        <div class="strip" id="strip" tabindex="0">${paintings.map((p, i) => `<a class="slide" href="#p-${esc(p.id)}" data-art data-i="${i}" draggable="false">
          <div class="frame" style="--ar:${p.ar || 1}"><div class="mat"><img src="${esc(p.image)}" alt="${esc(p.title)}" draggable="false"></div></div></a>`).join("")}</div>
        <div class="dots" id="strip-dots" aria-hidden="true">${paintings.map(() => "<i></i>").join("")}</div>
        <div class="strip-cap" id="strip-cap" aria-live="polite"></div>
        <div class="strip-nav">
          <button type="button" id="strip-prev" aria-label="Earlier painting">←</button>
          <div class="years" id="strip-years">${ys.map(y => `<button type="button" data-year="${esc(y)}">${esc(y)}</button>`).join("")}</div>
          <button type="button" id="strip-next" aria-label="Later painting">→</button>
        </div>
      </section>
      <section class="slides" aria-label="One work at a time">
        <h2 class="all">One work at a time</h2>
        ${paintings.map(slide).join("")}
      </section>
      <div class="wrap">
        <p class="end">…and more to come</p>
      </div>`;
  }

  function slide(p, i) {
    const right = p.status === "sold" ? `<span class="sold">Sold</span> · ${esc(money(p.price))}` : `Price <b>${esc(money(p.price))}</b>`;
    return `<article class="sl l${i % 3}">
      <div class="sl-in">
        <a class="sl-art card" href="#p-${esc(p.id)}" data-art><div class="frame" style="--ar:${p.ar || 1}"><div class="mat"><img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy"></div></div></a>
        <div class="sl-words">
          <p class="lb-date">${esc(when(p.date))}</p>
          ${p.series ? `<p class="series">Series · ${esc(p.series)}</p>` : ""}
          <h3>${esc(p.title)}</h3>
          <p class="meta">${esc([p.medium, p.size].filter(Boolean).join(" · "))}</p>
          <p>${esc(p.story)}</p>
          <p class="sl-price">${right}</p>
          <a class="btn-ghost" href="#p-${esc(p.id)}">Read the full story</a>
        </div>
      </div>
    </article>`;
  }

  /* order by time; a work placed "in a series" sits right after the rest of its series */
  function arrange(list) {
    const out = [];
    list.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(p => {
      if (p.placement === "series" && p.series) {
        let k = -1; out.forEach((q, j) => { if (q.series === p.series) k = j; });
        if (k >= 0) { out.splice(k + 1, 0, p); return; }
      }
      out.push(p);
    });
    return out;
  }

  function card(i, n) {
    const p = paintings[i];
    const right = p.status === "sold" ? `<span class="sold">Sold · ${money(p.price)}</span>` : `<span class="price">${money(p.price)}</span>`;
    return `<a class="card" href="#p-${esc(p.id)}" data-art style="--d:${(n * 1.3) % 5}s">
      <div class="frame"><img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy"></div>
      <div class="ripple"></div>
      <div class="cap"><div><h3>${esc(p.title)}</h3><p>${esc(p.medium)} · ${esc(when(p.date))}</p></div>${right}</div>
    </a>`;
  }

  function about() {
    return `<article class="page">
      <h1>About Celia</h1>
      <p class="lede">Celia is a Vancouver painter. She works in pencil, watercolour and oil, and paints the light, water and mountains of the West Coast.</p>
      <p>Her work moves between quiet pencil studies and large oil landscapes. She paints mostly from life and from her own walks around Stanley Park, the North Shore and the Sea to Sky coast.</p>
      <p>Celia is still a student. Most of these works were painted after school and on weekends.</p>
      <p class="small">Sample text. Celia can rewrite this in her own words.</p>
      <h2>Why BC Children's Hospital</h2>
      <p>80% of every sale goes to BC Children's Hospital Foundation. The other 20% pays for art materials and shipping, so Celia can keep painting.</p>
      <h2>How to buy a painting</h2>
      <ol class="howto">
        <li>Pick a painting and press <b>Buy this painting</b>.</li>
        <li>Choose how your name appears on the ledger: full name, initials, or anonymous. The amount and date are always public.</li>
        <li>Send us your email from the Buy box, and we'll write back to arrange payment. Cash or e-Transfer, whichever is easier for you.</li>
        <li>We donate 80% to BC Children's Hospital Foundation, post the receipt on the ledger, and arrange pickup, delivery or shipping with you. Sold paintings stay on the site with a small blue dot.</li>
      </ol>
      <h2>Shipping &amp; Pickup</h2>
      <p>Local pickup and delivery are available in Metro Vancouver. For other locations, please contact us before purchasing. Shipping costs are quoted separately.</p>
    </article>`;
  }

  function ledgerView() {
    const total = ledger.donations.reduce((s, d) => s + Number(d.amount || 0), 0);
    const costs = ledger.costs.reduce((s, d) => s + Number(d.amount || 0), 0);
    const sold = paintings.filter(p => p.status === "sold").length;
    const title = id => paintings.find(p => p.id === id)?.title || id;
    return `<article class="page">
      <h1>Ledger</h1>
      <p class="lede">Every dollar, in the open.</p>
      <p class="small">Sample numbers for the preview.</p>
      <div class="figs">
        <div class="fig"><b>${money(total)}</b><span>donated to BC Children's Hospital Foundation</span></div>
        <div class="fig"><b>${sold}</b><span>paintings sold</span></div>
        <div class="fig"><b>${paintings.length - sold}</b><span>still looking for a home</span></div>
      </div>
      <h2>Donations</h2>
      <p>Each row is the 80% share of a sale, donated to BC Children's Hospital Foundation.</p>
      <table class="stack">
        <thead><tr><th>Date</th><th>Painting</th><th>Donor</th><th>How</th><th class="num">Amount</th><th>Receipt</th></tr></thead>
        <tbody>${ledger.donations.slice().sort((a, b) => b.date.localeCompare(a.date)).map(d => `<tr>
          <td>${esc(day(d.date))}</td><td>${esc(title(d.painting))}</td><td>${esc(d.name)}</td><td>${esc(d.method)}</td>
          <td class="num">${esc(money(d.amount))}</td><td>${d.receipt ? '<span class="tick">✓ posted</span>' : "waiting"}</td></tr>`).join("")}</tbody>
      </table>
      <h2>Costs</h2>
      <p>Art materials, frames and shipping come out of the 20% kept from each sale. They're listed here so the numbers add up.</p>
      <table class="stack">
        <thead><tr><th>Date</th><th>What</th><th>Paid by</th><th class="num">Amount</th></tr></thead>
        <tbody>${ledger.costs.map(c => `<tr><td>${esc(day(c.date))}</td><td>${esc(c.item)}</td><td>${esc(c.paidBy)}</td><td class="num">${esc(money(c.amount))}</td></tr>`).join("")}</tbody>
      </table>
      <p class="small">Total costs covered by family: ${esc(money(costs))}</p>
    </article>`;
  }

  function labelTable() {
    for (const c of document.querySelectorAll(".stack td:not([data-l])")) {
      const th = c.closest("table").rows[0].cells[c.cellIndex];
      c.dataset.l = th ? th.textContent : "";
    }
  }

  function openArt(i) {
    const p = paintings[i];
    if (!p) return;
    current = i;
    $("lb-img").src = p.image; $("lb-img").alt = p.title;
    $("lb-date").textContent = when(p.date);
    $("lb-title").textContent = p.title;
    $("lb-meta").textContent = [p.medium, p.size].filter(Boolean).join(" · ");
    $("lb-price").innerHTML = p.status === "sold" ? `<span class="sold">Sold · ${esc(money(p.price))}</span>` : `Price <b>${esc(money(p.price))}</b>`;
    $("lb-bg").textContent = p.background;
    $("lb-story").textContent = p.story;
    $("lb-action").innerHTML = p.status === "sold" ? "" : `<button class="btn" id="buy-open">Buy this painting</button>`;
    $("lb-prev").disabled = i === 0; $("lb-next").disabled = i === paintings.length - 1;
    $("lightbox").hidden = false;
    document.body.style.overflow = "hidden";
    $("lb-close").focus();
  }
  function closeArt() {
    $("lightbox").hidden = true; document.body.style.overflow = ""; current = -1;
  }

  function route() {
    const h = location.hash.slice(1);
    const view = $("view");
    const page = h === "about" ? "about" : h === "ledger" ? "ledger" : h === "upload" ? "upload" : "home";
    view.hidden = page === "upload";
    $("upload-view").hidden = page !== "upload";
    if (view.dataset.page !== page) {
      if (page !== "upload") {
        view.innerHTML = page === "about" ? about() : page === "ledger" ? ledgerView() : home();
        labelTable();
        stripIdx = -1;
        if (page === "home") { layoutWall(); initStrip(); }
      }
      view.dataset.page = page;
      if (!h.startsWith("p-")) scrollTo(0, 0);
    }
    document.querySelectorAll("[data-nav]").forEach(a => a.dataset.nav === page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    if (h.startsWith("p-")) openArt(paintings.findIndex(p => p.id === h.slice(2)));
    else if (!$("lightbox").hidden) closeArt();
  }
  const go = h => { location.hash = h; };

  /* buy dialog */
  function initials(n) { return n.trim().split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase() + ".").join(" "); }
  function updateNote() {
    const p = paintings[current]; if (!p) return;
    const name = $("buy-name").value.trim();
    const mode = $("show-initials").checked ? "initials" : $("show-anon").checked ? "anon" : "full";
    const shown = mode === "anon" || !name ? "Anonymous" : mode === "initials" ? initials(name) : name;
    $("buy-preview").textContent = shown;
    return { name, mode, shown, p };
  }
  async function sendBuy() {
    const st = $("buy-status"), btn = $("buy-send");
    const { name, mode, shown, p } = updateNote() || {};
    if (!p) return;
    const email = $("buy-email").value.trim();
    st.className = "buy-status";
    if (!$("buy-email").checkValidity() || !email) { st.textContent = "Please add an email address we can reply to."; st.classList.add("bad"); $("buy-email").focus(); return; }
    if ($("buy-honey").value) { st.textContent = "Thank you. Your request has been sent."; st.classList.add("ok"); return; }
    btn.disabled = true; st.textContent = "Sending…";
    try {
      const r = await fetch("https://formsubmit.co/ajax/" + (SITE.formId || SITE.contactEmail), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          _subject: `Buy request: ${p.title}`, _template: "table", _honey: "",
          painting: p.title, price: money(p.price),
          name: name || "(not given)", email, ledger_name: shown,
          ledger_choice: { full: "Full name", initials: "Initials only", anon: "Anonymous" }[mode],
          message: $("buy-msg").value.trim()
        })
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || String(out.success) !== "true") throw new Error("send");
      st.textContent = "Thank you. Your request reached Celia's family, and we'll email you soon."; st.classList.add("ok");
      btn.textContent = "Sent";
    } catch {
      st.innerHTML = `This didn't go through. Please email us at <b>${esc(SITE.contactEmail)}</b>.`; st.classList.add("bad");
      btn.disabled = false;
    }
  }
  function openBuy() {
    const p = paintings[current]; if (!p) return;
    $("buy-for").textContent = `${p.title} · ${money(p.price)}`;
    const wrap = $("donate-link-wrap");
    if (SITE.donateUrl) { wrap.innerHTML = `<a class="btn" href="${esc(SITE.donateUrl)}" target="_blank" rel="noopener">Open the donation page</a>`; }
    if (SITE.contactEmail) $("contact-email").textContent = SITE.contactEmail;
    $("buy-status").textContent = ""; $("buy-status").className = "buy-status";
    $("buy-send").disabled = false; $("buy-send").textContent = "Send to Celia's family";
    updateNote();
    $("buy").hidden = false; $("buy-name").focus();
  }

  /* horizontal strip: centre painting large, neighbours smaller and fainter */
  let stripIdx = -1, dragged = false;
  function initStrip() {
    const st = $("strip"); if (!st) return;
    const slides = [...st.children];
    const cap = $("strip-cap");
    const centre = i => { const el = slides[Math.max(0, Math.min(slides.length - 1, i))]; st.scrollTo({ left: el.offsetLeft - (st.clientWidth - el.offsetWidth) / 2, behavior: "smooth" }); };
    let raf = 0;
    const paint = () => {
      raf = 0;
      const mid = st.scrollLeft + st.clientWidth / 2;
      let best = 0, bestD = Infinity;
      slides.forEach((el, i) => {
        const c = el.offsetLeft + el.offsetWidth / 2;
        const d = Math.abs(c - mid) / el.offsetWidth;
        if (d < bestD) { bestD = d; best = i; }
        const t = Math.min(d, 2), e = t * t * (3 - 2 * Math.min(t, 1)) / (t > 1 ? t : 1), sign = c < mid ? 1 : -1;
        el.style.setProperty("--s", (1 - 0.24 * Math.min(t, 1.6)).toFixed(3));
        el.style.setProperty("--o", (1 - 0.42 * Math.min(t, 1.4)).toFixed(3));
        el.style.setProperty("--b", (Math.min(t, 1.5) * 1.6).toFixed(2) + "px");
        el.style.setProperty("--r", (sign * Math.min(t, 1) * 14).toFixed(2) + "deg");
        void e;
        el.style.zIndex = String(10 - Math.round(t * 4));
      });
      if (best !== stripIdx) {
        stripIdx = best;
        slides.forEach((el, i) => el.classList.toggle("on", i === best));
        $("strip-dots").querySelectorAll("i").forEach((d, i) => d.classList.toggle("on", i === best));
        cap.classList.remove("in"); void cap.offsetWidth; cap.classList.add("in");
        const p = paintings[best];
        cap.innerHTML = `<p class="lb-date">${esc(when(p.date))}</p><h3>${esc(p.title)}</h3><p>${p.medium ? esc(p.medium) + " · " : ""}${p.status === "sold" ? '<span class="sold">Sold</span> · ' + esc(money(p.price)) : esc(money(p.price))}</p>`;
        const y = String(p.date).slice(0, 4);
        $("strip-years").querySelectorAll("button").forEach(b => b.toggleAttribute("aria-pressed", b.dataset.year === y));
      }
    };
    st.addEventListener("scroll", () => { raf ||= requestAnimationFrame(paint); }, { passive: true });
    addEventListener("resize", () => { raf ||= requestAnimationFrame(paint); });
    $("strip-prev").addEventListener("click", () => centre(stripIdx - 1));
    $("strip-next").addEventListener("click", () => centre(stripIdx + 1));
    $("strip-years").addEventListener("click", e => { const y = e.target.dataset?.year; if (y) centre(paintings.findIndex(p => String(p.date).startsWith(y))); });
    st.addEventListener("keydown", e => { if (e.key === "ArrowLeft") { e.preventDefault(); centre(stripIdx - 1); } if (e.key === "ArrowRight") { e.preventDefault(); centre(stripIdx + 1); } });
    /* click a side painting: bring it to the centre; click the centre one: open it */
    st.addEventListener("click", e => {
      const a = e.target.closest(".slide"); if (!a) return;
      if (dragged) { e.preventDefault(); dragged = false; return; }
      const i = +a.dataset.i;
      if (i !== stripIdx) { e.preventDefault(); centre(i); }
    });
    /* mouse drag on desktop */
    let down = null;
    st.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; e.preventDefault(); down = { x: e.clientX, l: st.scrollLeft }; dragged = false; });
    addEventListener("pointermove", e => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 6) { dragged = true; st.classList.add("dragging"); } if (dragged) st.scrollLeft = down.l - dx; });
    addEventListener("pointerup", () => { if (!down) return; down = null; st.classList.remove("dragging"); if (dragged) centre(stripIdx); });
    /* paintings rise out of the water as they first appear */
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("risen"); io.unobserve(en.target); } }), { threshold: .2 });
      document.querySelectorAll(".slide,.card").forEach(el => io.observe(el));
    } else document.querySelectorAll(".slide,.card").forEach(el => el.classList.add("risen"));
    if ("IntersectionObserver" in window) {
      const greet = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("seen"); greet.unobserve(en.target); } }), { threshold: .35 });
      document.querySelectorAll(".sl").forEach(el => greet.observe(el));
    } else document.querySelectorAll(".sl").forEach(el => el.classList.add("seen"));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) document.querySelectorAll(".mountains animate").forEach(a => a.remove());
    requestAnimationFrame(() => { const last = slides.length - 1; st.scrollLeft = slides[last].offsetLeft - (st.clientWidth - slides[last].offsetWidth) / 2; paint(); });
  }

  /* test upload: everything stays in this browser tab */
  function initUpload() {
    const f = $("up-form"); if (!f) return;
    const now = new Date();
    const month = () => now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    if (!$("up-date").value) $("up-date").value = month();
    let photo = "";
    const showSeries = () => { $("up-series-box").hidden = !$("up-series").checked; };
    f.addEventListener("change", showSeries); showSeries();
    $("up-photo").addEventListener("change", () => {
      const file = $("up-photo").files[0]; if (!file) return;
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        photo = c.toDataURL("image/jpeg", .86); URL.revokeObjectURL(url);
        $("up-preview").src = photo; $("up-pick").classList.add("has");
      };
      img.onerror = () => { $("up-msg").textContent = "That photo couldn't be opened. Try another one."; };
      img.src = url;
    });
    f.addEventListener("submit", e => {
      e.preventDefault();
      const msg = $("up-msg");
      if (!photo) { msg.textContent = "Pick a photo of the painting first."; return; }
      if (!$("up-title").value.trim()) { msg.textContent = "Give the painting a title."; $("up-title").focus(); return; }
      const bySeries = $("up-series").checked;
      const p = {
        id: "new-" + Date.now(), title: $("up-title").value.trim(), date: $("up-date").value || month(),
        medium: $("up-medium").value, size: $("up-size").value.trim(), price: Number($("up-price").value) || 0,
        status: $("up-sold").checked ? "sold" : "available", image: photo,
        background: $("up-bg").value.trim(), story: $("up-story").value.trim(),
        placement: bySeries ? "series" : "time", series: bySeries ? $("up-series-name").value.trim() : ""
      };
      paintings = arrange(paintings.concat(p));
      f.reset(); photo = ""; $("up-preview").removeAttribute("src"); $("up-pick").classList.remove("has");
      $("up-date").value = month(); showSeries(); msg.textContent = "";
      $("view").dataset.page = "";
      go("p-" + p.id);
    });
  }

  /* arrow cursor: deep navy with a white outline, tip at the pointer, same size everywhere */
  function initDrop() {
    if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const d = $("drop");
    document.documentElement.classList.add("has-drop");
    addEventListener("pointermove", e => {
      d.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 2}px)`;
    }, { passive: true });
    document.addEventListener("pointerleave", () => d.style.opacity = 0);
    document.addEventListener("pointerenter", () => d.style.opacity = 1);
  }

  /* petals stir when the page or the painting row is swiped: they speed up and lift, then settle */
  function initPetals() {
    const box = document.querySelector(".petals");
    if (!box || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const last = new Map();
    let v = 0, off = 0, side = 0, raf = 0;
    const setRate = r => box.querySelectorAll("i").forEach(el => el.getAnimations().forEach(a => { a.playbackRate = r; }));
    const tick = () => {
      v *= 0.92;
      off += (-v * 1.4 - off) * 0.12;
      side += (-v * 0.8 - side) * 0.1;
      setRate(1 + Math.min(3, Math.abs(v) / 20));
      box.style.transform = `translate(${side.toFixed(1)}px,${off.toFixed(1)}px)`;
      if (Math.abs(v) > 0.1 || Math.abs(off) > 0.5 || Math.abs(side) > 0.5) raf = requestAnimationFrame(tick);
      else { raf = 0; v = off = side = 0; setRate(1); box.style.transform = ""; }
    };
    document.addEventListener("scroll", e => {
      const t = e.target === document ? document.scrollingElement : e.target;
      if (!t || t.scrollLeft === undefined) return;
      const x = t.scrollLeft, y = t.scrollTop, p = last.get(t);
      last.set(t, [x, y]);
      if (!p) return;
      v += Math.max(-60, Math.min(60, (x - p[0]) + (y - p[1])));
      v = Math.max(-80, Math.min(80, v));
      raf ||= requestAnimationFrame(tick);
    }, { capture: true, passive: true });
  }

  /* events */
  $("lb-close").addEventListener("click", () => go(""));
  $("lightbox").addEventListener("click", e => { if (e.target.id === "lightbox") go(""); if (e.target.id === "buy-open") openBuy(); });
  $("lb-prev").addEventListener("click", () => current > 0 && go("p-" + paintings[current - 1].id));
  $("lb-next").addEventListener("click", () => current < paintings.length - 1 && go("p-" + paintings[current + 1].id));
  $("buy-close").addEventListener("click", () => { $("buy").hidden = true; });
  $("buy").addEventListener("click", e => { if (e.target.id === "buy") $("buy").hidden = true; });
  $("buy-form").addEventListener("submit", e => { e.preventDefault(); sendBuy(); });
  $("buy-form").addEventListener("input", updateNote);
  addEventListener("keydown", e => {
    if (e.key === "Escape") { if (!$("buy").hidden) $("buy").hidden = true; else if (current >= 0) go(""); }
    if (current >= 0 && $("buy").hidden) {
      if (e.key === "ArrowLeft") $("lb-prev").click();
      if (e.key === "ArrowRight") $("lb-next").click();
    }
  });
  addEventListener("hashchange", route);

  /* data files are plain lists so the editor (Pages CMS) can manage them */
  const list = x => Array.isArray(x) ? x : [];
  const getJSON = u => fetch(u, { cache: "no-cache" }).then(r => r.ok ? r.json() : []).catch(() => []);
  const fixImg = p => ({ ...p, image: String(p.image || "").replace(/^\/+/, "") });
  Promise.all([getJSON("data/paintings.json"), getJSON("data/donations.json"), getJSON("data/costs.json")])
    .then(async ([p, d, c]) => {
      paintings = arrange(list(p).map(fixImg));
      await Promise.all(paintings.map(measure));
      ledger = { donations: list(d), costs: list(c) };
      initUpload(); route(); initDrop(); initPetals();
    })
    .catch(() => { $("view").innerHTML = `<p class="loading">The paintings couldn't load. Please refresh the page.</p>`; });
}
