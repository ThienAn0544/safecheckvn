(() => {
  const $ = (selector) => document.querySelector(selector);
  const TYPE_TAG = { bank: "STK", phone: "SĐT", url: "URL", social: "FB/Zalo" };
  const TYPE_NAME = {
    bank: "Số tài khoản ngân hàng",
    phone: "Số điện thoại",
    url: "Website / URL",
    social: "Link Facebook / Zalo",
  };
  const VERIFY = {
    scam: "Lừa đảo",
    verifying: "Đang xác minh",
    none: "Chưa có cảnh báo",
  };
  const reduceMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (text) =>
    String(text ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );

  const SOCIAL =
    /(^|[./])(facebook\.com|fb\.com|fb\.me|m\.me|zalo\.me|zalo\.ca|chat\.zalo\.me)(\/|$|\?)/i;
  const URL_RE =
    /^(https?:\/\/|www\.)\S+$|^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i;
  const detect = (raw) => {
    const value = raw.trim();
    if (!value) return null;
    if (SOCIAL.test(value)) return "social";
    if (URL_RE.test(value)) return "url";
    const digits = value.replace(/[\s.\-]/g, "");
    if (/^(\+84|84|0)[35789]\d{8}$/.test(digits)) return "phone";
    if (/^\d{6,19}$/.test(digits)) return "bank";
    return "unknown";
  };

  const timeAgo = (iso) => {
    const hours = (Date.now() - new Date(iso).getTime()) / 36e5;
    if (!Number.isFinite(hours)) return "";
    if (hours < 1) return "Vừa xong";
    if (hours < 24) return `${Math.floor(hours)} giờ trước`;
    const days = Math.floor(hours / 24);
    return days < 30
      ? `${days} ngày trước`
      : `${Math.floor(days / 30)} tháng trước`;
  };

  const cardHTML = (w) => `<article class="home-card">
    <div class="home-card-top"><span class="home-badge home-badge--${VERIFY[w.verification] ? esc(w.verification) : "none"}">${VERIFY[w.verification] || VERIFY.none}</span><span class="home-type">${TYPE_TAG[w.targetType] || ""}</span><time class="home-time">${timeAgo(w.createdAt)}</time></div>
    <h3 class="home-value">${esc(w.targetValue)}</h3>
    <p class="home-sub">${esc(w.categoryName || "Cảnh báo")}</p>
    <p class="home-summary">${esc(w.summary)}</p>
    <div class="home-foot"><span>${Number(w.reportCount)} báo cáo</span><a class="home-link" href="${w.id ? `warning/warning-detail.html?id=${encodeURIComponent(w.id)}` : "warning/warning-list.html"}">${w.id ? "Chi tiết" : "Xem cảnh báo"}</a></div></article>`;

  const countUp = (el, target) => {
    const format = new Intl.NumberFormat("vi-VN");
    if (reduceMotion()) {
      el.textContent = format.format(target);
      return;
    }
    let start = null;
    requestAnimationFrame(function step(ts) {
      start = start ?? ts;
      const p = Math.min((ts - start) / 900, 1);
      el.textContent = format.format(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) requestAnimationFrame(step);
    });
  };
  const loadStats = async () => {
    try {
      const { data } = await SafeCheck.api("/home/stats");
      document.querySelectorAll("[data-stat]").forEach((el) => {
        const value = Number(data[el.dataset.stat]);
        if (Number.isFinite(value)) countUp(el, value);
      });
    } catch (_error) {
     
    }
  };

  const list = $("#alertList"),
    tabs = [...document.querySelectorAll(".home-tab")],
    cache = {};
  let latestRequest = 0;
  const notice = (node, html, cls = "") => {
    node.innerHTML = `<div class="home-empty ${cls}" role="status">${html}</div>`;
  };
  const renderTab = async (tab) => {
    const mine = ++latestRequest;
    list.setAttribute("aria-labelledby", `tab-${tab}`);
    if (!cache[tab]) {
      notice(list, "Đang tải cảnh báo…");
      try {
        cache[tab] = (
          await SafeCheck.api(`/home/warnings?sort=${tab}&limit=6`)
        ).data;
      } catch (error) {
        if (mine === latestRequest)
          notice(list, esc(error.message), "home-empty--err");
        return;
      }
    }
    if (mine !== latestRequest) return;
    if (cache[tab].length) list.innerHTML = cache[tab].map(cardHTML).join("");
    else notice(list, "Chưa có cảnh báo nào được kiểm duyệt.");
  };
  const selectTab = (tabEl) => {
    tabs.forEach((t) => {
      t.setAttribute("aria-selected", t === tabEl);
      t.tabIndex = t === tabEl ? 0 : -1;
    });
    renderTab(tabEl.dataset.tab);
  };
  tabs.forEach((tabEl, index) => {
    tabEl.addEventListener("click", () => selectTab(tabEl));
    tabEl.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      const next =
        tabs[
          (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) %
            tabs.length
        ];
      next.focus();
      selectTab(next);
    });
  });

  const form = $("#lookupForm"),
    input = $("#lookupInput"),
    hint = $("#lookupDetect"),
    panel = $("#lookupResult");
  const BAD_INPUT =
    "Chưa nhận diện được. Hãy nhập số tài khoản (6–19 số), số điện thoại, website hoặc link Facebook/Zalo.";
  const setHint = (el, text, state = "") => {
    el.className = `home-detect ${state}`.trim();
    el.textContent = text;
  };
  const showDetect = (el, raw) => {
    const type = detect(raw),
      known = type && type !== "unknown";
    setHint(
      el,
      known ? `Đã nhận diện: ${TYPE_NAME[type]}` : "",
      known ? "ok" : "",
    );
  };
  const resultHTML = (data, value) => {
    if (data.warnings.length) {
      return `<div class="home-head"><div><h2>Tìm thấy ${data.matched} cảnh báo liên quan</h2><p class="muted">Kết quả cho “${esc(value)}” (${TYPE_NAME[data.type]})</p></div></div><div class="home-grid">${data.warnings.map(cardHTML).join("")}</div>`;
    }
    const waiting = data.pending > 0;
    return `<div class="home-result-box"><span class="home-badge home-badge--${waiting ? "verifying" : "none"}">${waiting ? "Đang xác minh" : "Chưa có cảnh báo"}</span>
      <h2>${waiting ? `Có ${data.pending} báo cáo đang chờ kiểm duyệt về “${esc(value)}”` : `Chưa có báo cáo nào về “${esc(value)}”`}</h2>
      <p>${waiting ? "Đối tượng này chưa được xác nhận nhưng đã có người báo cáo. Hãy thận trọng và xác minh thêm trước khi chuyển tiền." : "Chưa có cảnh báo không có nghĩa là an toàn. Hãy xác minh thêm trước khi chuyển tiền, và gửi báo cáo nếu bạn thấy dấu hiệu bất thường."}</p>
      <a class="button" href="report/report.html">Gửi báo cáo</a></div>`;
  };

  input.addEventListener("input", () => showDetect(hint, input.value));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = input.value.trim(),
      type = detect(value);
    if (!type || type === "unknown") {
      setHint(hint, BAD_INPUT, "err");
      input.focus();
      return;
    }
    const button = form.querySelector("button");
    button.disabled = true;
    panel.hidden = false;
    notice(panel, "Đang tra cứu…");
    try {
      const { data } = await SafeCheck.api("/home/lookups", {
        method: "POST",
        body: JSON.stringify({ value }),
      });
      panel.innerHTML = resultHTML(data, value);
      loadStats(); 
    } catch (error) {
      notice(panel, esc(error.message), "home-empty--err");
    } finally {
      button.disabled = false;
      panel.scrollIntoView({
        behavior: reduceMotion() ? "auto" : "smooth",
        block: "nearest",
      });
    }
  });

  const menu = $("#siteMenu"),
    overlay = $("#menuOverlay"),
    toggle = $("#menuToggle");
  const setMenu = (open) => {
    menu.classList.toggle("open", open);
    overlay.hidden = !open;
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "Đóng menu" : "Mở menu");
    document.body.style.overflow = open ? "hidden" : "";
    if (open) $("#menuClose").focus();
    else toggle.focus({ preventScroll: true });
  };
  toggle.addEventListener("click", () =>
    setMenu(!menu.classList.contains("open")),
  );
  $("#menuClose").addEventListener("click", () => setMenu(false));
  overlay.addEventListener("click", () => setMenu(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.classList.contains("open"))
      setMenu(false);
  });
  menu.addEventListener("keydown", (event) => {
    // giữ Tab trong menu khi đang mở
    if (event.key !== "Tab") return;
    const items = [...menu.querySelectorAll("a[href], button, input")];
    const first = items[0],
      last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  loadStats();
  renderTab("latest");
})();
