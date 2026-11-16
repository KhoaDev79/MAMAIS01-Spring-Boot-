/** Biến thể duy nhất của sản phẩm không chia size (khớp Product.ONE_SIZE ở backend). */
export const ONE_SIZE = 'ONE SIZE';

/** Dòng "Size X" để hiển thị cho khách; sản phẩm không chia size → chuỗi rỗng (không hiện chữ "Size ONE SIZE"). */
export const sizeText = (size, prefix = 'Size ') => (!size || size === ONE_SIZE ? '' : `${prefix}${size}`);
