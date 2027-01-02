import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Tự nạp backend/.env khi chạy trực tiếp bằng `node prisma/seed.mjs`
function loadEnvFile() {
  const envPath = path.resolve(__dirname, '../.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const prisma = new PrismaClient();

// Prefix UUID cố định để upsert không trùng và --reset chỉ xóa dữ liệu seed
const PREFIX = {
  course: '10000000-0000-4000-8000-',
  user: '20000000-0000-4000-8000-',
  post: '30000000-0000-4000-8000-',
  comment: '40000000-0000-4000-8000-',
  document: '50000000-0000-4000-8000-',
  achievement: '60000000-0000-4000-8000-',
  enrollment: '70000000-0000-4000-8000-',
  tag: '80000000-0000-4000-8000-',
  reaction: '90000000-0000-4000-8000-',
};

const makeId = (group, num) =>
  `${PREFIX[group]}${String(num).padStart(12, '0')}`;

const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000);
const daysAgo = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);

const args = process.argv.slice(2);
const shouldReset = args.includes('--reset');
const meArg = args.find((arg) => arg.startsWith('--me='));
const mainEmail = (
  meArg ? meArg.slice('--me='.length) : process.env.SEED_MAIN_EMAIL || ''
)
  .trim()
  .toLowerCase();

// ===================== DỮ LIỆU MẪU =====================

const SEED_COURSES = [
  { id: makeId('course', 1), code: 'IT001', name: 'Nhập môn Lập trình', faculty: 'Khoa học Máy tính' },
  { id: makeId('course', 2), code: 'IT002', name: 'Lập trình Hướng đối tượng', faculty: 'Khoa học Máy tính' },
  { id: makeId('course', 3), code: 'IT003', name: 'Cấu trúc Dữ liệu và Giải thuật', faculty: 'Khoa học Máy tính' },
  { id: makeId('course', 4), code: 'SE104', name: 'Nhập môn Công nghệ Phần mềm', faculty: 'Công nghệ Phần mềm' },
  { id: makeId('course', 5), code: 'SE347', name: 'Công nghệ Web và Ứng dụng', faculty: 'Công nghệ Phần mềm' },
  { id: makeId('course', 6), code: 'IS201', name: 'Phân tích Thiết kế Hệ thống', faculty: 'Hệ thống Thông tin' },
  { id: makeId('course', 7), code: 'IS210', name: 'Hệ Quản trị Cơ sở Dữ liệu', faculty: 'Hệ thống Thông tin' },
  { id: makeId('course', 8), code: 'MA006', name: 'Giải tích', faculty: 'Toán - Tin' },
];

const SEED_TAGS = [
  'on-thi',
  'dsa',
  'react',
  'nextjs',
  'prisma',
  'postgresql',
  'sql',
  'java',
  'c++',
  'do-an',
  'tip-hoc-tap',
  'tuyen-dung',
].map((name, idx) => ({ id: makeId('tag', idx + 1), name }));

const SEED_USERS = [
  {
    key: 'minh',
    id: makeId('user', 1),
    email: 'minh.nguyen@seed.educonnect.local',
    studentId: '22520001',
    username: 'minh_nguyen',
    role: 'STUDENT',
    major: 'Khoa học Máy tính',
    bio: 'Thích tối ưu backend, cấu trúc dữ liệu và giải bài trên LeetCode mỗi tối.',
    githubUrl: 'https://github.com/example-minh',
    linkedinUrl: 'https://linkedin.com/in/example-minh',
    skills: ['TypeScript', 'NestJS', 'PostgreSQL', 'C++'],
  },
  {
    key: 'linh',
    id: makeId('user', 2),
    email: 'linh.tran@seed.educonnect.local',
    studentId: '22520002',
    username: 'linh_tran',
    role: 'STUDENT',
    major: 'Kỹ thuật Phần mềm',
    bio: 'Tập trung frontend với Next.js, Tailwind CSS và thiết kế UI/UX sạch gọn.',
    githubUrl: 'https://github.com/example-linh',
    linkedinUrl: null,
    skills: ['React', 'Next.js', 'Tailwind CSS', 'Figma'],
  },
  {
    key: 'hung',
    id: makeId('user', 3),
    email: 'hung.pham@seed.educonnect.local',
    studentId: '23520015',
    username: 'hung_pham',
    role: 'STUDENT',
    major: 'Hệ thống Thông tin',
    bio: 'Đam mê thiết kế CSDL quan hệ, tối ưu truy vấn SQL và phân tích dữ liệu.',
    githubUrl: null,
    linkedinUrl: 'https://linkedin.com/in/example-hung',
    skills: ['SQL', 'PostgreSQL', 'Python', 'Docker'],
  },
  {
    key: 'thao',
    id: makeId('user', 4),
    email: 'thao.le@seed.educonnect.local',
    studentId: '21520042',
    username: 'thao_le',
    role: 'STUDENT',
    major: 'Trí tuệ Nhân tạo',
    bio: 'Năm cuối tìm hiểu NLP, RAG và hay chia sẻ kinh nghiệm phỏng vấn thực tập.',
    githubUrl: 'https://github.com/example-thao',
    linkedinUrl: 'https://linkedin.com/in/example-thao',
    skills: ['Python', 'PyTorch', 'FastAPI', 'Machine Learning'],
  },
  {
    key: 'mod',
    id: makeId('user', 5),
    email: 'mod.khanh@seed.educonnect.local',
    studentId: '20520009',
    username: 'mod_khanh',
    role: 'MODERATOR',
    major: 'An toàn Thông tin',
    bio: 'Điều phối viên cộng đồng EduConnect — hỗ trợ tài liệu ôn thi và hỏi đáp học thuật.',
    githubUrl: null,
    linkedinUrl: null,
    skills: ['Linux', 'Security', 'Networking'],
  },
  {
    key: 'admin',
    id: makeId('user', 6),
    email: 'admin@seed.educonnect.local',
    studentId: null,
    username: 'admin_edu',
    role: 'ADMIN',
    major: 'Quản trị hệ thống',
    bio: 'Tài khoản quản trị EduConnect.',
    githubUrl: null,
    linkedinUrl: null,
    skills: ['System Design', 'DevOps'],
  },
];

