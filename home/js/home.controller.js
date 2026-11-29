const pool = require("../../backend/config/database");
const {
  normalize,
  groupTargets,
  toCard,
  escapeLike,
} = require("./lookup");

const COLUMNS = "id, scam_type, suspect_value, status, created_at";
const loadGroups = async () => {
  const [rows] = await pool.query(
    `SELECT ${COLUMNS} FROM reports WHERE status <> 'rejected' ORDER BY created_at DESC, id DESC LIMIT 5000`,
  );
  return groupTargets(rows);
};
const linkedWarnings = async () => {
  const [rows] = await pool.query(
    "SELECT id, report_id, summary FROM warnings WHERE status = 'published' AND report_id IS NOT NULL",
  );
  return new Map(rows.map((row) => [Number(row.report_id), row]));
};

exports.stats = async (_req, res, next) => {
  try {
    const [[total], [today], groups] = await Promise.all([
      pool.query(
        "SELECT COUNT(*) AS total FROM reports WHERE status <> 'rejected'",
      ),
      pool.query(
        "SELECT COUNT(*) AS total FROM lookups WHERE created_at >= CURDATE()",
      ),
      loadGroups(),
    ]);
    res.json({
      success: true,
      data: {
        totalReports: total[0].total,
        confirmedScams: groups.filter((g) => g.verified).length,
        lookupsToday: today[0].total,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.featured = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 12);
    const [groups, linked] = await Promise.all([
      loadGroups(),
      linkedWarnings(),
    ]);
    const sorter =
      req.query.sort === "popular"
        ? (a, b) =>
            b.total - a.total ||
            new Date(b.latestVerifiedAt) - new Date(a.latestVerifiedAt)
        : (a, b) => new Date(b.latestVerifiedAt) - new Date(a.latestVerifiedAt);
    const data = groups
      .filter((g) => g.verifiedIds.some(id => linked.has(Number(id))))
      .sort(sorter)
      .slice(0, limit)
      .map((g) => toCard(g, linked));
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.lookup = async (req, res, next) => {
  try {
    const found = normalize(req.body && req.body.value);
    if (!found)
      return res
        .status(422)
        .json({
          success: false,
          message:
            "Chưa nhận diện được dữ liệu. Hãy nhập số tài khoản, số điện thoại, website hoặc link Facebook/Zalo.",
        });
    const needle = escapeLike(
      found.value.replace(/[\s.\-]/g, "").toLowerCase(),
    );
    const [rows] = await pool.query(
      `SELECT ${COLUMNS} FROM reports WHERE status <> 'rejected'
         AND LOWER(REPLACE(REPLACE(REPLACE(suspect_value, ' ', ''), '.', ''), '-', '')) LIKE ? LIMIT 500`,
      [`%${needle}%`],
    );
    const group = groupTargets(rows).find(
      (g) => g.type === found.type && g.value === found.value,
    );
    const linked = group?.verified ? await linkedWarnings() : new Map();
    const cards = group?.verifiedIds.some(id => linked.has(Number(id))) ? [toCard(group, linked)] : [];
    await pool.execute(
      "INSERT INTO lookups (query_type, query_value, matched) VALUES (?, ?, ?)",
      [found.type, found.value, cards.length],
    );
    res.json({
      success: true,
      data: {
        type: found.type,
        matched: cards.length,
        pending: group ? group.pending : 0,
        warnings: cards,
      },
    });
  } catch (error) {
    next(error);
  }
};
