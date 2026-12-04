const STORAGE_KEY = "YUNDA_UNCHEK_TX_V1";
const EXPORT_PREFIX = "yunda-unchek";

const state = {
  txs: [],
  filter: { q: "", status: "" },
};

function uid() {
  return crypto.randomUUID();
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state.txs = JSON.parse(raw);
  } catch (e) {
    console.warn("YUNDA UNCHEK: gagal load storage:", e);
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.txs));
}

function fmtRp(n) {
  return "Rp " + Number(n).toLocaleString("id-ID");
}

function fmtTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" });
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) {
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function render() {
  const tbody = document.querySelector("#txTable tbody");
  tbody.innerHTML = "";

  const { q, status } = state.filter;
  const list = state.txs
    .filter(tx => !status || tx.status === status)
    .filter(tx => !q || tx.uncekId.toLowerCase().includes(q) || (tx.note || "").toLowerCase().includes(q))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  for (const tx of list) {
    const badge = el("span", { class: `badge ${tx.status}` }, tx.status);

    const actionBtn = el("button", {
      class: "danger",
      onclick: () => cycleStatus(tx.id),
    }, "↻");

    const delBtn = el("button", {
      class: "danger",
      style: "margin-left:6px",
      onclick: () => removeTx(tx.id),
    }, "×");

    tbody.appendChild(el("tr", {}, [
      el("td", {}, fmtTime(tx.createdAt)),
      el("td", {}, tx.uncekId),
      el("td", {}, fmtRp(tx.amount)),
      el("td", {}, tx.method),
      el("td", {}, badge),
      el("td", {}, tx.note || "—"),
      el("td", {}, [actionBtn, delBtn]),
    ]));
  }

  renderTotals();
}

function renderTotals() {
  const byStatus = { pending: 0, sukses: 0, gagal: 0 };
  for (const tx of state.txs) byStatus[tx.status] += Number(tx.amount);
  const total = state.txs.reduce((s, t) => s + Number(t.amount), 0);
  const el2 = document.getElementById("totals");
  el2.innerHTML = "";
  el2.appendChild(el("div", {}, [`Total YUNDA UNCHEK: `, el("span", {}, fmtRp(total))]));
  el2.appendChild(el("div", {}, [`Sukses: `, el("span", {}, fmtRp(byStatus.sukses))]));
  el2.appendChild(el("div", {}, [`Pending: `, el("span", {}, fmtRp(byStatus.pending))]));
  el2.appendChild(el("div", {}, [`Gagal: `, el("span", {}, fmtRp(byStatus.gagal))]));
}

function cycleStatus(id) {
  const order = ["pending", "sukses", "gagal"];
  const tx = state.txs.find(t => t.id === id);
  if (!tx) return;
  tx.status = order[(order.indexOf(tx.status) + 1) % order.length];
  save(); render();
}

function removeTx(id) {
  state.txs = state.txs.filter(t => t.id !== id);
  save(); render();
}

function showMsg(text, type = "") {
  const el2 = document.getElementById("formMsg");
  el2.textContent = text;
  el2.className = "hint " + type;
  setTimeout(() => { el2.textContent = ""; el2.className = "hint"; }, 2500);
}

function addTx(e) {
  e.preventDefault();
  const uncekId = document.getElementById("uncekId").value.trim();
  const amount = Number(document.getElementById("amount").value);
  const method = document.getElementById("method").value;
  const note = document.getElementById("note").value.trim();

  if (!uncekId) return showMsg("ID uncek wajib", "err");
  if (!amount || amount < 1000) return showMsg("Nominal minimal Rp 1.000", "err");

  state.txs.push({
    id: uid(),
    uncekId,
    amount,
    method,
    note,
    status: "pending",
    createdAt: new Date().toISOString(),
  });
  save(); render();
  showMsg("Transaksi YUNDA UNCHEK dicatat ✓", "ok");
  e.target.reset();
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state.txs, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${EXPORT_PREFIX}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data)) throw new Error("format harus array");
      state.txs = data;
      save(); render();
      showMsg(`Import ${data.length} transaksi YUNDA UNCHEK ✓`, "ok");
    } catch (err) {
      showMsg("File JSON nggak valid", "err");
    }
  };
  reader.readAsText(file);
}

function init() {
  load();
  document.getElementById("txForm").addEventListener("submit", addTx);
  document.getElementById("search").addEventListener("input", e => {
    state.filter.q = e.target.value.toLowerCase(); render();
  });
  document.getElementById("filterStatus").addEventListener("change", e => {
    state.filter.status = e.target.value; render();
  });
  document.getElementById("exportBtn").addEventListener("click", exportJson);
  document.getElementById("importBtn").addEventListener("click", () => document.getElementById("importFile").click());
  document.getElementById("importFile").addEventListener("change", e => {
    const f = e.target.files[0]; if (f) importJson(f); e.target.value = "";
  });
  document.getElementById("clearBtn").addEventListener("click", () => {
    if (!confirm("Hapus SEMUA transaksi YUNDA UNCHEK? Ini nggak bisa dibalikin.")) return;
    state.txs = []; save(); render();
  });
  document.getElementById("syncStatus").textContent = "● YUNDA UNCHEK lokal";
  render();
}

document.addEventListener("DOMContentLoaded", init);