// 15 bài: 10 DISCUSSION + 5 QA (chia hết cho limit=5)
// Post 1, 2 (ẩn danh), 13 ưu tiên gán cho tài khoản --me nếu có
const SEED_POSTS = [
  {
    num: 1,
    type: 'DISCUSSION',
    authorKey: 'me',
    fallbackAuthor: 'minh',
    courseCode: 'SE347',
    isAnonymous: false,
    title: 'Kinh nghiệm dựng Next.js App Router gọi API NestJS mượt và ít request thừa',
    content:
      '<p>Khi ghép <strong>Next.js</strong> với <strong>NestJS</strong>, lỗi phổ biến nhất mình gặp là dùng <code>useSearchParams</code> mà quên bọc <code>&lt;Suspense&gt;</code> dẫn tới lỗi lúc build.</p><ul><li>Tách component search ra riêng rồi bọc Suspense.</li><li>Dùng <code>requestIdRef</code> để chặn response cũ ghi đè khi user đổi tab nhanh.</li><li>Đồng bộ bộ lọc lên URL query để F5 vẫn giữ nguyên trạng thái.</li></ul>',
    tags: ['nextjs', 'react'],
    createdAt: hoursAgo(1),
    updatedAt: hoursAgo(1),
  },
  {
    num: 11,
    type: 'QA',
    authorKey: 'hung',
    courseCode: 'IT003',
    isAnonymous: false,
    title: 'Cho hỏi khi nào nên dùng Merge Sort thay vì Quick Sort trong bài thi giữa kỳ IT003?',
    content:
      '<p>Mình đang ôn phần sắp xếp của môn <strong>Cấu trúc Dữ liệu và Giải thuật</strong>. Thầy nói cả hai đều có trường hợp O(n log n), vậy nếu đề yêu cầu ổn định (stable sort) và giới hạn worst-case thì chọn Merge Sort luôn đúng không?</p>',
    tags: ['dsa', 'c++'],
    createdAt: hoursAgo(3),
    updatedAt: hoursAgo(3),
  },
  {
    num: 2,
    type: 'DISCUSSION',
    authorKey: 'me',
    fallbackAuthor: 'linh',
    courseCode: 'IT001',
    isAnonymous: true,
    title: 'Góc tâm sự ẩn danh: lần đầu debug thiếu dấu chấm phẩy mất nguyên buổi tối',
    content:
      '<p>Cứ tưởng thuật toán sai, ngồi in từng biến ra màn hình suốt 2 tiếng. Hóa ra dư đúng 1 dấu <code>;</code> ngay sau câu lệnh <code>if</code> trong C++. Anh em năm nhất nhớ bật cảnh báo compiler lên nhé!</p>',
    tags: ['tip-hoc-tap'],
    createdAt: hoursAgo(6),
    updatedAt: hoursAgo(6),
  },
  {
    num: 3,
    type: 'DISCUSSION',
    authorKey: 'linh',
    courseCode: 'SE104',
    isAnonymous: false,
    title: 'Checklist chia task và viết SRS cho đồ án SE104 đỡ bị trễ deadline',
    content:
      '<p>Mình tổng hợp lại mẫu chia sprint 2 tuần cho nhóm 4 người làm đồ án môn <strong>Nhập môn Công nghệ Phần mềm</strong>.</p><blockquote>Chốt sớm API contract và wireframe trước khi code frontend song song.</blockquote><p>Mọi người tải file đính kèm bên dưới để tham khảo nhé.</p>',
    tags: ['do-an', 'react'],
    createdAt: hoursAgo(12),
    updatedAt: hoursAgo(8), // Đã chỉnh sửa
  },
  {
    num: 12,
    type: 'QA',
    authorKey: 'thao',
    courseCode: 'IS210',
    isAnonymous: true,
    title: 'Có cần học chuẩn hóa 3NF không hay cứ gom hết vào một bảng JSONB cho nhanh?',
    content:
      '<p>Nhóm mình làm đồ án <strong>IS210</strong>, đang phân vân nhét luôn bình luận và lịch sử điểm vào một cột JSONB trong bảng User để khỏi viết JOIN. Cách đó ổn không mọi người?</p>',
    tags: ['sql', 'postgresql'],
    createdAt: hoursAgo(20),
    updatedAt: hoursAgo(20),
  },
  {
    num: 4,
    type: 'DISCUSSION',
    authorKey: 'mod',
    courseCode: null,
    isAnonymous: false,
    title: 'Tổng hợp phương pháp ôn thi cuối kỳ hiệu quả cho sinh viên khối ngành CNTT',
    content:
      '<p>Mùa thi sắp tới rồi, mình chia sẻ lại quy trình ôn tập 3 tuần mà nhiều anh chị khóa trên áp dụng hiệu quả:</p><h3>Tuần 1: Rà soát đề cương &amp; gom tài liệu</h3><p>Liệt kê toàn bộ chương sẽ ra thi, đánh dấu phần trọng tâm thầy nhấn mạnh trên lớp. Đừng đọc lại slide từ đầu tới cuối một cách thụ động mà hãy gom các dạng bài tập lớn theo từng chủ đề để dễ đối chiếu.</p><h3>Tuần 2: Luyện đề cũ bấm giờ</h3><p>Chọn ít nhất 3–5 đề các năm trước, ngồi làm nghiêm túc không mở tài liệu. Mỗi câu sai hoặc ngập ngừng đều ghi ngắn gọn vào sổ tay lỗi sai kèm lý do vì sao mình chọn hướng đó.</p><h3>Tuần 3: Ôn ngược từ lỗi sai &amp; nghỉ ngơi</h3><p>Hai ngày trước khi thi chỉ xem lại sổ tay lỗi sai và các công thức cốt lõi, ngủ đủ giấc để đầu óc tỉnh táo khi đọc đề. Chúc các bạn một kỳ thi thật tốt!</p>',
    tags: ['on-thi', 'tip-hoc-tap'],
    createdAt: hoursAgo(30),
    updatedAt: hoursAgo(30),
  },
  {
    num: 5,
    type: 'DISCUSSION',
    authorKey: 'minh',
    courseCode: 'IT002',
    isAnonymous: false,
    title: 'Phân biệt nhanh Interface và Abstract Class trong Java qua ví dụ thực tế',
    content:
      '<p>Nhiều bạn hay nhầm khi làm bài thực hành OOP. Ngắn gọn:</p><ul><li><strong>Abstract Class</strong>: quan hệ <em>is-a</em>, chia sẻ state chung giữa các lớp con gần nhau.</li><li><strong>Interface</strong>: hợp đồng hành vi (<em>can-do</em>), 1 class implement được nhiều interface.</li></ul>',
    tags: ['java', 'on-thi'],
    createdAt: hoursAgo(48),
    updatedAt: hoursAgo(48),
  },
  {
    num: 13,
    type: 'QA',
    authorKey: 'me',
    fallbackAuthor: 'minh',
    courseCode: 'SE347',
    isAnonymous: false,
    title: 'Tại sao Prisma dùng cổng 6543 (?pgbouncer=true) lại chậm hơn cổng 5432 khi chạy NestJS?',
    content:
      '<p>Mình đo log SQL thấy bật <code>?pgbouncer=true</code> khiến mỗi câu SELECT bị kẹp thêm <code>BEGIN</code>, <code>DEALLOCATE ALL</code>, <code>COMMIT</code>. Có ai hiểu rõ khi nào nên dùng 6543 và khi nào nên dùng 5432 không?</p>',
    tags: ['prisma', 'postgresql'],
    createdAt: hoursAgo(60),
    updatedAt: hoursAgo(60),
  },
  {
    num: 6,
    type: 'DISCUSSION',
    authorKey: 'thao',
    courseCode: null,
    isAnonymous: false,
    title: 'Review nhanh vòng phỏng vấn thực tập Backend & AI mùa vừa rồi',
    content:
      '<p>Các câu hỏi lặp lại nhiều nhất gồm: indexing trong <strong>PostgreSQL</strong>, xử lý lỗi HTTP status code đúng chuẩn REST, độ phức tạp thuật toán và cách kể rõ phần đóng góp cá nhân trong <strong>đồ án</strong> trên GitHub.</p>',
    tags: ['tuyen-dung', 'do-an'],
    createdAt: hoursAgo(84),
    updatedAt: hoursAgo(84),
  },
  {
    num: 7,
    type: 'DISCUSSION',
    authorKey: 'hung',
    courseCode: 'IS210',
    isAnonymous: false,
    title: 'Mẹo đọc EXPLAIN ANALYZE và đánh composite index đúng thứ tự trong PostgreSQL',
    content:
      '<p>Nhớ quy tắc tiền tố bên trái (leftmost prefix): nếu hay lọc <code>WHERE courseId = ? ORDER BY createdAt DESC</code> thì nên tạo index <code>(courseId, createdAt DESC)</code> thay vì tách 2 index rời.</p><p>Mình đính kèm file ghi chú câu lệnh SQL kiểm tra index bên dưới.</p>',
    tags: ['sql', 'postgresql', 'prisma'],
    createdAt: hoursAgo(110),
    updatedAt: hoursAgo(105), // Đã chỉnh sửa
  },
  {
    num: 14,
    type: 'QA',
    authorKey: 'linh',
    courseCode: 'IT002',
    isAnonymous: false,
    title: 'Hỏi cách tránh lỗi ConcurrentModificationException khi xóa phần tử trong ArrayList Java?',
    content:
      '<p>Mình duyệt vòng lặp <code>for-each</code> trên <code>ArrayList</code> rồi gọi <code>list.remove(x)</code> thì bị văng exception. Mọi người hay dùng <code>Iterator</code> hay <code>removeIf</code>?</p>',
    tags: ['java'],
    createdAt: hoursAgo(140),
    updatedAt: hoursAgo(140),
  },
  {
    num: 8,
    type: 'DISCUSSION',
    authorKey: 'admin',
    courseCode: null,
    isAnonymous: false,
    title: 'Chào mừng bạn đến với EduConnect — hướng dẫn nhanh quy ước gắn thẻ và đăng bài',
    content:
      '<p>Để bảng tin gọn gàng và dễ tìm kiếm tài liệu:</p><ul><li>Chọn đúng loại <strong>Bài viết</strong> hoặc <strong>Hỏi &amp; Đáp</strong>.</li><li>Gắn đúng <strong>mã môn học</strong> và tối đa 5 thẻ ngắn gọn.</li><li>Giữ thái độ tôn trọng khi trao đổi học thuật (kể cả khi bật chế độ ẩn danh).</li></ul>',
    tags: ['tip-hoc-tap'],
    createdAt: hoursAgo(170),
    updatedAt: hoursAgo(170),
  },
  {
    num: 9,
    type: 'DISCUSSION',
    authorKey: 'minh',
    courseCode: 'IT003',
    isAnonymous: false,
    title: 'Tổng hợp đề cương ôn thi giữa kỳ IT003 và 15 bài quy hoạch động kinh điển',
    content:
      '<p>Mình đã gom toàn bộ dạng bài <strong>DSA</strong> hay ra thi giữa kỳ như Knapsack, LIS, LCS, BFS/DFS trên lưới và cây nhị phân tìm kiếm. Kèm theo bảng so sánh độ phức tạp thời gian/bộ nhớ và file PDF đề mẫu bên dưới.</p>',
    tags: ['dsa', 'on-thi', 'c++'],
    createdAt: hoursAgo(220),
    updatedAt: hoursAgo(220),
  },
  {
    num: 15,
    type: 'QA',
    authorKey: 'hung',
    courseCode: 'IT003',
    isAnonymous: false,
    title: 'Nên cài đặt Priority Queue bằng mảng hay dùng sẵn std::priority_queue trong bài thực hành?',
    content:
      '<p>Trong phần thực hành tuần 6, nếu đề chỉ nói "giải bài toán Dijkstra" thì dùng thẳng <code>std::priority_queue</code> của C++ được điểm tối đa không hay phải tự viết binary heap?</p>',
    tags: ['c++', 'tip-hoc-tap'],
    createdAt: hoursAgo(280),
    updatedAt: hoursAgo(280),
  },
  {
    num: 10,
    type: 'DISCUSSION',
    authorKey: 'linh',
    courseCode: 'SE104',
    isAnonymous: true,
    title: 'Chia sẻ nhỏ về cách giữ tinh thần khi nhóm đồ án bị lệch tiến độ',
    content:
      '<p>Kinh nghiệm cá nhân: thay vì đổ lỗi trong group chat, hãy họp nhanh 15 phút, chốt lại scope MVP cần có trước buổi báo cáo rồi chia lại đầu việc theo thế mạnh từng người.</p>',
    tags: ['do-an'],
    createdAt: hoursAgo(340),
    updatedAt: hoursAgo(340),
  },
];

