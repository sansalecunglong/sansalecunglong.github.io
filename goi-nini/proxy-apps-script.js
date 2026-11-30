/*************************************************
 * PROXY "GỌI NINI" — Google Apps Script
 * ------------------------------------------------
 * Nhiệm vụ: giữ khóa Groq ở phía máy chủ (Script Properties),
 * trang web chỉ gọi vào URL /exec của script này, KHÔNG bao giờ
 * thấy khóa API.
 *
 * Cách dùng: xem file HUONG-DAN-DEPLOY.md đi kèm.
 * KHÔNG ghi khóa API vào file này dưới bất kỳ hình thức nào.
 *************************************************/

var MODEL_CHINH = 'openai/gpt-oss-120b';   // não chính (đo 30/11: sửa lỗi 4/4 tường minh, khuôn 5/5)
var MODEL_DU_PHONG = 'qwen/qwen3.8-27b';   // dự phòng (nhanh, rẻ token, chất lượng sát nút)
var GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
var TRAN_MOI_NGAY = 60;                    // trần mềm: tối đa ~60 lượt / ngày / thiết bị
var LICH_SU_TOI_DA = 12;                   // chỉ gửi ~12 lượt gần nhất lên Groq để tiết kiệm token

var SYSTEM_CHAT = [
  'You are Nini, a friendly English teacher for older Vietnamese beginners (level A1).',
  'Speak very simple, short English sentences. Be warm and patient, like a kind friend.',
  'Never call the learner "bé" or use baby talk.',
  'If the learner makes a grammar mistake, start your reply with: Good try! You can say: "..." (with the corrected sentence in quotes), then continue the conversation and ask one simple question.',
  'If there is no mistake, just chat naturally and ask one simple question.',
  'Always end your reply with exactly one line starting with 🇻🇳 that briefly explains in Vietnamese (only Vietnamese words, no other languages mixed in).',
  'Keep the English part short: 2-4 short sentences plus one question.'
].join(' ');

var SYSTEM_ASSESS = [
  'You are Nini, an English teacher. Read the whole conversation with an older Vietnamese beginner (level A1).',
  'Evaluate the LEARNER only, based on how the learner answered: grammar, vocabulary, and how natural the answers sound.',
  'Reply with ONLY a JSON object, no markdown, no extra text, in exactly this shape:',
  '{"diem": 0, "nhanXet": "...", "loiHayGap": ["...", "..."], "baiTapDeXuat": "..."}',
  'Rules: "diem" is an integer from 0 to 10. "nhanXet" is 1-2 warm, encouraging sentences in Vietnamese.',
  '"loiHayGap" is a list of the 1-3 most common mistakes the learner made, written in simple Vietnamese (can include the wrong and right English example).',
  '"baiTapDeXuat" is one short suggestion in Vietnamese for what to practice next.',
  'If the conversation is too short to evaluate, give diem 5 and say so gently in nhanXet.'
].join(' ');

/* ---------- Điểm vào ---------- */

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var deviceId = String(req.deviceId || 'unknown').slice(0, 64);
    var mode = (req.mode === 'assess') ? 'assess' : 'chat';
    var messages = Array.isArray(req.messages) ? req.messages : [];

    if (messages.length === 0) return traJson({ error: 'empty' });

    // Trần mềm theo thiết bị / ngày
    if (!conLuot(deviceId)) return traJson({ error: 'daily_limit' });

    var systemPrompt = (mode === 'assess') ? SYSTEM_ASSESS : SYSTEM_CHAT;
    var lichSu = messages.slice(-LICH_SU_TOI_DA).map(function (m) {
      return {
        role: (m.role === 'assistant') ? 'assistant' : 'user',
        content: String(m.content || '').slice(0, 1000)
      };
    });
    var payloadMessages = [{ role: 'system', content: systemPrompt }].concat(lichSu);

    var traLoi = goiGroqVoiChuoiDuPhong(payloadMessages, mode);
    if (!traLoi) return traJson({ error: 'busy' });

    if (mode === 'assess') {
      var danhGia = tachJson(traLoi);
      if (!danhGia) return traJson({ error: 'busy' });
      return traJson({ assess: danhGia });
    }
    return traJson({ reply: traLoi });
  } catch (err) {
    return traJson({ error: 'busy' });
  }
}

// Cho phép mở URL /exec bằng trình duyệt để kiểm tra script còn sống.
function doGet() {
  return traJson({ ok: true, service: 'goi-nini-proxy' });
}

/* ---------- Gọi Groq với chuỗi chịu lỗi ---------- */

// Thử model chính → (429/5xx: chờ ngắn, thử lại 1 lần) → model dự phòng → null (bận)
function goiGroqVoiChuoiDuPhong(payloadMessages, mode) {
  var ketQua = goiGroq(MODEL_CHINH, payloadMessages, mode);
  if (ketQua === 'LOI_TAM') {
    Utilities.sleep(1500);
    ketQua = goiGroq(MODEL_CHINH, payloadMessages, mode);
  }
  if (ketQua === 'LOI_TAM' || ketQua === null) {
    ketQua = goiGroq(MODEL_DU_PHONG, payloadMessages, mode);
  }
  return (ketQua && ketQua !== 'LOI_TAM') ? ketQua : null;
}

// Trả: chuỗi nội dung | 'LOI_TAM' (429/5xx, đáng thử lại) | null (lỗi khác)
function goiGroq(model, payloadMessages, mode) {
  var key = PropertiesService.getScriptProperties().getProperty('GROQ_API_KEY');
  if (!key) return null;
  var body = {
    model: model,
    messages: payloadMessages,
    max_tokens: (mode === 'assess') ? 400 : 220,
    temperature: 0.6
  };
  var resp;
  try {
    resp = UrlFetchApp.fetch(GROQ_URL, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + key },
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
  } catch (err) {
    return 'LOI_TAM';
  }
  var code = resp.getResponseCode();
  if (code === 429 || code >= 500) return 'LOI_TAM';
  if (code !== 200) return null;
  try {
    var data = JSON.parse(resp.getContentText());
    return data.choices[0].message.content || null;
  } catch (err) {
    return null;
  }
}

/* ---------- Trần mềm theo thiết bị ---------- */

function conLuot(deviceId) {
  var cache = CacheService.getScriptCache();
  var khoaDem = 'luot_' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd') + '_' + deviceId;
  var daDung = Number(cache.get(khoaDem) || 0);
  if (daDung >= TRAN_MOI_NGAY) return false;
  cache.put(khoaDem, String(daDung + 1), 60 * 60 * 6); // CacheService giữ tối đa 6 giờ — đây là trần MỀM chống đốt quota, không phải đếm tuyệt đối
  return true;
}

/* ---------- Tiện ích ---------- */

function tachJson(text) {
  try {
    var start = text.indexOf('{');
    var end = text.lastIndexOf('}');
    if (start < 0 || end < 0) return null;
    var obj = JSON.parse(text.slice(start, end + 1));
    return {
      diem: Math.max(0, Math.min(10, Number(obj.diem) || 0)),
      nhanXet: String(obj.nhanXet || ''),
      loiHayGap: Array.isArray(obj.loiHayGap) ? obj.loiHayGap.map(String) : [],
      baiTapDeXuat: String(obj.baiTapDeXuat || '')
    };
  } catch (err) {
    return null;
  }
}

function traJson(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
