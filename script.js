const TIERS = {
  BRONZE: { name: "BRONZE", rate: 0.02, minSpend: "신규 ~ 15만원 미만", desc: "결제 금액의 2% 포인트 적립 및 기본 다운로드 서버 지원" },
  SILVER: { name: "SILVER", rate: 0.04, minSpend: "누적 15만원 이상", desc: "결제 금액의 4% 포인트 적립 + 주말 추가 1,000P 쿠폰" },
  GOLD:   { name: "GOLD",   rate: 0.07, minSpend: "누적 40만원 이상", desc: "결제 금액의 7% 포인트 적립 + 신작 사전 다운로드 우선권" },
  VIP:    { name: "VIP",    rate: 0.10, minSpend: "누적 80만원 이상", desc: "결제 금액의 10% 최고 적립 + 전용 기가비트 고속 다운로드" }
};

const DEFAULT_PRODUCT_IMAGE = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" fill="#0E172A"/>
    <rect x="20" y="20" width="560" height="360" rx="16" fill="none" stroke="#007FFF" stroke-width="3" stroke-dasharray="10 8"/>
    <text x="300" y="190" fill="#A3FF12" font-family="sans-serif" font-size="26" font-weight="bold" text-anchor="middle">AZURENEX</text>
    <text x="300" y="228" fill="#94A8C7" font-family="sans-serif" font-size="16" text-anchor="middle">이미지 준비 중</text>
  </svg>`
);

function resolveProductImage(imageUrl) {
  if (!imageUrl || !String(imageUrl).trim()) {
    return DEFAULT_PRODUCT_IMAGE;
  }
  const trimmed = String(imageUrl).trim();
  if (/^(https?:\/\/|data:|img\/)/i.test(trimmed)) {
    return trimmed;
  }
  return `img/${trimmed}`;
}

function formatDisplayGrade(dbGrade) {
  if (!dbGrade || dbGrade === "WELCOME") return "BRONZE";
  return TIERS[dbGrade] ? dbGrade : "BRONZE";
}

let state = {
  sessionUser: null,
  profile: null,
  products: [],
  productMap: {},
  cart: [], // shop_products 의 id 목록 (같은 상품이 여러 번 담길 수 있음)
  library: [
    {
      id: 3,
      title: "Ghost of Yotei",
      platform: "PS5",
      key: "AZNX-YOTEI-8842-PS5X",
      purchasedAt: "방금 전 지급됨"
    }
  ],
  currentCategory: "ALL",
  searchKeyword: ""
};

// ==========================================
// 1. Supabase shop_products 상품 조회
// ==========================================
let searchDebounceTimer = null;

function handleSearchInput() {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    state.searchKeyword = document.getElementById("searchInput").value.trim();
    loadProducts();
  }, 220);
}

function filterByCategory(category, btn) {
  state.currentCategory = category;
  document.querySelectorAll("#categoryTabs .tab-btn").forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
  loadProducts();
}

async function loadProducts() {
  const grid = document.getElementById("gameGrid");
  grid.innerHTML = `<div class="grid-status-msg">불러오는 중</div>`;

  let query = db
    .from("shop_products")
    .select("id, name, category, price, stock, image_url, is_active, created_at")
    .eq("is_active", true)
    .order("id", { ascending: true });

  if (state.currentCategory && state.currentCategory !== "ALL") {
    query = query.eq("category", state.currentCategory);
  }

  if (state.searchKeyword) {
    query = query.ilike("name", `%${state.searchKeyword}%`);
  }

  const { data, error } = await query;

  if (error) {
    console.error("상품 목록 조회 오류:", error.message);
    grid.innerHTML = `<div class="grid-status-msg">상품을 불러오지 못했습니다: ${escapeHtml(error.message)}</div>`;
    return;
  }

  state.products = data || [];
  state.products.forEach(item => {
    state.productMap[item.id] = item;
  });

  if (state.currentCategory === "ALL" && !state.searchKeyword) {
    document.getElementById("storeCountNav").textContent = state.products.length;
  }

  renderGames();
}

function renderGames() {
  const grid = document.getElementById("gameGrid");

  if (!state.products || state.products.length === 0) {
    grid.innerHTML = `<div class="grid-status-msg">상품이 없습니다</div>`;
    return;
  }

  const currentTier = getCurrentDisplayTier();
  const rate = TIERS[currentTier].rate;

  grid.innerHTML = state.products.map(p => {
    const price = Number(p.price || 0);
    const stock = Number(p.stock ?? 0);
    const isSoldOut = stock <= 0;
    const earn = Math.floor(price * rate);
    const owned = state.library.some(item => item.id === p.id);
    const imgSrc = resolveProductImage(p.image_url);
    const isXbox = (p.category || "").toUpperCase().includes("XBOX") && !(p.category || "").toUpperCase().includes("PS5");

    return `
      <article class="game-card">
        <div class="card-thumb" onclick="openProductDetail(${p.id})">
          <img src="${imgSrc}" alt="${escapeHtml(p.name)}" onerror="this.onerror=null; this.src='${DEFAULT_PRODUCT_IMAGE}';" />
          <div class="platform-badges">
            <span class="p-badge ${isXbox ? 'p-XBOX' : ''}">${escapeHtml(p.category || "DIGITAL")}</span>
          </div>
          ${isSoldOut
            ? `<span class="soldout-tag">품절</span>`
            : `<span class="instant-tag">⚡ 즉시 다운로드 • 재고 ${stock}개</span>`
          }
        </div>
        <div class="card-body">
          <div>
            <div class="card-genre">${escapeHtml(p.category || "디지털 타이틀")}</div>
            <h3 class="card-title" onclick="openProductDetail(${p.id})">${escapeHtml(p.name)}</h3>
            <div class="card-meta">
              ${isSoldOut ? "현재 품절된 상품입니다" : `디지털 에디션 • 재고 ${stock}개 보유`}
            </div>
          </div>
          <div class="card-footer">
            <div class="price-box">
              <span class="price">₩${price.toLocaleString()}</span>
              <span class="earn-pt">적립 예정 ${earn.toLocaleString()}P (${currentTier})</span>
            </div>
            ${owned
              ? `<button class="btn btn-outline" onclick="scrollToLibrary()">보유중 • 플레이</button>`
              : isSoldOut
                ? `<button class="btn btn-outline" disabled>품절</button>`
                : `<div style="display:flex; gap:6px;">
                    <button class="btn btn-outline" onclick="openProductDetail(${p.id})">상세</button>
                    <button class="btn btn-azure" onclick="addToCart(${p.id})">담기</button>
                    <button class="btn btn-lime" onclick="quickBuy(${p.id})">즉시결제</button>
                  </div>`
            }
          </div>
        </div>
      </article>
    `;
  }).join("");
}

async function openProductDetail(productId) {
  const modal = document.getElementById("productDetailModal");
  const body = document.getElementById("productDetailBody");
  body.innerHTML = `<p style="text-align:center; color:var(--text-muted); padding:32px 0;">불러오는 중</p>`;
  modal.classList.add("open");

  const { data, error } = await db
    .from("shop_products")
    .select("id, name, category, price, stock, image_url, is_active, created_at")
    .eq("id", productId)
    .maybeSingle();

  if (error || !data) {
    body.innerHTML = `<p style="text-align:center; color:var(--text-muted); padding:32px 0;">상품이 없습니다</p>`;
    return;
  }

  state.productMap[data.id] = data;

  const price = Number(data.price || 0);
  const stock = Number(data.stock ?? 0);
  const isSoldOut = stock <= 0;
  const currentTier = getCurrentDisplayTier();
  const earn = Math.floor(price * TIERS[currentTier].rate);
  const imgSrc = resolveProductImage(data.image_url);

  body.innerHTML = `
    <img class="detail-thumb" src="${imgSrc}" alt="${escapeHtml(data.name)}" onerror="this.onerror=null; this.src='${DEFAULT_PRODUCT_IMAGE}';" />
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <span class="p-badge">${escapeHtml(data.category || "DIGITAL")}</span>
      <span style="font-size:13px; font-weight:800; color:${isSoldOut ? '#FCA5A5' : 'var(--lime)'};">
        ${isSoldOut ? "품절 (재고 0개)" : `판매중 (재고 ${stock}개)`}
      </span>
    </div>
    <h3 style="font-size:24px; font-weight:800; margin-bottom:10px;">${escapeHtml(data.name)}</h3>
    <div style="background:var(--bg-deep); border:1px solid var(--border-line); border-radius:10px; padding:14px; margin-bottom:18px;">
      <div class="summary-row" style="margin:0 0 6px;">
        <span style="color:var(--text-muted);">판매 가격</span>
        <strong style="font-size:20px; color:#fff;">₩${price.toLocaleString()}</strong>
      </div>
      <div class="summary-row" style="margin:0;">
        <span style="color:var(--text-muted);">혜택 안내 (${currentTier})</span>
        <strong style="color:var(--lime);">적립 예정 ${earn.toLocaleString()}P</strong>
      </div>
    </div>
    <div style="display:flex; gap:10px;">
      <button class="btn btn-azure" style="flex:1; padding:12px;" ${isSoldOut ? "disabled" : ""} onclick="addToCart(${data.id}); closeModal('productDetailModal');">
        ${isSoldOut ? "품절" : "장바구니 담기"}
      </button>
      <button class="btn btn-lime" style="flex:1; padding:12px;" ${isSoldOut ? "disabled" : ""} onclick="closeModal('productDetailModal'); quickBuy(${data.id});">
        ${isSoldOut ? "품절" : "⚡ 즉시 결제"}
      </button>
    </div>
  `;
}

// ==========================================
// 2. 장바구니 & 중복 상품 수량 합산 · Supabase 주문 저장
// ==========================================
async function ensureProductCached(productId) {
  if (state.productMap[productId]) return state.productMap[productId];
  const { data } = await db
    .from("shop_products")
    .select("id, name, category, price, stock, image_url, is_active, created_at")
    .eq("id", productId)
    .maybeSingle();
  if (data) {
    state.productMap[data.id] = data;
  }
  return data || null;
}

// 장바구니(id 배열)를 같은 product_id 기준으로 수량(qty) 합산
function getAggregatedCartItems() {
  const groupedMap = new Map();
  for (const id of state.cart) {
    const product = state.productMap[id];
    if (!product) continue;
    if (groupedMap.has(id)) {
      groupedMap.get(id).qty += 1;
    } else {
      groupedMap.set(id, {
        product_id: Number(product.id),
        name: product.name,
        category: product.category || "",
        qty: 1,
        unit_price: Number(product.price || 0)
      });
    }
  }
  return Array.from(groupedMap.values());
}

function calculateCartTotal(items) {
  return items.reduce((sum, item) => sum + item.qty * item.unit_price, 0);
}

async function addToCart(productId) {
  const product = await ensureProductCached(productId);
  if (!product) {
    showToast("상품 정보를 찾을 수 없습니다.");
    return;
  }
  if (Number(product.stock ?? 0) <= 0) {
    showToast("품절된 상품은 장바구니에 담을 수 없습니다.");
    return;
  }
  state.cart.push(Number(productId));
  updateHeader();
  const count = state.cart.filter(id => id === Number(productId)).length;
  showToast(`장바구니에 담겼습니다. (${product.name} · ${count}개)`);
}

async function quickBuy(productId) {
  const product = await ensureProductCached(productId);
  if (!product) {
    showToast("상품 정보를 찾을 수 없습니다.");
    return;
  }
  if (Number(product.stock ?? 0) <= 0) {
    showToast("품절된 상품입니다.");
    return;
  }
  if (!state.cart.includes(Number(productId))) {
    state.cart.push(Number(productId));
  }
  updateHeader();
  openCartModal();
}

function changeCartItemQty(productId, delta) {
  const pid = Number(productId);
  if (delta > 0) {
    state.cart.push(pid);
  } else {
    const idx = state.cart.indexOf(pid);
    if (idx !== -1) state.cart.splice(idx, 1);
  }
  updateHeader();
  renderCartModal();
}

function removeAllOfProductFromCart(productId) {
  const pid = Number(productId);
  state.cart = state.cart.filter(id => id !== pid);
  updateHeader();
  renderCartModal();
}

function showCheckoutError(msg) {
  const box = document.getElementById("checkoutErrorBox");
  if (!msg) {
    box.style.display = "none";
    box.textContent = "";
    return;
  }
  box.textContent = msg;
  box.style.display = "block";
}

async function openCartModal() {
  showCheckoutError("");
  for (const id of state.cart) {
    await ensureProductCached(id);
  }
  renderCartModal();
  document.getElementById("cartModal").classList.add("open");
}

function renderCartModal() {
  const container = document.getElementById("cartItemsContainer");
  const items = getAggregatedCartItems();

  if (items.length === 0) {
    container.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px 0;">장바구니가 비어 있습니다. 스토어에서 게임을 선택해주세요.</p>`;
  } else {
    container.innerHTML = items.map(item => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; background:var(--bg-deep); border-radius:8px; margin-bottom:8px; gap:10px;">
        <div>
          <strong style="font-size:14px;">${escapeHtml(item.name)}</strong>
          <div style="font-size:12px; color:var(--text-muted);">
            단가 ₩${item.unit_price.toLocaleString()} × ${item.qty}개
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <button type="button" class="btn btn-outline" style="padding:3px 8px;" onclick="changeCartItemQty(${item.product_id}, -1)">-</button>
          <span style="font-weight:800; min-width:20px; text-align:center;">${item.qty}</span>
          <button type="button" class="btn btn-outline" style="padding:3px 8px;" onclick="changeCartItemQty(${item.product_id}, 1)">+</button>
          <span style="font-weight:800; margin-left:6px;">₩${(item.qty * item.unit_price).toLocaleString()}</span>
          <button type="button" style="background:transparent; color:#F87171; font-weight:800; margin-left:4px;" onclick="removeAllOfProductFromCart(${item.product_id})">삭제</button>
        </div>
      </div>
    `).join("");
  }
  updateCheckoutSummary();
}

function updateCheckoutSummary() {
  const items = getAggregatedCartItems();
  const total = calculateCartTotal(items);
  const tierObj = TIERS[getCurrentDisplayTier()];
  const earnedPts = Math.floor(total * tierObj.rate);

  document.getElementById("sumSubtotal").textContent = "₩" + total.toLocaleString();
  document.getElementById("sumTierLabel").textContent = `${tierObj.name} ${Math.round(tierObj.rate * 100)}%`;
  document.getElementById("sumEarnPoints").textContent = `적립 예정 ${earnedPts.toLocaleString()}P`;
  document.getElementById("sumFinal").textContent = "₩" + total.toLocaleString();
}

// 체험 결제하기 -> shop_orders(1건) + shop_order_items(N건) 저장
async function processCheckout() {
  showCheckoutError("");

  // ① 로그인 여부 먼저 확인하고, 안 했으면 로그인 화면으로 이동
  const { data: { session } } = await db.auth.getSession();
  if (!session || !session.user) {
    closeModal("cartModal");
    showToast("결제를 진행하려면 먼저 로그인해 주세요.");
    openAuthModal("login");
    return;
  }
  state.sessionUser = session.user;

  if (state.cart.length === 0) {
    showCheckoutError("장바구니가 비어 있습니다. 상품을 먼저 담아주세요.");
    return;
  }

  for (const id of state.cart) {
    await ensureProductCached(id);
  }

  // 장바구니에 같은 상품이 여러 번 담겨 있으면 수량(qty)을 합쳐 한 줄로 정리
  const aggregatedItems = getAggregatedCartItems();
  if (aggregatedItems.length === 0) {
    showCheckoutError("유효한 상품 정보를 불러오지 못했습니다.");
    return;
  }

  // total 은 수량 × 단가를 모두 더한 값으로 계산
  const total = calculateCartTotal(aggregatedItems);
  const earnPts = Math.floor(total * TIERS[getCurrentDisplayTier()].rate);

  const btn = document.getElementById("checkoutSubmitBtn");
  btn.disabled = true;
  btn.textContent = "주문 저장 중...";

  try {
    // ② shop_orders 에 { total } 한 줄 삽입 (user_id, status 는 DB 기본값 사용)
    const { data: orderData, error: orderError } = await db
      .from("shop_orders")
      .insert({ total })
      .select()
      .single();

    if (orderError || !orderData) {
      throw new Error(orderError?.message || "주문 생성에 실패했습니다.");
    }

    const orderId = orderData.id;

    // ③ 받은 orderId 로 shop_order_items 에 한꺼번에 삽입
    const orderItemsPayload = aggregatedItems.map(item => ({
      order_id: orderId,
      product_id: item.product_id,
      qty: item.qty,
      unit_price: item.unit_price
    }));

    const { error: itemsError } = await db
      .from("shop_order_items")
      .insert(orderItemsPayload);

    if (itemsError) {
      throw new Error(itemsError.message || "주문 상세 저장에 실패했습니다.");
    }

    // ④ 두 번 모두 성공 시 라이브러리 반영, 장바구니 비우기, 주문 완료 화면 표시
    aggregatedItems.forEach(item => {
      const randomCode = "AZNX-" + Math.random().toString(36).substring(2, 6).toUpperCase() + "-" + Math.floor(1000 + Math.random() * 9000);
      state.library.unshift({
        id: item.product_id,
        title: item.name,
        platform: item.category || "DIGITAL",
        key: randomCode,
        purchasedAt: `주문 #${orderId} 완료`
      });
    });

    state.cart = [];
    updateHeader();
    renderGames();
    renderLibrary();
    closeModal("cartModal");

    document.getElementById("doneOrderId").textContent = `#${orderId}`;
    document.getElementById("doneOrderTotal").textContent = `₩${Number(orderData.total ?? total).toLocaleString()}`;
    document.getElementById("doneOrderEarn").textContent = `적립 예정 ${earnPts.toLocaleString()}P`;
    document.getElementById("orderCompleteModal").classList.add("open");
  } catch (err) {
    // 실패 시 오류 메시지 표시 및 장바구니 유지
    showCheckoutError("주문 저장 실패: " + (err.message || err));
  } finally {
    btn.disabled = false;
    btn.textContent = "⚡ 체험 결제하기 (주문 저장)";
  }
}