// URL mock để test hiển thị tài liệu & nút giữ/xóa file khi sửa bài
// (không cần upload file thật lên Supabase Storage)
const SEED_DOCUMENTS = [
  {
    num: 1,
    postNum: 3,
    fileName: 'mau-srs-se104-v2.pdf',
    url: 'https://example.edu.vn/mock-docs/mau-srs-se104-v2.pdf',
    size: 482304,
  },
  {
    num: 2,
    postNum: 5,
    fileName: 'bang-so-sanh-interface-abstract.pdf',
    url: 'https://example.edu.vn/mock-docs/bang-so-sanh-interface-abstract.pdf',
    size: 262144,
  },
  {
    num: 3,
    postNum: 7,
    fileName: 'cheatsheet-postgres-index.sql.pdf',
    url: 'https://example.edu.vn/mock-docs/cheatsheet-postgres-index.sql.pdf',
    size: 745472,
  },
  {
    num: 4,
    postNum: 9,
    fileName: 'de-cuong-it003-giua-ky.pdf',
    url: 'https://example.edu.vn/mock-docs/de-cuong-it003-giua-ky.pdf',
    size: 1572864,
  },
];

// Post 14 cố ý để 0 bình luận để test trạng thái trống
const SEED_COMMENTS = [
  { num: 1, postNum: 1, authorKey: 'linh', isAnonymous: false, content: 'Cái vụ bọc Suspense cho useSearchParams mình cũng dính đúng 1 lần lúc deploy!', hAgo: 0.7 },
  { num: 2, postNum: 1, parentNum: 1, authorKey: 'hung', isAnonymous: false, content: 'Mẹo dùng requestIdRef rất đáng áp dụng cho ô search.', hAgo: 0.4 },
  { num: 3, postNum: 11, authorKey: 'minh', isAnonymous: false, content: 'Đúng rồi bạn, nếu cần stable sort và đảm bảo O(n log n) ở worst-case thì chọn Merge Sort (nhược điểm tốn O(n) bộ nhớ phụ).', hAgo: 2.2 },
  { num: 4, postNum: 11, parentNum: 3, authorKey: 'me', fallbackAuthor: 'thao', isAnonymous: false, content: 'Nhớ ghi thêm phần so sánh bộ nhớ phụ khi trình bày tự luận để khỏi mất điểm nhé.', hAgo: 1.5 },
  { num: 21, postNum: 11, parentNum: 4, authorKey: 'hung', isAnonymous: false, content: 'Cảm ơn hai bạn nhiều, mình ghi chú lại rồi!', hAgo: 1.0 },
  { num: 5, postNum: 2, authorKey: 'hung', isAnonymous: true, content: 'Cảnh kinh điển của năm nhất, bật -Wall -Wextra là cứu mạng.', hAgo: 4.5 },
  { num: 6, postNum: 3, authorKey: 'minh', isAnonymous: false, content: 'Cảm ơn Linh nhiều, file mẫu khá gọn và dễ chia task.', hAgo: 9.0 },
  { num: 7, postNum: 3, authorKey: 'me', fallbackAuthor: 'mod', isAnonymous: true, content: 'Nhóm mình cũng áp dụng sprint 2 tuần, thấy ổn hơn dồn cuối kỳ nhiều.', hAgo: 7.0 },
  { num: 8, postNum: 12, authorKey: 'hung', isAnonymous: false, content: 'Bình luận và điểm vẫn nên tách bảng chuẩn 3NF để đánh index, lọc và đảm bảo toàn vẹn khóa ngoại bạn ơi.', hAgo: 18.0 },
  { num: 9, postNum: 12, parentNum: 8, authorKey: 'minh', isAnonymous: false, content: 'Đồng ý, JSONB chỉ hợp với metadata linh hoạt ít JOIN.', hAgo: 16.5 },
  { num: 10, postNum: 4, authorKey: 'linh', isAnonymous: false, content: 'Lưu lại liền, sắp thi giữa kỳ rồi.', hAgo: 25.0 },
  { num: 11, postNum: 5, authorKey: 'thao', isAnonymous: false, content: 'Ví dụ dễ hiểu quá!', hAgo: 40.0 },
  { num: 12, postNum: 13, authorKey: 'hung', isAnonymous: false, content: 'Cổng 6543 là Transaction Pooler nên Prisma tắt prepared statement và bọc transaction. Server NestJS chạy liên tục thì dùng Session Pooler 5432 kèm connection_limit là hợp lý.', hAgo: 54.0 },
  { num: 13, postNum: 13, parentNum: 12, authorKey: 'mod', isAnonymous: false, content: 'Nhớ giữ connection_limit nhỏ khi dùng gói Free để tránh chạm trần kết nối nhé.', hAgo: 50.0 },
  { num: 14, postNum: 6, authorKey: 'linh', isAnonymous: false, content: 'Cảm ơn Thảo chia sẻ kinh nghiệm thực tế.', hAgo: 72.0 },
  { num: 15, postNum: 7, authorKey: 'minh', isAnonymous: false, content: 'Bài rất sát thực tế, thêm cả EXPLAIN (ANALYZE, BUFFERS) để xem thêm số trang đọc.', hAgo: 100.0 },
  { num: 16, postNum: 9, authorKey: 'hung', isAnonymous: false, content: 'Quá chất lượng luôn, cảm ơn Minh!', hAgo: 210.0 },
  { num: 17, postNum: 9, parentNum: 16, authorKey: 'linh', isAnonymous: false, content: 'Bảng độ phức tạp cuối bài cứu mình qua môn luôn.', hAgo: 200.0 },
  { num: 18, postNum: 9, authorKey: 'mod', isAnonymous: false, content: 'Đã ghim vào ghi chú nhóm ôn thi!', hAgo: 190.0 },
  { num: 19, postNum: 15, authorKey: 'minh', isAnonymous: false, content: 'Thường thầy cho dùng STL, nhưng bạn cứ hỏi lại giảng viên thực hành cho chắc.', hAgo: 260.0 },
  { num: 20, postNum: 10, authorKey: 'thao', isAnonymous: false, content: 'Họp nhanh cắt gọn scope đúng là cách thực tế nhất.', hAgo: 320.0 },
];

