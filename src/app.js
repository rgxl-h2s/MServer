import { createRule } from "./rules.js";
import { exportEntries, safeName } from "./templates.js";
import { createZip } from "./zip.js";

const STORAGE_KEY = "mserver-studio-profiles-v1";
const VERSION_CACHE_KEY = "mserver-studio-version-cache-v1";
const VERSION_MANIFEST_URL = "https://launchermeta.mojang.com/mc/game/version_manifest_v2.json";
const views = ["home", "projects", "builder", "rules", "detail"];
const pageNames = { home: "Overview", projects: "My servers", builder: "New server", rules: "Rule builder", detail: "Server details" };
const byId = (id) => document.getElementById(id);
let profiles = loadProfiles();
let pendingExportId = null;
let versionManifest = [];
let currentView = "home";

function loadProfiles() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((profile) => profile && typeof profile.id === "string" && typeof profile.name === "string")
      .map((profile) => ({ ...profile, rules: Array.isArray(profile.rules) ? profile.rules : [] }));
  } catch {
    showNotice("Saved profiles could not be read. Browser storage may be unavailable or corrupted.", "error");
    return [];
  }
}

function persistProfiles() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    return true;
  } catch {
    showNotice("Your browser could not save this profile. Check browser storage settings and try again.", "error");
    return false;
  }
}

function showNotice(message, type = "info") {
  const region = byId("notice-region");
  if (!region) return;
  const notice = document.createElement("div");
  notice.className = `notice ${type}`;
  notice.textContent = message;
  region.replaceChildren(notice);
  window.setTimeout(() => {
    if (region.firstElementChild === notice) region.replaceChildren();
  }, 6500);
}

