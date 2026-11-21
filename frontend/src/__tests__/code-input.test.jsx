import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, screen, cleanup } from '@testing-library/react';

afterEach(cleanup);
import CodeInput from '@/components/auth/CodeInput';

describe('CodeInput (6 ô nhập mã)', () => {
  it('vẽ 6 ô, mỗi ô 1 số đã nhập', () => {
    const { container } = render(<CodeInput label="Mã" value="482" onChange={() => {}} />);
    const boxes = container.querySelectorAll('[aria-hidden="true"] > div');
    expect(boxes.length).toBe(6);
    expect([...boxes].map((b) => b.textContent).join('|')).toBe('4|8|2|||');
  });

  it('dán mã có ký tự lạ / dài hơn 6 số → chỉ giữ 6 chữ số', () => {
    const onChange = vi.fn();
    render(<CodeInput label="Mã" value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Mã'), { target: { value: '48 29-15 77' } });
    expect(onChange).toHaveBeenCalledWith('482915');
  });

  it('ô nhập thật hỗ trợ tự điền mã từ Mail / SMS', () => {
    render(<CodeInput label="Mã" value="" onChange={() => {}} />);
    const input = screen.getByLabelText('Mã');
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input.getAttribute('inputmode')).toBe('numeric');
  });
});