const SEED_ACCEPTED_ANSWERS = [
  { postNum: 11, commentNum: 3 },
  { postNum: 13, commentNum: 12 },
];

// Điểm ròng (DOWNVOTE = -1, các loại còn lại = +1):
// Post 9 (+5), Post 7 (+4), Post 4 (+3), Post 13 (+3), Post 3 (+2), ... , Post 12 (-1)
const SEED_REACTIONS = [
  // Post 9 (+5, TOP #1 dù đăng 9 ngày trước)
  { postNum: 9, userKey: 'linh', type: 'UPVOTE' },
  { postNum: 9, userKey: 'hung', type: 'LIKE' },
  { postNum: 9, userKey: 'thao', type: 'INSIGHTFUL' },
  { postNum: 9, userKey: 'mod', type: 'CELEBRATE' },
  { postNum: 9, userKey: 'admin', type: 'FUNNY' },

  // Post 7 (+4)
  { postNum: 7, userKey: 'minh', type: 'INSIGHTFUL' },
  { postNum: 7, userKey: 'linh', type: 'LIKE' },
  { postNum: 7, userKey: 'thao', type: 'UPVOTE' },
  { postNum: 7, userKey: 'mod', type: 'CELEBRATE' },

  // Post 4 (+3, 30h ago)
  { postNum: 4, userKey: 'minh', type: 'LIKE' },
  { postNum: 4, userKey: 'linh', type: 'INSIGHTFUL' },
  { postNum: 4, userKey: 'hung', type: 'CELEBRATE' },

  // Post 13 (+3, 60h ago — không dùng minh/me để tránh tự react)
  { postNum: 13, userKey: 'linh', type: 'UPVOTE' },
  { postNum: 13, userKey: 'hung', type: 'INSIGHTFUL' },
  { postNum: 13, userKey: 'thao', type: 'UPVOTE' },

  // Post 3 (+2)
  { postNum: 3, userKey: 'minh', type: 'LIKE' },
  { postNum: 3, userKey: 'mod', type: 'CELEBRATE' },

  // Post 5 (+2)
  { postNum: 5, userKey: 'linh', type: 'LIKE' },
  { postNum: 5, userKey: 'hung', type: 'INSIGHTFUL' },

  // Post 8 (+2)
  { postNum: 8, userKey: 'minh', type: 'LIKE' },
  { postNum: 8, userKey: 'thao', type: 'CELEBRATE' },

  // Post 10 (+2)
  { postNum: 10, userKey: 'minh', type: 'FUNNY' },
  { postNum: 10, userKey: 'hung', type: 'LIKE' },

  // Post 11 (+1)
  { postNum: 11, userKey: 'minh', type: 'UPVOTE' },

  // Post 2 (+1)
  { postNum: 2, userKey: 'hung', type: 'FUNNY' },

  // Post 6 (+1)
  { postNum: 6, userKey: 'linh', type: 'CELEBRATE' },

  // Post 15 (0: +1, -1)
  { postNum: 15, userKey: 'minh', type: 'UPVOTE' },
  { postNum: 15, userKey: 'thao', type: 'DOWNVOTE' },

  // Post 12 (-1: +1, -2 — test điểm âm)
  { postNum: 12, userKey: 'linh', type: 'UPVOTE' },
  { postNum: 12, userKey: 'minh', type: 'DOWNVOTE' },
  { postNum: 12, userKey: 'hung', type: 'DOWNVOTE' },
];

