const state = {
  credits: 1280,
};

const tabs = document.querySelectorAll(".nav-link");
const panels = document.querySelectorAll(".content-panel");
const jumps = document.querySelectorAll("[data-jump]");
const walletPoints = document.getElementById("walletPoints");
const costPreview = document.getElementById("costPreview");
const sizeSelect = document.getElementById("sizeSelect");
const countSelect = document.getElementById("countSelect");
const form = document.getElementById("generatorForm");
const previewArt = document.getElementById("previewArt");
const jobStatus = document.getElementById("jobStatus");
const stepRender = document.getElementById("stepRender");
const stepFinish = document.getElementById("stepFinish");
const ledgerList = document.getElementById("ledgerList");
const redeemInput = document.getElementById("redeemInput");
const redeemBtn = document.getElementById("redeemBtn");
const redeemHint = document.getElementById("redeemHint");
const libraryGrid = document.getElementById("libraryGrid");

const redeemCodes = {
  "FC-880-START": 880,
  "FC-3000-PRO": 3000,
};

function renderCredits() {
  walletPoints.textContent = String(state.credits);
}

function calculateCost() {
  const sizeCost = Number(sizeSelect.value);
  const count = Number(countSelect.value);
  const total = sizeCost * count;
  costPreview.textContent = String(total);
  return total;
}

function setActiveTab(tab) {
  tabs.forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });

  panels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === tab);
  });
}

function prependLedger(title, points, tone) {
  const row = document.createElement("div");
  row.className = "ledger-item";
  row.innerHTML = `
    <div>
      <strong>${title}</strong>
      <p>${new Date().toLocaleString("zh-CN", { hour12: false })}</p>
    </div>
    <span class="${tone}">${points}</span>
  `;
  ledgerList.prepend(row);
}

function appendLibraryCard(title, subtitle, artClass) {
  const card = document.createElement("article");
  card.className = "library-card";
  const tags = {
    "art-a": "品牌广告",
    "art-b": "时尚编辑",
    "art-c": "概念设计",
  };
  card.innerHTML = `
    <div class="library-art ${artClass}"></div>
    <div class="library-meta">
      <span class="library-tag">${tags[artClass] || "Image"}</span>
      <strong>${title}</strong>
      <p>${subtitle}</p>
    </div>
  `;
  libraryGrid.prepend(card);
}

tabs.forEach((button) => {
  button.addEventListener("click", () => setActiveTab(button.dataset.tab));
});

jumps.forEach((button) => {
  button.addEventListener("click", () => setActiveTab(button.dataset.jump));
});

sizeSelect.addEventListener("change", calculateCost);
countSelect.addEventListener("change", calculateCost);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const prompt = document.getElementById("promptInput").value.trim();
  const cost = calculateCost();

  if (!prompt) {
    jobStatus.textContent = "请输入提示词";
    return;
  }

  if (state.credits < cost) {
    jobStatus.textContent = "积分不足";
    return;
  }

  state.credits -= cost;
  renderCredits();
  prependLedger(`生成任务 ${Math.floor(Math.random() * 9000) + 1000}`, `-${cost}`, "minus");
  jobStatus.textContent = "生成执行中";
  previewArt.classList.add("is-running");
  stepRender.classList.add("active-step");
  stepFinish.classList.remove("done");

  setTimeout(() => {
    previewArt.classList.remove("is-running");
    previewArt.classList.remove("art-a", "art-b", "art-c");

    const choices = ["art-a", "art-b", "art-c"];
    const art = choices[Math.floor(Math.random() * choices.length)];
    previewArt.classList.add(art);

    stepRender.classList.remove("active-step");
    stepRender.classList.add("done");
    stepFinish.classList.add("done");
    jobStatus.textContent = "生成完成";

    appendLibraryCard(
      prompt.length > 22 ? `${prompt.slice(0, 22)}...` : prompt,
      `${sizeSelect.options[sizeSelect.selectedIndex].text} · ${cost} 积分`,
      art
    );
  }, 1600);
});

redeemBtn.addEventListener("click", () => {
  const code = redeemInput.value.trim().toUpperCase();
  if (!redeemCodes[code]) {
    redeemHint.textContent = "卡密无效，请核对后重新输入。演示卡密：FC-880-START / FC-3000-PRO";
    return;
  }

  const amount = redeemCodes[code];
  state.credits += amount;
  renderCredits();
  prependLedger(`卡密兑换 ${code}`, `+${amount}`, "plus");
  redeemHint.textContent = `兑换成功，已入账 ${amount} 积分。`;
  redeemInput.value = "";
  delete redeemCodes[code];
});

calculateCost();
renderCredits();
