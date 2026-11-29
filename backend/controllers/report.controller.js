const pool = require('../config/database');
const imageTypes = {
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  'image/jpeg': [0xff, 0xd8, 0xff]
};

function parseImages(images) {
  if (!Array.isArray(images) || images.length > 3) return null;
  const result = [];
  for (const image of images) {
    if (typeof image !== 'string' || image.length > 1400000) return null;
    const match = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
    if (!match) return null;
    const [, mime, encoded] = match;
    const data = Buffer.from(encoded, 'base64');
    if (data.length > 1048576 || !data.subarray(0, imageTypes[mime].length).equals(Buffer.from(imageTypes[mime]))) return null;
    result.push({ mime, data });
  }
  return result;
}

exports.create = async (req, res, next) => {
  const text = value => typeof value === 'string' ? value.trim() : '';
  const { anonymous = true, images = [] } = req.body || {};
  const scamType = text(req.body?.scamType);
  const suspectValue = text(req.body?.suspectValue);
  const description = text(req.body?.description);
  const evidence = parseImages(images);
  if (!scamType || scamType.length > 100 || !suspectValue || suspectValue.length > 255 ||
      description.length < 20 || description.length > 5000 || typeof anonymous !== 'boolean' || !evidence) {
    return res.status(422).json({ success: false, message: 'Kiểm tra nội dung và ảnh bằng chứng. Tối đa 3 ảnh PNG/JPEG, mỗi ảnh 1 MB.' });
  }
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [[account]] = req.user ? await connection.execute('SELECT full_name, email FROM users WHERE id = ?', [req.user.id]) : [[]];
    const [report] = await connection.execute(
      'INSERT INTO reports (user_id, reporter_name, reporter_email, scam_type, suspect_value, description) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user?.id ?? null, !anonymous && account ? account.full_name : 'Ẩn danh',
        !anonymous && account ? account.email : null, scamType, suspectValue, description]
    );
    for (const { mime, data } of evidence) {
      await connection.execute('INSERT INTO report_evidence (report_id, mime, image_data) VALUES (?, ?, ?)', [report.insertId, mime, data]);
    }
    await connection.commit();
    res.status(201).json({ success: true, message: 'Đã tiếp nhận báo cáo', data: { id: report.insertId } });
  } catch (error) {
    if (connection) await connection.rollback();
    next(error);
  } finally {
    connection?.release();
  }
};
