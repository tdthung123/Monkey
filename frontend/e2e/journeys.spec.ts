import type { Page } from '@playwright/test';

import {
  apiGet,
  apiToken,
  env,
  expect,
  expectNoOverflow,
  login,
  logout,
  mailLink,
  newPassword,
  test,
  uniq,
} from './support';

/**
 * The main journeys across the four roles, in order, against a real backend:
 * parent sign-up → onboarding → child learns → teacher sign-up and verification →
 * class, join code, assignment → admin authoring and review → AI suggestions → privacy.
 * Each run creates its own accounts, so runs and projects never share state.
 */
test.describe.configure({ mode: 'serial' });

const tag = uniq();
const parent = { email: `phuhuynh.${tag}@e2e.test`, password: newPassword(), pin: '2580' };
const teacher = { email: `giaovien.${tag}@e2e.test`, password: newPassword() };
const admin = { email: env('E2E_ADMIN_EMAIL'), password: env('E2E_ADMIN_PASSWORD') };
const reviewer = { email: env('E2E_ADMIN2_EMAIL'), password: env('E2E_ADMIN_PASSWORD') };
const childName = 'Bin';
const lessonTitle = '[Demo] Đếm hình tròn';
const newLessonTitle = `Bài E2E ${tag}`;
let childId = '';
let classroomName = '';

async function enterChildMode(page: Page) {
  await page.goto('/phu-huynh/cho-be-hoc');
  await page.getByRole('button', { name: new RegExp(childName) }).click();
  await expect(page.getByText(`Chào ${childName}!`)).toBeVisible();
}

async function exitChildMode(page: Page) {
  await page.goto('/be');
  await page.getByRole('button', { name: 'Thoát (dành cho người lớn)' }).click();
  for (const digit of '1111') await page.getByRole('button', { name: digit, exact: true }).click();
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByText('Mã PIN không đúng.')).toBeVisible();
  for (const digit of parent.pin) {
    await page.getByRole('button', { name: digit, exact: true }).click();
  }
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByRole('heading', { name: /Xin chào/ })).toBeVisible();
}

/** Plays the demo counting lesson: count the circles, tap the number. */
async function playCountingLesson(page: Page) {
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  const list = page.getByRole('list', { name: /Đếm/ });
  for (let question = 0; question < 3; question++) {
    await expect(page.getByText('Có bao nhiêu hình tròn?')).toBeVisible();
    await expect(list.getByRole('button').first()).toBeVisible();
    const count = await list.getByRole('button').count();
    await page.getByRole('button', { name: String(count), exact: true }).click();
    if (question < 2) {
      // The next question shows a different number of circles.
      await expect(list.getByRole('button')).not.toHaveCount(count);
    }
  }
  await expect(page.getByText(/Bé được một hình dán!|Bé làm xong rồi/)).toBeVisible();
}

