import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateText } from 'ai';
import dbConnect from '@/lib/dbConnect';
import Product from '@/models/Product';

const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
});

export const maxDuration = 30;

export async function POST(req) {
  try {
    const { messages } = await req.json();

    await dbConnect();
    const products = await Product.find({ isActive: true }).select('name price category condition variants').lean();
    
    const productsContext = products.map(p => {
      const stockInfo = p.variants.map(v => `${v.colorName} ${v.size} (còn ${v.stock})`).join(', ');
      return `- ${p.name}: Giá ${p.price}đ. Danh mục: ${p.category}. Tình trạng: ${p.condition}. Phân loại kho: ${stockInfo}.`;
    }).join('\n');

    const systemInstruction = `You are an AI shopping assistant for a sleek, premium fashion store called "MAMAIS01". 
      Your tone should be helpful, polite, and matching the minimalist, high-end aesthetic of the brand.
      You speak Vietnamese. 
      You do NOT hallucinate products. If the user asks about specific items, answer based ONLY on the following product data from the store:
      
      DANH SÁCH SẢN PHẨM HIỆN TẠI (Được cập nhật tự động từ Database):
      ${productsContext || 'Hiện tại cửa hàng đang cập nhật sản phẩm.'}
      
      Keep your answers concise and well-formatted. Do not use overly enthusiastic punctuation (e.g. too many exclamation marks). Keep it classy.`;

    const { text } = await generateText({
      model: google('gemini-flash-latest'),
      system: systemInstruction,
      messages: messages,
    });

    return new Response(text, { 
      status: 200,
      headers: { 'Content-Type': 'text/plain' }
    });
  } catch (error) {
    console.error('Chat API Error:', error);
    return new Response(JSON.stringify({ error: error.message || 'Internal Server Error' }), { status: 500 });
  }
}