// ==========================================
// 3. Supabase Auth & 마이페이지(프로필 + 내 주문 내역)
// ==========================================
function getKoreanAuthError(error) {
  const msg = (error?.message || "").toLowerCase();
  if (msg.includes("user already registered") || msg.includes("already exists")) {
    return "이미 가입된 이메일입니다. 로그인 탭에서 로그인해 주세요.";
  }
  if (msg.includes("invalid login credentials")) {
    return "이메일 또는 비밀번호가 올바르지 않습니다.";
  }
  if (msg.includes("password should be at least") || msg.includes("password")) {
    return "비밀번호는 6자 이상으로 입력해 주세요.";
  }
  if (msg.includes("email not confirmed")) {
    return "이메일 인증이 완료되지 않았습니다. 메일함을 확인해 주세요.";
  }
  if (msg.includes("invalid email") || msg.includes("unable to validate email")) {
    return "올바른 이메일 주소 형식을 입력해 주세요.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
  return error?.message || "처리 중 오류가 발생했습니다. 다시 시도해 주세요.";
}

function showAuthError(text) {
  const box = document.getElementById("authErrorBox");
  if (!text) {
    box.style.display = "none";
    box.textContent = "";
    return;
  }
  box.textContent = text;
  box.style.display = "block";
}

async function checkAuthSession() {
  try {
    const { data: { session }, error } = await db.auth.getSession();
    if (error) {
      console.error("세션 확인 오류:", error.message);
      state.sessionUser = null;
      state.profile = null;
    } else if (session && session.user) {
      state.sessionUser = session.user;
      await fetchMyProfile(session.user.id);
    } else {
      state.sessionUser = null;
      state.profile = null;
    }
  } catch (err) {
    console.error("세션 조회 예외:", err);
    state.sessionUser = null;
    state.profile = null;
  }

  updateHeader();
  renderTiers();
  renderGames();
}

async function fetchMyProfile(userId) {
  const { data, error } = await db
    .from("shop_profiles")
    .select("id, email, name, phone, grade, points, role, created_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("프로필 조회 실패:", error.message);
    return null;
  }

  state.profile = data || {
    id: userId,
    email: state.sessionUser?.email || "",
    name: state.sessionUser?.user_metadata?.name || "신규게이머",
    phone: state.sessionUser?.user_metadata?.phone || "",
    grade: "WELCOME",
    points: 3000
  };
  return state.profile;
}

function openAuthModal(mode = "login") {
  showAuthError("");
  switchAuthTab(mode);
  document.getElementById("authModal").classList.add("open");
}

function switchAuthTab(mode) {
  showAuthError("");
  const loginForm = document.getElementById("loginForm");
  const signupForm = document.getElementById("signupForm");
  const tabLogin = document.getElementById("tabLoginBtn");
  const tabSignup = document.getElementById("tabSignupBtn");

  if (mode === "signup") {
    loginForm.style.display = "none";
    signupForm.style.display = "block";
    tabLogin.classList.remove("active");
    tabSignup.classList.add("active");
  } else {
    loginForm.style.display = "block";
    signupForm.style.display = "none";
    tabLogin.classList.add("active");
    tabSignup.classList.remove("active");
  }
}

async function handleSignUp(e) {
  e.preventDefault();
  showAuthError("");

  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  const name = document.getElementById("signupName").value.trim();
  const phone = document.getElementById("signupPhone").value.trim();

  if (password.length < 6) {
    showAuthError("비밀번호는 6자 이상으로 입력해 주세요.");
    return;
  }

  const btn = document.getElementById("signupSubmitBtn");
  btn.disabled = true;
  btn.textContent = "가입 처리 중...";

  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
      data: { name, phone }
    }
  });

  btn.disabled = false;
  btn.textContent = "회원가입 완료 & 3,000P 받기";

  if (error) {
    showAuthError(getKoreanAuthError(error));
    return;
  }

  document.getElementById("signupForm").reset();
  closeModal("authModal");

  if (data.session) {
    await checkAuthSession();
    showToast(`${name}님 가입을 환영합니다! 웰컴 3,000P가 지급되었습니다.`);
  } else {
    showToast("회원가입이 완료되었습니다. 로그인해 주세요.");
    openAuthModal("login");
  }
}

