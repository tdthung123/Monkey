import { expect, expectNoOverflow, test } from './support';

const pages = [
  ['/', /Bé vui học/],
  ['/danh-cho-phu-huynh', /phụ huynh/i],
  ['/danh-cho-giao-vien', /giáo viên/i],
  ['/chinh-sach-quyen-rieng-tu', /Quyền riêng tư/],
  ['/dieu-khoan', /Điều khoản/],
  ['/hoi-dap', /Hỏi đáp|Câu hỏi/],
  ['/dang-nhap', /Đăng nhập/],
  ['/dang-ky', /Tạo tài khoản|Đăng ký/],
  ['/dang-ky-giao-vien', /giáo viên/i],
  ['/quen-mat-khau', /Quên mật khẩu/],
] as const;

test.describe('trang công khai', () => {
  for (const [path, heading] of pages) {
    test(`mở ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
      await expectNoOverflow(page, path);
    });
  }

  test('trang không tồn tại có lối về trang chủ', async ({ page }) => {
    await page.goto('/khong-co-trang-nay');
    await expect(page.getByRole('link', { name: /trang chủ/i }).first()).toBeVisible();
  });

  test('khu vực cần đăng nhập chuyển về trang đăng nhập', async ({ page }) => {
    for (const path of ['/phu-huynh', '/giao-vien', '/quan-tri', '/be']) {
      await page.goto(path);
      await page.waitForURL(/\/(dang-nhap|phu-huynh\/cho-be-hoc|$)/);
      expect(new URL(page.url()).pathname).not.toBe(path);
    }
  });

  test('đổi ngôn ngữ sang tiếng Anh', async ({ page }) => {
    await page.goto('/dang-nhap');
    await page
      .getByRole('button', { name: /EN|English/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Log in|Sign in/);
  });
});
