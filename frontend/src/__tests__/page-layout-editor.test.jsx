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
const SHOP = [
  { _id: 'p1', name: 'Áo khoác A', images: ['https://res.cloudinary.com/x/a1.jpg', 'https://res.cloudinary.com/x/a2.jpg'] },
  { _id: 'p2', name: 'Quần B', images: ['https://res.cloudinary.com/x/b1.jpg'] },
];
vi.mock('@/api/productApi', () => ({
  getFeaturedProductsAPI: vi.fn(() => Promise.resolve({ data: { products: [SHOP[1]] } })),
  getProductsAPI: vi.fn(() => Promise.resolve({ data: { products: SHOP } })),
  getProductByIdAPI: vi.fn((id) => Promise.resolve({ data: { product: SHOP.find((p) => p._id === id) } })),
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

  it('sản phẩm tự chọn: lưới 2×2 chọn sản phẩm + ảnh của nó trong shop; dải vuốt ngang thêm sản phẩm → gửi đúng dữ liệu', async () => {
    render(<PageLayoutEditor page="the-new" />);
    await screen.findByText(/Đang dùng/);
    const stripIndex = screen.getAllByRole('listitem').findIndex((li) => within(li).queryByText('Dải sản phẩm vuốt ngang'));
    expect(stripIndex).toBeGreaterThan(-1);

    // Dải vuốt ngang: thêm 1 sản phẩm (Quần B, ảnh duy nhất)
    let strip = screen.getAllByRole('listitem')[stripIndex];
    fireEvent.click(within(strip).getByRole('button', { name: 'Sửa' }));
    strip = screen.getAllByRole('listitem')[stripIndex];
    // chưa chọn món nào → thấy danh sách đang tự lấy
    expect(await within(strip).findByText(/Đang tự lấy 2 sản phẩm/)).toBeTruthy();
    // bấm "+ Thêm sản phẩm" → mở ngay bảng chọn
    fireEvent.click(within(strip).getByRole('button', { name: '+ Thêm sản phẩm' }));
    fireEvent.click(await screen.findByRole('button', { name: /Quần B/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Ảnh 1/ }));

    // Đổi sang lưới 2×2 ở khối khác: khối đầu tiên sau dải (đổi kiểu) → chọn Áo khoác A, ảnh thứ 2
    const gridIndex = stripIndex + 1;
    fireEvent.click(within(screen.getAllByRole('listitem')[gridIndex]).getByRole('button', { name: /Đổi kiểu/ }));
    fireEvent.click(screen.getByRole('button', { name: /4 sản phẩm lưới 2×2/ }));
    const grid = screen.getAllByRole('listitem')[gridIndex];
    if (!within(grid).queryAllByRole('button', { name: 'Chọn sản phẩm' }).length) {
      fireEvent.click(within(grid).getByRole('button', { name: 'Sửa' }));
    }
    const slots = within(screen.getAllByRole('listitem')[gridIndex]).getAllByRole('button', { name: 'Chọn sản phẩm' });
    expect(slots).toHaveLength(4);
    fireEvent.click(slots[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Áo khoác A/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Ảnh 2/ }));

    fireEvent.click(saveButton());
    await waitFor(() => expect(api.savePageLayoutAPI).toHaveBeenCalled());
    const blocks = api.savePageLayoutAPI.mock.calls.at(-1)[1];
    expect(blocks[stripIndex].media).toEqual([{ url: 'https://res.cloudinary.com/x/b1.jpg', caption: '', product: 'p2' }]);
    expect(blocks[gridIndex]).toMatchObject({ type: 'productsGrid', count: 4 });
    expect(blocks[gridIndex].media).toHaveLength(4);
    expect(blocks[gridIndex].media[0]).toMatchObject({ product: 'p1', url: 'https://res.cloudinary.com/x/a2.jpg' });
    expect(blocks[gridIndex].media[1]).toMatchObject({ product: '', url: '' });
  });

  it('dải vuốt ngang: "Chỉnh danh sách này" → các sản phẩm đang tự lấy thành ô để đổi / xóa', async () => {
    render(<PageLayoutEditor page="the-new" />);
    await screen.findByText(/Đang dùng/);
    const idx = screen.getAllByRole('listitem').findIndex((li) => within(li).queryByText('Dải sản phẩm vuốt ngang'));
    fireEvent.click(within(screen.getAllByRole('listitem')[idx]).getByRole('button', { name: 'Sửa' }));
    const edit = await within(screen.getAllByRole('listitem')[idx]).findByRole('button', { name: /Chỉnh danh sách này/ });
    await waitFor(() => expect(edit.disabled).toBe(false));
    fireEvent.click(edit);
    const strip = screen.getAllByRole('listitem')[idx];
    // nổi bật (Quần B) trước, rồi hàng mới (Áo khoác A)
    expect(within(strip).getAllByRole('button', { name: 'Đổi sản phẩm / ảnh' })).toHaveLength(2);
    fireEvent.click(within(strip).getByRole('button', { name: /ô 1: xóa/ }));
    fireEvent.click(saveButton());
    await waitFor(() => expect(api.savePageLayoutAPI).toHaveBeenCalled());
    expect(api.savePageLayoutAPI.mock.calls.at(-1)[1][idx].media).toEqual([
      { url: 'https://res.cloudinary.com/x/a1.jpg', caption: '', product: 'p1' },
    ]);
  });
});
