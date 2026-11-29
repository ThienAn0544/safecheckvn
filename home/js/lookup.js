const SOCIAL =
  /(^|[./])(facebook\.com|fb\.com|fb\.me|m\.me|zalo\.me|zalo\.ca|chat\.zalo\.me)(\/|$|\?)/i;
const URL_RE =
  /^(https?:\/\/|www\.)\S+$|^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i;

function normalize(raw) {
  const text = String(raw || "")
    .trim()
    .slice(0, 255);
  if (!text) return null;
  const compact = text.replace(/[\s.\-]/g, "");
  const site = () =>
    text
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "");
  if (SOCIAL.test(text)) return { type: "social", value: site() };
  if (URL_RE.test(text)) return { type: "url", value: site() };
  if (/^(\+84|84|0)[35789]\d{8}$/.test(compact))
    return { type: "phone", value: compact.replace(/^(\+84|84)/, "0") };
  if (/^\d{6,19}$/.test(compact)) return { type: "bank", value: compact };
  return null;
}

function extractTarget(text) {
  const whole = normalize(text);
  if (whole) return whole;
  const digitRuns = String(text || "").match(/\+?\d[\d\s.\-]{4,}\d/g) || [];
  for (const run of digitRuns) {
    const found = normalize(run);
    if (found) return found;
  }
  const parts = String(text || "").split(/\s+[-–—|]\s+|[|,;]/);
  for (const part of parts.concat(String(text || "").split(/\s+/))) {
    const found = normalize(part);
    if (found) return found;
  }
  return null;
}

function mask(type, value) {
  const v = String(value || "");
  if (type === "bank")
    return v.length > 8
      ? v.slice(0, 4) + "*".repeat(v.length - 8) + v.slice(-4)
      : v.slice(0, 2) + "***";
  if (type === "phone")
    return v.slice(0, 2) + "*".repeat(Math.max(v.length - 5, 3)) + v.slice(-3);
  const cut = v.indexOf("/") + 1; 
}

function groupTargets(rows) {
  const groups = new Map();
  for (const row of rows) {
    const target = extractTarget(row.suspect_value);
    if (!target) continue;
    const key = `${target.type}:${target.value}`;
    const g = groups.get(key) || {
      type: target.type,
      value: target.value,
      total: 0,
      verified: 0,
      pending: 0,
      verifiedIds: [],
      latestVerifiedAt: null,
      scamType: null,
    };
    g.total += 1;
    if (row.status === "verified") {
      g.verified += 1;
      g.verifiedIds.push(row.id);
      if (
        !g.latestVerifiedAt ||
        new Date(row.created_at) > new Date(g.latestVerifiedAt)
      ) {
        g.latestVerifiedAt = row.created_at;
        g.scamType = row.scam_type;
      }
    } else g.pending += 1;
    groups.set(key, g);
  }
  return [...groups.values()];
}

function toCard(group, warningsByReport) {
  const linked = group.verifiedIds
    .map((id) => warningsByReport.get(Number(id)))
    .find(Boolean);
  return {
    id: linked ? linked.id : null,
    targetType: group.type,
    targetValue: mask(group.type, group.value),
    verification: "scam",
    categoryName: group.scamType,
    reportCount: group.total,
    createdAt: group.latestVerifiedAt,
    summary: linked
      ? linked.summary
      : `Đã có ${group.verified} báo cáo được kiểm duyệt về hình thức “${group.scamType}”.`,
  };
}

const escapeLike = (text) => text.replace(/[\\%_]/g, "\\$&");
module.exports = {
  normalize,
  extractTarget,
  mask,
  groupTargets,
  toCard,
  escapeLike,
};