test('phụ huynh đăng ký, xác minh email và thiết lập lần đầu', async ({ page, request }) => {
  await page.goto('/dang-ky');
  await page.getByLabel('Họ và tên').fill('Phụ huynh E2E');
  await page.getByLabel('Email', { exact: true }).fill(parent.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(parent.password);
  await page.getByRole('checkbox', { name: /Điều khoản/ }).check();
  await page.getByRole('checkbox', { name: /Chính sách/ }).check();
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.getByText('Kiểm tra hộp thư của bạn')).toBeVisible();

  // Not verified yet: signed in, with a banner to verify first.
  await login(page, parent.email, parent.password);
  await expect(page.getByText(/chưa được xác minh/)).toBeVisible();
  await logout(page);

  await page.goto(await mailLink(parent.email, '/xac-minh-email'));
  await expect(page.getByText('Email đã được xác minh')).toBeVisible();

  await login(page, parent.email, parent.password);
  await page.getByRole('link', { name: 'Hoàn tất thiết lập' }).first().click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Đồng ý và tiếp tục' }).click();
  await page.getByLabel('Biệt danh của bé').fill(childName);
  await page.getByLabel('Tháng và năm sinh').fill('2021-09');
  await page.locator('label:has(input[value="bear"])').click();
  await page.getByRole('button', { name: 'Tạo hồ sơ' }).click();
  await page.getByLabel('Mã PIN mới').fill(parent.pin);
  await page.getByLabel('Nhập lại mã PIN').fill(parent.pin);
  await page.getByLabel('Mật khẩu tài khoản').fill(parent.password);
  await page.getByRole('button', { name: 'Lưu mã PIN' }).click();
  await expect(page.getByText('Xong rồi!')).toBeVisible();
  await expectNoOverflow(page, 'onboarding');

  // Reload keeps the session (refresh cookie).
  await page.goto('/phu-huynh');
  await page.reload();
  await expect(page.getByText(childName, { exact: true }).first()).toBeVisible();

  const token = await apiToken(request, parent.email, parent.password);
  const children = await apiGet<{ id: string }[]>(request, token, '/children');
  childId = children[0].id;
});