const SEED_ENROLLMENTS = [
  // IT003 (4 khi có me, 3 khi không)
  { userKey: 'minh', courseCode: 'IT003', semester: 'HK1 2025-2026', grade: '9.0' },
  { userKey: 'linh', courseCode: 'IT003', semester: 'HK1 2025-2026', grade: '8.5' },
  { userKey: 'hung', courseCode: 'IT003', semester: 'HK2 2025-2026', grade: 'A' },
  { userKey: 'me', courseCode: 'IT003', semester: 'HK1 2026-2027', grade: null },

  // SE347 (4 khi có me, 3 khi không)
  { userKey: 'linh', courseCode: 'SE347', semester: 'HK2 2025-2026', grade: 'A+' },
  { userKey: 'minh', courseCode: 'SE347', semester: 'HK2 2025-2026', grade: '8.5' },
  { userKey: 'thao', courseCode: 'SE347', semester: 'HK1 2026-2027', grade: null },
  { userKey: 'me', courseCode: 'SE347', semester: 'HK2 2025-2026', grade: '9.0' },

  // IS210 (3 khi có me, 2 khi không)
  { userKey: 'hung', courseCode: 'IS210', semester: 'HK1 2025-2026', grade: 'A+' },
  { userKey: 'minh', courseCode: 'IS210', semester: 'HK2 2025-2026', grade: 'B+' },
  { userKey: 'me', courseCode: 'IS210', semester: 'HK1 2026-2027', grade: null },

  // Các môn khác
  { userKey: 'linh', courseCode: 'SE104', semester: 'HK1 2025-2026', grade: '9.0' },
  { userKey: 'hung', courseCode: 'SE104', semester: 'HK2 2025-2026', grade: '8.0' },
  { userKey: 'minh', courseCode: 'IT001', semester: 'HK1 2025-2026', grade: 'A' },
  { userKey: 'hung', courseCode: 'IT001', semester: 'HK1 2025-2026', grade: 'B+' },
  { userKey: 'minh', courseCode: 'IT002', semester: 'HK2 2025-2026', grade: '8.5' },
  { userKey: 'thao', courseCode: 'MA006', semester: 'HK1 2025-2026', grade: '9.0' },
  { userKey: 'hung', courseCode: 'MA006', semester: 'HK1 2025-2026', grade: '7.5' },
  { userKey: 'hung', courseCode: 'IS201', semester: 'HK2 2025-2026', grade: 'A' },
];