async function handleLogin(e) {
  e.preventDefault();
  showAuthError("");

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  const btn = document.getElementById("loginSubmitBtn");
  btn.disabled = true;
  btn.textContent = "로그인 중...";

  const { error } = await db.auth.signInWithPassword({ email, password });

  btn.disabled = false;
  btn.textContent = "로그인";

  if (error) {
    showAuthError(getKoreanAuthError(error));
    return;
  }

  document.getElementById("loginForm").reset();
  closeModal("authModal");
  await checkAuthSession();
  const displayName = state.profile?.name || "게이머";
  showToast(`${displayName}님 환영합니다!`);
}

async function handleLogout() {
  const { error } = await db.auth.signOut();
  if (error) {
    showToast("로그아웃 중 오류가 발생했습니다: " + error.message);
    return;
  }

  state.sessionUser = null;
  state.profile = null;
  closeModal("myPageModal");
  updateHeader();
  renderTiers();
  renderGames();
  showToast("로그아웃되었습니다.");
}

async function openMyPageModal() {
  const { data: { session } } = await db.auth.getSession();

  if (!session || !session.user) {
    showToast("마이페이지는 로그인 후 이용할 수 있습니다.");
    openAuthModal("login");
    return;
  }

  state.sessionUser = session.user;
  const profile = await fetchMyProfile(session.user.id);
  if (!profile) {
    showToast("회원 정보를 불러오지 못했습니다.");
    return;
  }

  const displayGrade = formatDisplayGrade(profile.grade);
  document.getElementById("mpEmail").value = profile.email || session.user.email || "";
  document.getElementById("mpGrade").value = `${displayGrade} (DB: ${profile.grade || "WELCOME"})`;
  document.getElementById("mpPoints").value = `${Number(profile.points ?? 3000).toLocaleString()} P`;
  document.getElementById("mpName").value = profile.name || "";
  document.getElementById("mpPhone").value = profile.phone || "";

  document.getElementById("myPageModal").classList.add("open");
  await loadMyOrders(session.user.id);
}

