JavaScript
const TIERS = {
  BRONZE: { name: "BRONZE", rate: 0.02, minSpend: "신규 ~ 15만원 미만", desc: "결제 금액의 2% 포인트 적립 및 기본 다운로드 서버 지원" },
  SILVER: { name: "SILVER", rate: 0.04, minSpend: "누적 15만원 이상", desc: "결제 금액의 4% 포인트 적립 + 주말 추가 1,000P 쿠폰" },
  GOLD:   { name: "GOLD",   rate: 0.07, minSpend: "누적 40만원 이상", desc: "결제 금액의 7% 포인트 적립 + 신작 사전 다운로드 우선권" },
  VIP:    { name: "VIP",    rate: 0.10, minSpend: "누적 80만원 이상", desc: "결제 금액의 10% 최고 적립 + 전용 기가비트 고속 다운로드" }
};

// Only the 6 user-provided games
const GAMES = [
  { id: 1, title: "Grand Theft Auto VI", genre: "오픈월드 액션", platforms: ["PS5", "XBOX"], price: 89800, size: "148.5 GB", img: "img/card_gta6.jpg" },
  { id: 2, title: "God of War: Laufey", genre: "신화 액션 RPG", platforms: ["PS5"], price: 79800, size: "94.2 GB", img: "img/god_of_war_laufey.jpg" },
  { id: 3, title: "Ghost of Yotei", genre: "사무라이 어드벤처", platforms: ["PS5"], price: 79800, size: "86.0 GB", img: "img/card_ghost_yotei.jpg" },
  { id: 4, title: "Forza Horizon 6", genre: "오픈월드 레이싱", platforms: ["XBOX"], price: 74800, size: "112.4 GB", img: "img/forhorizon.jpg" },
  { id: 5, title: "Marvel's Spider-Man 2", genre: "히어로 액션", platforms: ["PS5"], price: 74800, size: "82.1 GB", img: "img/spiderman2.jpg" },
  { id: 6, title: "Elden Ring", genre: "다크 판타지 RPG", platforms: ["PS5", "XBOX"], price: 69800, size: "74.8 GB", img: "img/elden_ring.jpg" }
];

let state = {
  user: {
    name: "게이머_박상현",
    email: "sanghyun@azurenex.kr",
    tier: "GOLD",
    points: 12500,
    totalSpent: 420000
  },
  cart: [],
  library: [
    {
      id: 3,
      title: "Ghost of Yotei",
      platform: "PS5",
      key: "AZNX-YOTEI-8842-PS5X",
      size: "86.0 GB",
      purchasedAt: "방금 전 지급됨"
    }
  ],
  currentFilter: "ALL"
};

// Hero Slider Logic
let currentSlide = 0;
const slides = document.querySelectorAll(".slide");
const dotsContainer = document.getElementById("sliderDots");

slides.forEach((_, idx) => {
  const dot = document.createElement("button");
  dot.className = "dot" + (idx === 0 ? " active" : "");
  dot.onclick = () => goToSlide(idx);
  dotsContainer.appendChild(dot);
});

function goToSlide(index) {
  slides[currentSlide].classList.remove("active");
  dotsContainer.children[currentSlide].classList.remove("active");
  currentSlide = (index + slides.length) % slides.length;
  slides[currentSlide].classList.add("active");
  dotsContainer.children[currentSlide].classList.add("active");
}

function moveSlide(step) {
  goToSlide(currentSlide + step);
}

setInterval(() => moveSlide(1), 5000);

// Render Tiers
function renderTiers() {
  const grid = document.getElementById("tierGrid");
  grid.innerHTML = Object.values(TIERS).map(t => {
    const isCurrent = state.user.tier === t.name;
    return `
      <div class="tier-card ${isCurrent ? 'current-tier' : ''}">
        <span class="tier-badge tier-${t.name}">${t.name}</span>
        ${isCurrent ? '<span style="float:right; font-size:11px; color:var(--lime); font-weight:800;">● 현재 내 등급</span>' : ''}
        <h3><span>적립률</span> <span class="tier-rate">${Math.round(t.rate * 100)}%</span></h3>
        <strong style="font-size:13px; color:#fff;">조건: ${t.minSpend}</strong>
        <p>${t.desc}</p>
      </div>
    `;
  }).join("");
}

// Render Game Store
function filterGames(platform, btn) {
  state.currentFilter = platform;
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderGames();
}