const SEED_ACHIEVEMENTS = [
  { userKey: 'minh', title: 'Giải Nhì Olympic Tin học cấp trường', description: 'Bảng không chuyên thuật toán.', date: daysAgo(120) },
  { userKey: 'minh', title: 'Top 10 Hackathon Sinh viên', description: 'Xây dựng trợ lý tra cứu tài liệu môn học.', date: daysAgo(60) },
  { userKey: 'linh', title: 'Giải Nhất Thiết kế UI/UX EduApp', description: 'Hệ thống component responsive đa thiết bị.', date: daysAgo(90) },
  { userKey: 'thao', title: 'Học bổng Khuyến khích Học tập', description: 'HK2 2025-2026.', date: daysAgo(45) },
  { userKey: 'me', title: 'Hoàn thành MVP dự án EduConnect', description: 'Tối ưu truy vấn DB và chuyển sang region Singapore.', date: daysAgo(1) },
  { userKey: 'me', title: 'Thành viên tích cực cộng đồng Hỏi & Đáp', description: null, date: null },
];

// ===================== RESET CHỈ DỮ LIỆU SEED =====================

async function resetSeedData() {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_SEED_RESET !== 'true'
  ) {
    throw new Error(
      'Từ chối chạy --reset ở môi trường production (đặt ALLOW_SEED_RESET=true nếu chắc chắn).',
    );
  }

  console.log('Đang dọn dữ liệu mẫu (giữ nguyên tài khoản và bài viết tự tạo)...');

  await prisma.post.updateMany({
    where: { id: { startsWith: PREFIX.post } },
    data: { acceptedCommentId: null, isResolved: false },
  });

  const delReactions = await prisma.reaction.deleteMany({
    where: {
      OR: [
        { id: { startsWith: PREFIX.reaction } },
        { postId: { startsWith: PREFIX.post } },
      ],
    },
  });
  const delComments = await prisma.comment.deleteMany({
    where: {
      OR: [
        { id: { startsWith: PREFIX.comment } },
        { postId: { startsWith: PREFIX.post } },
      ],
    },
  });
  const delDocs = await prisma.document.deleteMany({
    where: {
      OR: [
        { id: { startsWith: PREFIX.document } },
        { postId: { startsWith: PREFIX.post } },
      ],
    },
  });
  const delPosts = await prisma.post.deleteMany({
    where: { id: { startsWith: PREFIX.post } },
  });
  const delEnrollments = await prisma.enrollment.deleteMany({
    where: { id: { startsWith: PREFIX.enrollment } },
  });
  const delAchievements = await prisma.achievement.deleteMany({
    where: { id: { startsWith: PREFIX.achievement } },
  });

  // Chỉ xóa Tag, Course, User seed nếu không còn dữ liệu thật tham chiếu tới
  const delTags = await prisma.tag.deleteMany({
    where: { id: { startsWith: PREFIX.tag }, posts: { none: {} } },
  });
  const delCourses = await prisma.course.deleteMany({
    where: {
      id: { startsWith: PREFIX.course },
      posts: { none: {} },
      enrollments: { none: {} },
    },
  });
  const delUsers = await prisma.user.deleteMany({
    where: {
      id: { startsWith: PREFIX.user },
      posts: { none: {} },
      comments: { none: {} },
      reactions: { none: {} },
      achievements: { none: {} },
      enrollments: { none: {} },
    },
  });

  console.log(
    `Đã dọn: ${delPosts.count} posts, ${delComments.count} comments, ${delReactions.count} reactions, ${delDocs.count} docs, ${delEnrollments.count} enrollments, ${delAchievements.count} achievements, ${delTags.count} tags, ${delCourses.count} courses, ${delUsers.count} users.`,
  );
}