test('bé học một bài, phụ huynh thấy tiến độ', async ({ page }) => {
  await login(page, parent.email, parent.password);
  await enterChildMode(page);
  await expectNoOverflow(page, 'child home');
  await page.getByRole('link', { name: 'Chọn chủ đề' }).click();
  await page.locator('a[href="/be/chu-de/math"]').click();
  await page.getByText(lessonTitle).click();
  await playCountingLesson(page);

  // Child mode survives a reload and keeps adult pages out of reach.
  await page.goto('/phu-huynh');
  await expect(page.getByText(`Chào ${childName}!`)).toBeVisible();
  await exitChildMode(page);

  await page.goto(`/phu-huynh/tre/${childId}`);
  // The chart must render under the production CSP (no inline styles or eval).
  await page.getByRole('tab', { name: 'Biểu đồ' }).click();
  await expect(page.locator('.recharts-surface').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Lịch sử' }).click();
  await page
    .getByRole('link', { name: new RegExp(lessonTitle.replace(/[[\]]/g, '\\$&')) })
    .first()
    .click();
  await expect(page.getByText('Câu 1').first()).toBeVisible();
  await expectNoOverflow(page, 'result detail');
});

test('giáo viên đăng ký, quản trị xác minh, giáo viên tạo lớp', async ({ page }) => {
  await page.goto('/dang-ky-giao-vien');
  await page.getByLabel('Họ và tên').fill('Cô giáo E2E');
  await page.getByLabel('Email', { exact: true }).fill(teacher.email);
  await page.getByLabel('Trường mầm non').fill('Trường Mầm non E2E');
  await page.getByLabel('Mật khẩu', { exact: true }).fill(teacher.password);
  await page.getByRole('checkbox', { name: /Điều khoản/ }).check();
  await page.getByRole('checkbox', { name: /Chính sách/ }).check();
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.getByText('Kiểm tra hộp thư của bạn')).toBeVisible();
  await page.goto(await mailLink(teacher.email, '/xac-minh-email'));
  await expect(page.getByText('Email đã được xác minh')).toBeVisible();

  await login(page, teacher.email, teacher.password);
  await expect(page.getByText('Tài khoản đang chờ xác minh')).toBeVisible();

  await logout(page);
  await login(page, admin.email, admin.password);
  await page.goto('/quan-tri/nguoi-dung?tab=pending');
  const row = page.locator('li', { hasText: teacher.email });
  await row.getByRole('button', { name: 'Xác minh' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác minh' }).click();
  await expect(row).toHaveCount(0);

  await logout(page);
  await login(page, teacher.email, teacher.password);
  await expect(page.getByRole('heading', { name: 'Tổng quan lớp học' })).toBeVisible();
  classroomName = `Lớp Chồi ${tag}`;
  await page.getByRole('button', { name: 'Tạo lớp' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên lớp').fill(classroomName);
  await dialog.getByLabel('Độ tuổi của lớp').selectOption('4-5');
  await dialog.getByRole('button', { name: 'Tạo lớp' }).click();
  await page.waitForURL(/\/giao-vien\/lop\/[^/?]+\?tab=invite/);
  await expect(page.getByRole('heading', { name: 'Mã lớp' })).toBeVisible();
  await expectNoOverflow(page, 'classroom invite');
});

test('phụ huynh vào lớp bằng mã, giáo viên giao bài, bé làm bài cô giao', async ({
  page,
  request,
}) => {
  const teacherToken = await apiToken(request, teacher.email, teacher.password);
  const rooms = await apiGet<
    { results?: { name: string; join_code: string }[] } | { name: string; join_code: string }[]
  >(request, teacherToken, '/teacher/classrooms');
  const list = Array.isArray(rooms) ? rooms : (rooms.results ?? []);
  const room = list.find((r) => r.name === classroomName);
  expect(room, 'classroom').toBeTruthy();

  await login(page, parent.email, parent.password);
  await page.goto('/phu-huynh/giao-vien');
  await page.getByLabel('Mã lớp').fill(room!.join_code);
  await page.getByRole('button', { name: 'Kiểm tra mã' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(classroomName)).toBeVisible();
  await dialog.getByLabel('Bé tham gia lớp').selectOption({ label: childName });
  await dialog.getByRole('switch', { name: /Xem chi tiết/ }).check();
  await page.getByRole('button', { name: 'Đồng ý kết nối' }).click();
  await expect(page.getByText('Đã kết nối với lớp học.').first()).toBeVisible();

  await logout(page);
  await login(page, teacher.email, teacher.password);
  await page.getByRole('link', { name: classroomName }).first().click();
  await page.getByRole('tab', { name: 'Trẻ trong lớp' }).click();
  await expect(page.getByText(childName).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Bài giao' }).click();
  await page.getByRole('link', { name: 'Giao bài mới' }).click();
  await page.getByLabel('Tìm theo tên').fill('Đếm hình tròn');
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await page.getByRole('radio', { name: /Đếm hình tròn/ }).check();
  await page.getByRole('button', { name: 'Giao bài', exact: true }).click();
  await expect(page.getByText('Đã giao bài.').first()).toBeVisible();

  await logout(page);
  await login(page, parent.email, parent.password);
  await enterChildMode(page);
  await page.getByRole('link', { name: 'Bài cô giao' }).click();
  await page.getByText(lessonTitle).first().click();
  await playCountingLesson(page);

  await logout(page);
  await login(page, teacher.email, teacher.password);
  await page.getByRole('link', { name: classroomName }).first().click();
  await page.getByRole('tab', { name: 'Bài giao' }).click();
  await page.getByRole('link', { name: 'Kết quả' }).first().click();
  await expect(page.getByText(childName).first()).toBeVisible();
  await expect(page.getByText(/Đã làm|Hoàn thành/).first()).toBeVisible();
  await expectNoOverflow(page, 'assignment results');
});

test('quản trị soạn bài, người khác duyệt, bé thấy bài mới', async ({ page }) => {
  await login(page, admin.email, admin.password);
  await page.goto('/quan-tri/bai-hoc/moi');
  await page.getByLabel('Tiêu đề').fill(newLessonTitle);
  await page.getByLabel('Kỹ năng', { exact: true }).selectOption('math_counting');
  await page.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await page.waitForURL(/\/quan-tri\/bai-hoc\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Thêm hoạt động' }).click();
  const activity = page.getByRole('dialog');
  await activity.getByLabel('Câu hỏi đọc cho bé').fill('Bé chọn đáp án đúng nhé');
  await activity.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('1. Bé chọn đáp án đúng nhé')).toBeVisible();
  await page.getByRole('button', { name: 'Gửi duyệt' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Gửi duyệt' }).click();
  await expect(page.getByText('Đã gửi duyệt.').first()).toBeVisible();

  // The author cannot approve their own work.
  await page.goto('/quan-tri/duyet');
  await page.getByRole('link', { name: new RegExp(newLessonTitle) }).click();
  await page.getByRole('button', { name: 'Duyệt và xuất bản' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Duyệt và xuất bản' }).click();
  await expect(page.getByText(/khác người soạn|không thể tự duyệt/i).first()).toBeVisible();

  await logout(page);
  await login(page, reviewer.email, reviewer.password);
  await page.goto('/quan-tri/duyet');
  await page.getByRole('link', { name: new RegExp(newLessonTitle) }).click();
  await page.getByRole('button', { name: 'Duyệt và xuất bản' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Duyệt và xuất bản' }).click();
  await expect(page.getByText('Đã xuất bản.').first()).toBeVisible();

  await logout(page);
  await login(page, parent.email, parent.password);
  await enterChildMode(page);
  await page.goto('/be/chu-de/math');
  await expect(page.getByText(newLessonTitle)).toBeVisible();
  await exitChildMode(page);
});

test('gợi ý AI chỉ dùng kết quả học khi phụ huynh đồng ý', async ({ page }) => {
  await login(page, parent.email, parent.password);
  await page.goto(`/phu-huynh/tre/${childId}/goi-y`);
  await expect(page.getByText(/Phân tích AI đang tắt/)).toBeVisible();
  await expect(page.getByText('Theo độ tuổi').first()).toBeVisible();

  await page.goto('/phu-huynh/quyen-rieng-tu');
  await page
    .getByRole('switch', { name: new RegExp(childName) })
    .first()
    .check();
  await expect(page.getByText('Đã lưu.').first()).toBeVisible();

  await page.goto(`/phu-huynh/tre/${childId}/goi-y`);
  await expect(page.getByText(/Phân tích AI đang tắt/)).toHaveCount(0);
  await expect(page.getByText(/Dựa trên \d+ lượt/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Ẩn' }).first().click();
  await expect(page.getByText('Đã ẩn gợi ý này.').first()).toBeVisible();
  await expectNoOverflow(page, 'recommendations');

  await enterChildMode(page);
  await page.getByRole('link', { name: /Hôm nay học gì/ }).click();
  await expect(page.locator('main li a').first()).toBeVisible();
  await exitChildMode(page);

  await logout(page);
  await login(page, admin.email, admin.password);
  await page.goto('/quan-tri/cau-hinh-ai');
  await page.getByRole('tab', { name: 'Chạy thử' }).click();
  await page.getByRole('button', { name: 'Chạy kịch bản' }).click();
  await expect(page.getByText(/Cả 8 kịch bản đều đạt/)).toBeVisible();
});

test('phụ huynh xuất dữ liệu và rút đồng ý AI', async ({ page }) => {
  await login(page, parent.email, parent.password);
  await page.goto('/phu-huynh/quyen-rieng-tu');
  await page.getByRole('button', { name: 'Xuất dữ liệu' }).click();
  await page.getByRole('dialog').getByLabel('Mật khẩu tài khoản').fill(parent.password);
  await page.getByRole('dialog').getByRole('button', { name: 'Xuất dữ liệu' }).click();
  await expect(page.getByText('Đã gửi yêu cầu xuất dữ liệu.')).toBeVisible();
  await page.reload();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải về' }).first().click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.(json|zip)$/);

  await page
    .getByRole('switch', { name: new RegExp(childName) })
    .first()
    .uncheck();
  await expect(page.getByText('Đã lưu.').first()).toBeVisible();
  await page.goto(`/phu-huynh/tre/${childId}/goi-y`);
  await expect(page.getByText(/Phân tích AI đang tắt/)).toBeVisible();
});