function renderGames() {
  const keyword = document.getElementById("searchInput").value.trim().toLowerCase();
  const grid = document.getElementById("gameGrid");
  const rate = TIERS[state.user.tier].rate;

  const filtered = GAMES.filter(g => {
    const matchPlatform = state.currentFilter === "ALL" || g.platforms.includes(state.currentFilter);
    const matchQuery = g.title.toLowerCase().includes(keyword) || g.genre.toLowerCase().includes(keyword);
    return matchPlatform && matchQuery;
  });

  grid.innerHTML = filtered.map(g => {
    const earn = Math.floor(g.price * rate);
    const owned = state.library.some(item => item.id === g.id);
    return `
      <article class="game-card">
        <div class="card-thumb">
          <img src="${g.img}" alt="${g.title}" />
          <div class="platform-badges">
            ${g.platforms.map(p => `<span class="p-badge p-${p}">${p}</span>`).join("")}
          </div>
          <span class="instant-tag">⚡ 즉시 다운로드 (${g.size})</span>
        </div>
        <div class="card-body">
          <div>
            <div class="card-genre">${g.genre}</div>
            <h3 class="card-title">${g.title}</h3>
            <div class="card-meta">디지털 에디션 • 결제 후 1초 내 키 발급</div>
          </div>
          <div class="card-footer">
            <div class="price-box">
              <span class="price">₩${g.price.toLocaleString()}</span>
              <span class="earn-pt">+${earn.toLocaleString()}P (${state.user.tier})</span>
            </div>
            ${owned
              ? `<button class="btn btn-outline" onclick="scrollToLibrary()">보유중 • 플레이</button>`
              : `<div style="display:flex; gap:6px;">
                  <button class="btn btn-azure" onclick="addToCart(${g.id})">담기</button>
                  <button class="btn btn-lime" onclick="quickBuy(${g.id})">즉시결제</button>
                </div>`
            }
          </div>
        </div>
      </article>
    `;
  }).join("");
}

// Cart & Checkout
function addToCart(gameId) {
  if (state.library.some(item => item.id === gameId)) {
    showToast("이미 라이브러리에 보유 중인 게임입니다!");
    return;
  }
  if (!state.cart.includes(gameId)) {
    state.cart.push(gameId);
    updateHeader();
    showToast("장바구니에 게임이 담겼습니다.");
  } else {
    showToast("이미 장바구니에 담긴 타이틀입니다.");
  }
}

function quickBuy(gameId) {
  if (state.library.some(item => item.id === gameId)) {
    scrollToLibrary();
    showToast("이미 보유 중인 타이틀입니다. 바로 다운로드하세요!");
    return;
  }
  if (!state.cart.includes(gameId)) {
    state.cart.push(gameId);
  }
  updateHeader();
  openCartModal();
}

function removeFromCart(gameId) {
  state.cart = state.cart.filter(id => id !== gameId);
  updateHeader();
  renderCartModal();
}

function openCartModal() {
  document.getElementById("usePointsInput").value = 0;
  renderCartModal();
  document.getElementById("cartModal").classList.add("open");
}

function renderCartModal() {
  const container = document.getElementById("cartItemsContainer");
  document.getElementById("modalAvailPoints").textContent = state.user.points.toLocaleString();

  if (state.cart.length === 0) {
    container.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px 0;">장바구니가 비어 있습니다. 스토어에서 게임을 선택해주세요.</p>`;
  } else {
    container.innerHTML = state.cart.map(id => {
      const g = GAMES.find(item => item.id === id);
      return `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; background:var(--bg-deep); border-radius:8px; margin-bottom:8px;">
          <div>
            <strong style="font-size:14px;">${g.title}</strong>
            <div style="font-size:12px; color:var(--text-muted);">${g.platforms.join(" / ")} • ${g.size}</div>
          </div>
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="font-weight:800;">₩${g.price.toLocaleString()}</span>
            <button style="background:transparent; color:#F87171; font-weight:800;" onclick="removeFromCart(${g.id})">삭제</button>
          </div>
        </div>
      `;
    }).join("");
  }
  updateCheckoutSummary();
}

function useAllPoints() {
  const subtotal = state.cart.reduce((sum, id) => sum + GAMES.find(g => g.id === id).price, 0);
  const maxUsable = Math.min(state.user.points, subtotal);
  document.getElementById("usePointsInput").value = maxUsable;
  updateCheckoutSummary();
}

function updateCheckoutSummary() {
  const subtotal = state.cart.reduce((sum, id) => sum + GAMES.find(g => g.id === id).price, 0);
  let usedPts = parseInt(document.getElementById("usePointsInput").value || "0", 10);
  if (isNaN(usedPts) || usedPts < 0) usedPts = 0;
  if (usedPts > state.user.points) usedPts = state.user.points;
  if (usedPts > subtotal) usedPts = subtotal;

  const finalAmount = subtotal - usedPts;
  const tierObj = TIERS[state.user.tier];
  const earnedPts = Math.floor(finalAmount * tierObj.rate);

  document.getElementById("sumSubtotal").textContent = "₩" + subtotal.toLocaleString();
  document.getElementById("sumDiscount").textContent = "-₩" + usedPts.toLocaleString();
  document.getElementById("sumTierLabel").textContent = `${tierObj.name} ${Math.round(tierObj.rate * 100)}%`;
  document.getElementById("sumEarnPoints").textContent = `+${earnedPts.toLocaleString()} P`;
  document.getElementById("sumFinal").textContent = "₩" + finalAmount.toLocaleString();
}