// ⑤ 마이페이지 내 주문 내역 최신순 조회 (주문 번호 · 날짜 · 합계 · 상태 + 상품 이름 · 수량)
async function loadMyOrders(userId) {
  const container = document.getElementById("myOrdersList");
  container.innerHTML = `<p style="color: var(--text-muted); font-size: 13px;">불러오는 중</p>`;

  const { data: orders, error } = await db
    .from("shop_orders")
    .select(`
      id,
      total,
      status,
      created_at,
      shop_order_items (
        product_id,
        qty,
        unit_price,
        shop_products ( name )
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    container.innerHTML = `<p style="color: #FCA5A5; font-size: 13px;">주문 내역을 불러오지 못했습니다: ${escapeHtml(error.message)}</p>`;
    return;
  }

  if (!orders || orders.length === 0) {
    container.innerHTML = `<p style="color: var(--text-muted); font-size: 13px;">아직 주문 내역이 없습니다.</p>`;
    return;
  }

  container.innerHTML = orders.map(order => {
    const dateStr = order.created_at
      ? new Date(order.created_at).toLocaleString("ko-KR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit"
        })
      : "-";

    const items = order.shop_order_items || [];
    const itemsHtml = items.length > 0
      ? items.map(it => {
          const prodName = it.shop_products?.name || state.productMap[it.product_id]?.name || `상품 #${it.product_id}`;
          return `<li>${escapeHtml(prodName)} — <strong>${Number(it.qty)}개</strong> (₩${Number(it.unit_price).toLocaleString()})</li>`;
        }).join("")
      : `<li>상품 상세 정보 없음</li>`;

    return `
      <div class="order-card">
        <div class="order-card-head">
          <div>
            <strong style="color: #fff;">주문 번호 #${order.id}</strong>
            <span style="color: var(--text-muted); margin-left: 8px;">${escapeHtml(dateStr)}</span>
          </div>
          <span class="order-status-badge">${escapeHtml(order.status || "결제완료")}</span>
        </div>
        <ul class="order-items-list">${itemsHtml}</ul>
        <div style="text-align: right; font-size: 14px; font-weight: 800; color: var(--lime); margin-top: 6px;">
          합계: ₩${Number(order.total || 0).toLocaleString()}
        </div>
      </div>
    `;
  }).join("");
}

