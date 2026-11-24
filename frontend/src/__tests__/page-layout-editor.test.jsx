import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, fireEvent, screen, cleanup, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({
  getPageLayoutAPI: vi.fn(),
  savePageLayoutAPI: vi.fn(),
  clearPageLayoutAPI: vi.fn(),
}));
vi.mock('@/api/pageLayoutApi', () => api);
vi.mock('@/api/uploadApi', () => ({
  getSiteImagesAPI: vi.fn(() => Promise.resolve({ data: { images: { 'story.summer': 'https://res.cloudinary.com/x/da-thay.jpg' } } })),
  uploadImageAPI: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const { default: PageLayoutEditor } = await import('@/components/admin/components/PageLayoutEditor');

afterEach(cleanup);
beforeEach(() => {
  api.getPageLayoutAPI.mockResolvedValue({ data: { layout: null } });
  api.savePageLayoutAPI.mockResolvedValue({ data: { success: true } });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

const { defaultSiteImage } = await import('@/lib/siteImages');

const saveButton = () => screen.getByRole('button', { name: 'Lưu bố cục' });

describe('Trình xếp bố cục The New', () => {
  it('chưa xếp → hiện bố cục mặc định, ảnh The New là ảnh dự phòng trong code (không lấy ảnh đã thay)', async () => {
    render(<PageLayoutEditor page="the-new" />);
    expect(await screen.findByText(/Đang dùng/)).toBeTruthy();
    expect(screen.getByText(/bố cục mặc định/)).toBeTruthy();
    expect(screen.getAllByText('Ảnh / video bìa toàn màn hình').length).toBeGreaterThan(0);
    // chưa sửa gì → không lưu được
    expect(saveButton().disabled).toBe(true);
    // mở khối bìa → ảnh dự phòng cố định trong code (ảnh The New quản lý ở Product Grid)
    fireEvent.click(screen.getAllByRole('button', { name: /Sửa/ })[0]);
    expect(screen.getByAltText('Khối #1 — ảnh 1').getAttribute('src')).toBe(defaultSiteImage('story.summer'));
  });

  it('thêm khối mới chưa có ảnh → báo lỗi, không lưu được; xóa khối đó → lưu được, gửi đúng dữ liệu', async () => {
    render(<PageLayoutEditor page="the-new" />);
    await screen.findByText(/Đang dùng/);
    const before = screen.getAllByRole('listitem').length;

    fireEvent.click(screen.getByRole('button', { name: /^Thêm khối$/ }));
    fireEvent.click(screen.getByRole('button', { name: /2 ảnh dọc cạnh nhau/ }));
    expect(screen.getAllByRole('listitem').length).toBe(before + 1);
    expect(screen.getByText('Còn 2 ảnh chưa tải lên')).toBeTruthy();
    expect(saveButton().disabled).toBe(true);

    const items = screen.getAllByRole('listitem');
    fireEvent.click(within(items[items.length - 1]).getByRole('button', { name: 'Xóa khối' }));
    // ẩn khối đầu → vẫn lưu, khối mang hidden: true
    fireEvent.click(within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Ẩn khối' }));
    expect(saveButton().disabled).toBe(false);
    fireEvent.click(saveButton());
    await waitFor(() => expect(api.savePageLayoutAPI).toHaveBeenCalled());
    const [page, blocks] = api.savePageLayoutAPI.mock.calls[0];
    expect(page).toBe('the-new');
    expect(blocks).toHaveLength(before);
    expect(blocks[0]).toMatchObject({ type: 'hero', hidden: true, title: 'Nouvelle Vague' });
    expect(blocks[0].media[0].url).toMatch(/^https:\/\//);
    expect(blocks[0]).not.toHaveProperty('key');
  });

  it('đổi kiểu lưới 2 cột (6 ảnh) sang lưới 4 cột → làm tròn lên 8 ô, báo thiếu 2 ảnh', async () => {
    render(<PageLayoutEditor page="the-new" />);
    await screen.findByText(/Đang dùng/);
    const grid = screen.getAllByRole('listitem')[1];
    fireEvent.click(within(grid).getByRole('button', { name: /Đổi kiểu/ }));
    fireEvent.click(screen.getByRole('button', { name: /Ảnh dọc ghép 4 cột/ }));
    expect(within(screen.getAllByRole('listitem')[1]).getByText('Còn 2 ảnh chưa tải lên')).toBeTruthy();
  });

  it('áp dụng mẫu → khối mới dùng lại ảnh đang có, lưu được ngay', async () => {
    render(<PageLayoutEditor page="the-new" />);
    await screen.findByText(/Đang dùng/);
    fireEvent.click(screen.getByRole('button', { name: /Tối giản/ }));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(saveButton().disabled).toBe(false);
  });
});