function processCheckout() {
  if (state.cart.length === 0) {
    showToast("결제할 게임을 먼저 담아주세요.");
    return;
  }
  const subtotal = state.cart.reduce((sum, id) => sum + GAMES.find(g => g.id === id).price, 0);
  const usedPts = Math.min(state.user.points, subtotal, Math.max(0, parseInt(document.getElementById("usePointsInput").value || "0", 10)));
  const finalAmount = subtotal - usedPts;
  const earnedPts = Math.floor(finalAmount * TIERS[state.user.tier].rate);

  state.user.points = state.user.points - usedPts + earnedPts;
  state.user.totalSpent += finalAmount;
  if (state.user.totalSpent >= 800000) state.user.tier = "VIP";
  else if (state.user.totalSpent >= 400000) state.user.tier = "GOLD";
  else if (state.user.totalSpent >= 150000) state.user.tier = "SILVER";

  state.cart.forEach(id => {
    const g = GAMES.find(item => item.id === id);
    const randomCode = "AZNX-" + Math.random().toString(36).substring(2, 6).toUpperCase() + "-" + Math.floor(1000 + Math.random() * 9000);
    state.library.unshift({
      id: g.id,
      title: g.title,
      platform: g.platforms.join(" / "),
      key: randomCode,
      size: g.size,
      purchasedAt: "방금 결제 완료"
    });
  });

  state.cart = [];
  closeModal("cartModal");
  updateHeader();
  renderTiers();
  renderGames();
  renderLibrary();
  scrollToLibrary();
  showToast(`결제 완료! +${earnedPts.toLocaleString()}P 적립 & 즉시 다운로드 활성화!`);
}

// Library & Instant Download Simulation
function renderLibrary() {
  const list = document.getElementById("libraryList");
  list.innerHTML = state.library.map((item, idx) => `
    <div class="lib-item">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong>${item.title}</strong>
        <span style="font-size:11px; color:var(--lime); font-weight:800;">● ${item.purchasedAt}</span>
      </div>
      <div style="font-size:12px; color:var(--text-muted);">${item.platform} • 용량 ${item.size}</div>
      <div class="key-box">
        <span>KEY: ${item.key}</span>
        <button style="background:transparent; color:#fff; font-size:11px; text-decoration:underline;" onclick="copyKey('${item.key}')">복사</button>
      </div>
      <div class="progress-wrap" id="progWrap-${idx}">
        <div class="progress-bar" id="progBar-${idx}"></div>
      </div>
      <button class="btn btn-azure" id="dlBtn-${idx}" onclick="startInstantDownload(${idx}, '${item.title}')">
        ⬇ 즉시 다운로드 및 런처 실행
      </button>
    </div>
  `).join("");
}

function startInstantDownload(idx, title) {
  const wrap = document.getElementById(`progWrap-${idx}`);
  const bar = document.getElementById(`progBar-${idx}`);
  const btn = document.getElementById(`dlBtn-${idx}`);
  wrap.style.display = "block";
  btn.disabled = true;
  btn.textContent = "초고속 CDN 서버 연결 중...";

  let pct = 0;
  const timer = setInterval(() => {
    pct += 20;
    bar.style.width = pct + "%";
    btn.textContent = `다운로드 중... ${pct}% (1.2 Gbps)`;
    if (pct >= 100) {
      clearInterval(timer);
      btn.className = "btn btn-lime";
      btn.textContent = "▶ 설치 완료 — 지금 바로 플레이";
      btn.disabled = false;
      showToast(`[${title}] 설치가 완료되어 즉시 실행할 수 있습니다!`);
    }
  }, 280);
}

function copyKey(key) {
  navigator.clipboard?.writeText(key);
  showToast(`디지털 리딤 코드(${key})가 클립보드에 복사되었습니다.`);
}

// Auth Modal
function openAuthModal() {
  document.getElementById("authModal").classList.add("open");
}

function registerMember() {
  const nick = document.getElementById("inputNickname").value.trim() || "신규게이머";
  const tier = document.getElementById("inputTier").value;
  state.user.name = nick;
  state.user.tier = tier;
  state.user.points += 5000;
  closeModal("authModal");
  updateHeader();
  renderTiers();
  renderGames();
  showToast(`${nick}님 환영합니다! 가입 축하 5,000P가 지급되었습니다.`);
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

function updateHeader() {
  const badge = document.getElementById("navTierBadge");
  badge.className = "tier-badge tier-" + state.user.tier;
  badge.textContent = state.user.tier;
  document.getElementById("navUserName").textContent = state.user.name;
  document.getElementById("navPoints").textContent = state.user.points.toLocaleString();
  document.getElementById("cartCount").textContent = state.cart.length;
  document.getElementById("libCountNav").textContent = state.library.length;
}

function scrollToLibrary() {
  document.getElementById("library").scrollIntoView({ behavior: "smooth" });
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 3200);
}

// Initialize
updateHeader();
renderTiers();
renderGames();
renderLibrary();