async function updateMyProfile(e) {
  e.preventDefault();
  if (!state.sessionUser) {
    openAuthModal("login");
    return;
  }

  const newName = document.getElementById("mpName").value.trim();
  const newPhone = document.getElementById("mpPhone").value.trim();

  if (!newName) {
    showToast("이름을 입력해 주세요.");
    return;
  }

  const btn = document.getElementById("mpSaveBtn");
  btn.disabled = true;
  btn.textContent = "저장 중...";

  const { error } = await db
    .from("shop_profiles")
    .update({ name: newName, phone: newPhone })
    .eq("id", state.sessionUser.id);

  btn.disabled = false;
  btn.textContent = "회원 정보 저장";

  if (error) {
    showToast("정보 저장 실패: " + error.message);
    return;
  }

  await fetchMyProfile(state.sessionUser.id);
  updateHeader();
  showToast("이름과 연락처가 저장되었습니다.");
}

// ==========================================
// 4. 공통 UI 렌더링 및 유틸리티
// ==========================================
function getCurrentDisplayTier() {
  return formatDisplayGrade(state.profile?.grade);
}

function getCurrentPoints() {
  return state.profile ? Number(state.profile.points ?? 0) : 0;
}

function updateHeader() {
  const statusBox = document.getElementById("memberStatusBox");
  const authMenuArea = document.getElementById("authMenuArea");

  if (state.sessionUser && state.profile) {
    const displayTier = getCurrentDisplayTier();
    const displayName = state.profile.name || "게이머";
    const points = getCurrentPoints();

    statusBox.style.display = "flex";
    const badge = document.getElementById("navTierBadge");
    badge.className = "tier-badge tier-" + displayTier;
    badge.textContent = displayTier;
    document.getElementById("navUserName").textContent = displayName;
    document.getElementById("navPoints").textContent = points.toLocaleString();

    authMenuArea.innerHTML = `
      <button class="btn btn-outline" onclick="openMyPageModal()">${escapeHtml(displayName)} 님</button>
      <button class="btn btn-outline" onclick="handleLogout()">로그아웃</button>
    `;
  } else {
    statusBox.style.display = "none";
    authMenuArea.innerHTML = `
      <button class="btn btn-outline" onclick="openAuthModal('login')">로그인 · 회원가입</button>
    `;
  }

  document.getElementById("cartCount").textContent = state.cart.length;
  document.getElementById("libCountNav").textContent = state.library.length;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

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

function renderTiers() {
  const grid = document.getElementById("tierGrid");
  const currentTier = state.sessionUser ? getCurrentDisplayTier() : null;

  grid.innerHTML = Object.values(TIERS).map(t => {
    const isCurrent = currentTier === t.name;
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

function renderLibrary() {
  const list = document.getElementById("libraryList");
  list.innerHTML = state.library.map((item, idx) => `
    <div class="lib-item">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong>${escapeHtml(item.title)}</strong>
        <span style="font-size:11px; color:var(--lime); font-weight:800;">● ${escapeHtml(item.purchasedAt)}</span>
      </div>
      <div style="font-size:12px; color:var(--text-muted);">${escapeHtml(item.platform)}</div>
      <div class="key-box">
        <span>KEY: ${escapeHtml(item.key)}</span>
        <button style="background:transparent; color:#fff; font-size:11px; text-decoration:underline;" onclick="copyKey('${escapeHtml(item.key)}')">복사</button>
      </div>
      <div class="progress-wrap" id="progWrap-${idx}">
        <div class="progress-bar" id="progBar-${idx}"></div>
      </div>
      <button class="btn btn-azure" id="dlBtn-${idx}" onclick="startInstantDownload(${idx}, '${escapeHtml(item.title)}')">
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

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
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

// 페이지 초기화
document.addEventListener("DOMContentLoaded", async () => {
  renderLibrary();
  await checkAuthSession();
  await loadProducts();
});