// ===================== CHẠY SEED =====================

async function seed() {
  const start = performance.now();

  if (shouldReset) {
    await resetSeedData();
  }

  let meUser = null;
  if (mainEmail) {
    meUser = await prisma.user.findUnique({
      where: { email: mainEmail },
      select: { id: true, username: true, email: true },
    });
    if (!meUser) {
      throw new Error(
        `Không tìm thấy tài khoản "${mainEmail}" trong bảng User. Hãy đăng ký/đăng nhập 1 lần trên app để chạy POST /auth/sync trước.`,
      );
    }
    console.log(`Đang gắn thêm dữ liệu sở hữu cho tài khoản thật: ${meUser.username} (${meUser.email})`);
  }

  // 1. Courses (upsert theo code để không đụng nếu bạn đã tự tạo môn trùng mã)
  const courseByCode = new Map();
  for (const c of SEED_COURSES) {
    const saved = await prisma.course.upsert({
      where: { code: c.code },
      create: c,
      update: {},
    });
    courseByCode.set(c.code, saved);
  }

  // 2. Tags (upsert theo name)
  const tagByName = new Map();
  for (const t of SEED_TAGS) {
    const saved = await prisma.tag.upsert({
      where: { name: t.name },
      create: t,
      update: {},
    });
    tagByName.set(t.name, saved);
  }

  // 3. Users (upsert theo id cố định)
  const userByKey = new Map();
  for (const u of SEED_USERS) {
    const { key, ...userData } = u;
    const saved = await prisma.user.upsert({
      where: { id: userData.id },
      create: userData,
      update: {
        username: userData.username,
        bio: userData.bio,
        major: userData.major,
        skills: userData.skills,
        role: userData.role,
      },
    });
    userByKey.set(key, saved);
  }
  if (meUser) {
    userByKey.set('me', meUser);
  }

  const resolveUser = (authorKey, fallbackAuthor) =>
    userByKey.get(authorKey) ||
    (fallbackAuthor ? userByKey.get(fallbackAuthor) : null);

  // 4. Posts (upsert theo id cố định, gắn tags + course + timestamps)
  for (const p of SEED_POSTS) {
    const author = resolveUser(p.authorKey, p.fallbackAuthor);
    if (!author) continue;

    const postId = makeId('post', p.num);
    const courseId = p.courseCode ? courseByCode.get(p.courseCode)?.id ?? null : null;
    const tagRefs = p.tags
      .map((name) => tagByName.get(name)?.id)
      .filter(Boolean)
      .map((id) => ({ id }));

    await prisma.post.upsert({
      where: { id: postId },
      create: {
        id: postId,
        type: p.type,
        title: p.title,
        content: p.content,
        isAnonymous: p.isAnonymous,
        authorId: author.id,
        courseId,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        tags: { connect: tagRefs },
      },
      update: {
        type: p.type,
        title: p.title,
        content: p.content,
        isAnonymous: p.isAnonymous,
        authorId: author.id,
        courseId,
        tags: { set: tagRefs },
      },
    });
  }

  // 5. Documents, Comments, Reactions, Enrollments, Achievements (batch + skipDuplicates)
  const docRows = SEED_DOCUMENTS.map((d) => ({
    id: makeId('document', d.num),
    postId: makeId('post', d.postNum),
    fileName: d.fileName,
    url: d.url,
    size: d.size,
  }));
  const docRes = await prisma.document.createMany({
    data: docRows,
    skipDuplicates: true,
  });

  const insertedCommentIds = new Set();
  let pendingComments = SEED_COMMENTS.map((c) => ({
    ...c,
    id: makeId('comment', c.num),
    parentId: c.parentNum ? makeId('comment', c.parentNum) : null,
  }));
  let insertedCommentsCount = 0;

  while (pendingComments.length > 0) {
    const ready = pendingComments.filter(
      (c) => !c.parentNum || insertedCommentIds.has(c.parentId),
    );
    if (ready.length === 0) break;

    const batchRows = [];
    const batchIds = [];
    for (const c of ready) {
      const author = resolveUser(c.authorKey, c.fallbackAuthor);
      if (!author) continue;
      batchRows.push({
        id: c.id,
        postId: makeId('post', c.postNum),
        parentId: c.parentId,
        authorId: author.id,
        isAnonymous: c.isAnonymous,
        content: c.content,
        createdAt: hoursAgo(c.hAgo),
      });
      batchIds.push(c.id);
    }

    if (batchRows.length > 0) {
      const res = await prisma.comment.createMany({
        data: batchRows,
        skipDuplicates: true,
      });
      insertedCommentsCount += res.count;
    }

    for (const id of batchIds) {
      insertedCommentIds.add(id);
    }
    const readyIdSet = new Set(ready.map((c) => c.id));
    pendingComments = pendingComments.filter((c) => !readyIdSet.has(c.id));
  }

  for (const item of SEED_ACCEPTED_ANSWERS) {
    const postId = makeId('post', item.postNum);
    const commentId = makeId('comment', item.commentNum);
    const commentExists = await prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true, postId: true },
    });
    if (commentExists && commentExists.postId === postId) {
      await prisma.post.update({
        where: { id: postId },
        data: { acceptedCommentId: commentId, isResolved: true },
      });
    }
  }

  const reactionRows = [];
  const seenReaction = new Set();
  SEED_REACTIONS.forEach((r, idx) => {
    const user = userByKey.get(r.userKey);
    if (!user) return;
    const postId = makeId('post', r.postNum);
    const dedupeKey = `${user.id}:${postId}`;
    if (seenReaction.has(dedupeKey)) return;
    seenReaction.add(dedupeKey);

    reactionRows.push({
      id: makeId('reaction', idx + 1),
      postId,
      userId: user.id,
      type: r.type,
    });
  });
  const reactionRes = await prisma.reaction.createMany({
    data: reactionRows,
    skipDuplicates: true,
  });

  const enrollmentRows = [];
  SEED_ENROLLMENTS.forEach((e, idx) => {
    const user = userByKey.get(e.userKey);
    const course = courseByCode.get(e.courseCode);
    if (!user || !course) return;

    enrollmentRows.push({
      id: makeId('enrollment', idx + 1),
      userId: user.id,
      courseId: course.id,
      semester: e.semester,
      grade: e.grade,
    });
  });
  const enrollmentRes = await prisma.enrollment.createMany({
    data: enrollmentRows,
    skipDuplicates: true,
  });

  const achievementRows = [];
  SEED_ACHIEVEMENTS.forEach((a, idx) => {
    const user = userByKey.get(a.userKey);
    if (!user) return;

    achievementRows.push({
      id: makeId('achievement', idx + 1),
      userId: user.id,
      title: a.title,
      description: a.description,
      date: a.date,
    });
  });
  const achievementRes = await prisma.achievement.createMany({
    data: achievementRows,
    skipDuplicates: true,
  });

  const elapsedMs = Math.round(performance.now() - start);
  console.log('\nSeed hoàn tất trong', `${elapsedMs}ms`);
  console.log(
    `- Courses: ${SEED_COURSES.length} | Tags: ${SEED_TAGS.length} | Seed users: ${SEED_USERS.length} | Posts: ${SEED_POSTS.length}`,
  );
  console.log(
    `- Mới thêm: ${docRes.count} docs, ${insertedCommentsCount} comments, ${reactionRes.count} reactions, ${enrollmentRes.count} enrollments, ${achievementRes.count} achievements`,
  );
}

try {
  await seed();
} catch (error) {
  console.error('Seed thất bại:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}