function navigate(view) {
  if (!views.includes(view)) return;
  currentView = view;
  document.querySelectorAll(".view").forEach((section) => section.classList.toggle("active", section.id === `view-${view}`));
  document.querySelectorAll(".nav-item").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  byId("page-crumb").textContent = pageNames[view];
  if (view === "projects") renderProjects();
  if (view === "rules") refreshRuleProfiles();
  document.querySelector(".sidebar")?.classList.remove("mobile-open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function detectPlatform() {
  const platform = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
  if (/win/i.test(platform)) return "Windows";
  if (/mac|iphone|ipad/i.test(platform)) return "macOS";
  if (/linux|x11/i.test(platform)) return "Linux";
  return "Other";
}

function detectMemoryGb() {
  const approximate = Number(navigator.deviceMemory);
  return Number.isFinite(approximate) && approximate > 0
    ? Math.max(1, Math.min(8, Math.floor(approximate / 4)))
    : 4;
}

function decodeCachedManifest() {
  try {
    const cached = JSON.parse(localStorage.getItem(VERSION_CACHE_KEY) ?? "null");
    return Array.isArray(cached?.versions) ? cached.versions : [];
  } catch {
    return [];
  }
}

function updateVersionOptions() {
  const includeSnapshots = byId("include-snapshots").checked;
  const options = versionManifest.filter((version) => includeSnapshots || version.type !== "snapshot");
  const datalist = byId("version-options");
  datalist.replaceChildren(...options.map((version) => {
    const option = document.createElement("option");
    option.value = version.id;
    option.label = `${version.id} · ${version.type}`;
    return option;
  }));
}

async function loadOfficialVersions() {
  const status = byId("version-status");
  versionManifest = decodeCachedManifest();
  updateVersionOptions();
  if (versionManifest.length) status.textContent = "Cached list from Mojang’s official version manifest.";
  try {
    const response = await fetch(VERSION_MANIFEST_URL, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Version manifest request returned ${response.status}`);
    const manifest = await response.json();
    if (!Array.isArray(manifest.versions) || !manifest.versions.every((version) => typeof version.id === "string" && typeof version.type === "string")) {
      throw new Error("The official version manifest had an unexpected format.");
    }
    versionManifest = manifest.versions;
    try { localStorage.setItem(VERSION_CACHE_KEY, JSON.stringify({ versions: versionManifest, updatedAt: manifest.latest?.release ?? "" })); }
    catch { /* A live catalog remains usable when browser storage is full. */ }
    updateVersionOptions();
    status.textContent = "Loaded from Mojang’s official version manifest. This is not a software compatibility check.";
  } catch (error) {
    if (versionManifest.length) {
      status.textContent = "Could not refresh the Mojang list. Showing the cached catalog; compatibility is not verified.";
    } else {
      status.textContent = "Official version list unavailable. Enter a version manually; compatibility is unknown.";
    }
    console.warn("Minecraft version manifest unavailable:", error);
  }
}

function createText(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Saved project" : `Saved ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date)}`;
}

function renderProjectCard(profile) {
  const card = createText("article", "project-card", "");
  const top = createText("div", "project-card-top", "");
  const title = createText("div", "", "");
  title.append(createText("h3", "", profile.name), createText("div", "project-meta", formatDate(profile.updatedAt)));
  top.append(title, createText("span", "project-badge", profile.software));
  card.append(top);
  const specs = createText("div", "project-specs", "");
  [profile.minecraftVersion, profile.platform, `${profile.ramGb} GB`].forEach((label) => specs.append(createText("span", "", label)));
  card.append(specs);
  const actions = createText("div", "project-actions", "");
  const viewButton = createText("button", "", "Open profile");
  viewButton.type = "button";
  viewButton.addEventListener("click", () => openProfile(profile.id));
  const exportButton = createText("button", "", "Export ZIP");
  exportButton.type = "button";
  exportButton.addEventListener("click", () => openExport(profile.id));
  const deleteButton = createText("button", "delete-link", "Delete");
  deleteButton.type = "button";
  deleteButton.addEventListener("click", () => deleteProfile(profile.id));
  actions.append(viewButton, exportButton, deleteButton);
  card.append(actions);
  return card;
}

function renderProjects() {
  const recent = byId("recent-projects");
  const all = byId("all-projects");
  recent.replaceChildren(...profiles.slice(0, 3).map(renderProjectCard));
  all.replaceChildren(...profiles.map(renderProjectCard));
  byId("project-count").textContent = String(profiles.length);
  byId("project-summary").textContent = `${profiles.length} saved ${profiles.length === 1 ? "profile" : "profiles"}`;
  byId("empty-projects").hidden = profiles.length > 0;
  if (!profiles.length) {
    recent.replaceChildren(createText("p", "field-help", "No profiles yet. Your first one can start with a name and a version."));
  }
}

function collectProfile(formData) {
  const name = String(formData.get("name") ?? "").trim();
  const minecraftVersion = String(formData.get("minecraftVersion") ?? "").trim();
  const ramGb = Number(formData.get("ramGb"));
  if (!name || !minecraftVersion) throw new TypeError("Add a project name and Minecraft version.");
  if (!Number.isInteger(ramGb) || ramGb < 1 || ramGb > 1024) throw new TypeError("Memory allocation must be a whole number from 1 to 1024 GB.");
  return {
    id: crypto.randomUUID(),
    name,
    minecraftVersion,
    software: String(formData.get("software")),
    platform: String(formData.get("platform")),
    ramGb,
    purpose: String(formData.get("purpose")),
    directory: String(formData.get("directory") ?? "").trim(),
    features: String(formData.get("features") ?? "").trim(),
    rules: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function openProfile(id) {
  const profile = profiles.find((item) => item.id === id);
  if (!profile) {
    showNotice("That profile is no longer available.", "error");
    return;
  }
  const container = byId("detail-content");
  const card = createText("article", "detail-card", "");
  const back = createText("button", "detail-back", "← Back to my servers");
  back.type = "button";
  back.addEventListener("click", () => navigate("projects"));
  card.append(back, createText("p", "eyebrow", "SERVER PROFILE"), createText("h1", "", profile.name));
  const specs = createText("div", "project-specs", "");
  [`Minecraft ${profile.minecraftVersion}`, profile.software, profile.platform, `${profile.ramGb} GB RAM`].forEach((label) => specs.append(createText("span", "", label)));
  card.append(specs, createText("p", "detail-note", `Purpose: ${profile.purpose}. ${profile.features ? `Feature notes: ${profile.features}. ` : ""}Compatibility is not verified in this preview.`));
  const actions = createText("div", "project-actions", "");
  const exportButton = createText("button", "", "Export ZIP");
  exportButton.type = "button";
  exportButton.addEventListener("click", () => openExport(profile.id));
  actions.append(exportButton);
  card.append(actions);
  container.replaceChildren(card);
  navigate("detail");
}

function deleteProfile(id) {
  const profile = profiles.find((item) => item.id === id);
  if (!profile || !window.confirm(`Delete “${profile.name}” from this browser? This cannot be undone. Export a copy first if you need one.`)) return;
  const previousProfiles = profiles;
  profiles = profiles.filter((item) => item.id !== id);
  if (!persistProfiles()) {
    profiles = previousProfiles;
    return;
  }
  renderProjects();
  if (currentView === "detail") navigate("projects");
  showNotice(`“${profile.name}” was removed from this browser.`, "success");
}

function refreshRuleProfiles() {
  const select = byId("rule-profile");
  const selected = select.value;
  const options = profiles.map((profile) => {
    const option = document.createElement("option");
    option.value = profile.id;
    option.textContent = profile.name;
    return option;
  });
  select.replaceChildren(new Option("Choose a saved profile…", ""), ...options);
  if (profiles.some((profile) => profile.id === selected)) select.value = selected;
  if (!profiles.length) showNotice("Create and save a server profile before adding rules.", "info");
}

function openExport(id) {
  if (!profiles.some((profile) => profile.id === id)) {
    showNotice("That profile is no longer available to export.", "error");
    return;
  }
  pendingExportId = id;
  byId("export-dialog").showModal();
}

function downloadExport(kind) {
  const profile = profiles.find((item) => item.id === pendingExportId);
  if (!profile) {
    byId("export-dialog").close();
    showNotice("That profile is no longer available to export.", "error");
    return;
  }
  const configured = kind === "configured";
  const rules = profile.rules;
  try {
    const zip = createZip(exportEntries(profile, rules, configured));
    const url = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeName(profile.name)}-${configured ? "configured" : "clean"}.zip`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    byId("export-dialog").close();
    showNotice(`${configured ? "Configured" : "Clean"} ZIP created for “${profile.name}”. No server binaries are included.`, "success");
  } catch (error) {
    showNotice(`The ZIP could not be created: ${error.message}`, "error");
  }
}

