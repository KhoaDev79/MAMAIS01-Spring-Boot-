import { describe, it, expect } from 'vitest';
import { isSpxTrackingUrl, isValidTrackingNumber, trackingNumberFromUrl, canEditTracking, customerTracking } from '@/utils/tracking';

describe('link tra cứu SPX', () => {
  it('chỉ nhận link https của spx.vn (kể cả tên miền con)', () => {
    expect(isSpxTrackingUrl('https://spx.vn/track?SPXVN061234567890')).toBe(true);
    expect(isSpxTrackingUrl(' https://www.spx.vn/track?x ')).toBe(true);
    for (const bad of ['http://spx.vn/track', 'https://spx.vn.evil.com/', 'https://evil.com/?spx.vn', 'javascript:alert(1)',
      'https://u:p@spx.vn/', 'spx.vn/track', '', null, `https://spx.vn/${'a'.repeat(500)}`]) {
      expect(isSpxTrackingUrl(bad)).toBe(false);
    }
  });

  it('mã vận đơn: tùy chọn, chữ số gạch ngang; đoán từ link', () => {
    expect(isValidTrackingNumber('')).toBe(true);
    expect(isValidTrackingNumber('spxvn0612')).toBe(true);
    expect(isValidTrackingNumber('có dấu')).toBe(false);
    expect(trackingNumberFromUrl('https://spx.vn/track?spxvn061234567890')).toBe('SPXVN061234567890');
    expect(trackingNumberFromUrl('https://spx.vn/track')).toBe('');
  });

  it('gắn link cho đơn đã xác nhận / đang giao / đã giao; khách không thấy link khi đơn hủy hoặc link lạ', () => {
    expect(['pending', 'confirmed', 'shipping', 'completed', 'cancelled'].filter((s) => canEditTracking({ orderStatus: s })))
      .toEqual(['confirmed', 'shipping', 'completed']);
    const url = 'https://spx.vn/track?SPXVN1';
    expect(customerTracking({ orderStatus: 'shipping', trackingUrl: url, trackingNumber: 'SPXVN1' })).toEqual({ url, number: 'SPXVN1' });
    expect(customerTracking({ orderStatus: 'cancelled', trackingUrl: url })).toBeNull();
    expect(customerTracking({ orderStatus: 'shipping', trackingUrl: 'https://evil.com' })).toBeNull();
    expect(customerTracking({ orderStatus: 'shipping' })).toBeNull();
  });
});