document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.go)));
document.querySelectorAll("[data-export]").forEach((button) => button.addEventListener("click", () => downloadExport(button.dataset.export)));
byId("mobile-menu").addEventListener("click", () => document.querySelector(".sidebar").classList.toggle("mobile-open"));
byId("include-snapshots").addEventListener("change", updateVersionOptions);

byId("profile-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const profile = collectProfile(new FormData(event.currentTarget));
    profiles = [profile, ...profiles];
    if (!persistProfiles()) {
      profiles = profiles.filter((item) => item.id !== profile.id);
      return;
    }
    event.currentTarget.reset();
    byId("platform").value = detectPlatform();
    byId("ram").value = String(detectMemoryGb());
    openProfile(profile.id);
    showNotice("Your profile is saved in this browser.", "success");
  } catch (error) {
    showNotice(error.message, "error");
  }
});

byId("rule-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  try {
    const rule = createRule({
      name: data.get("name"),
      condition: data.get("condition"),
      conditionDetails: data.get("conditionDetails"),
      action: data.get("action"),
      details: data.get("details"),
      profileId: data.get("profile"),
    });
    const profile = profiles.find((item) => item.id === rule.profileId);
    if (!profile) throw new TypeError("That profile is no longer available.");
    const previousProfiles = profiles;
    profiles = profiles.map((item) => item.id === profile.id ? { ...item, rules: [rule, ...item.rules] } : item);
    if (!persistProfiles()) {
      profiles = previousProfiles;
      return;
    }
    event.currentTarget.reset();
    showNotice(`“${rule.name}” was saved as design data. It is not executable yet.`, "success");
  } catch (error) {
    showNotice(error.message, "error");
  }
});

byId("platform").value = detectPlatform();
byId("ram").value = String(detectMemoryGb());
if (navigator.deviceMemory) {
  byId("ram-hint").textContent = `Browser-reported memory is approximately ${navigator.deviceMemory} GB; this estimate may be rounded.`;
}
document.title = "MServer Studio — Build your server, your way";
renderProjects();
loadOfficialVersions();
