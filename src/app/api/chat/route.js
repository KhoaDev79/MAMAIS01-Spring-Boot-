import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export async function POST(req) {
  try {
    const { messages } = await req.json();

    if (!process.env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'Chưa cấu hình API Key cho Chatbot' }), { 
        status: 500, 
        headers: { 'Content-Type': 'application/json' } 
      });
    }

    const tools = [
      {
        functionDeclarations: [
          {
            name: "searchProducts",
            description: "Tìm kiếm thông tin sản phẩm (tồn kho, size, giá, loại quần áo) từ cơ sở dữ liệu của shop.",
            parameters: {
              type: "OBJECT",
              properties: {
                search: {
                  type: "STRING",
                  description: "Từ khóa tên sản phẩm (ví dụ: 'áo thun', 'jacket', 'jean')."
                },
                sizes: {
                  type: "STRING",
                  description: "Size sản phẩm (ví dụ: 'S', 'M', 'L', 'XL')."
                },
                category: {
                  type: "STRING",
                  description: "Danh mục (ví dụ: 'TEES', 'SHORTS', 'SHIRTS', 'PANTS', 'HOODIES', 'SWEATERS', 'OUTERWEAR', 'ACCESSORIES')."
                },
                availability: {
                  type: "STRING",
                  description: "Trạng thái tồn kho. Giá trị: 'in-stock', 'out-of-stock'."
                }
              }
            }
          }
        ]
      }
    ];

    // Use latest Gemini Flash model
    const model = genAI.getGenerativeModel({ 
      model: "gemini-flash-latest",
      tools: tools,
      systemInstruction: "Bạn là nhân viên tư vấn ảo của thương hiệu thời trang MAMAIS01. Hãy trả lời ngắn gọn, lịch sự, nhiệt tình và thân thiện bằng tiếng Việt. Nếu khách hỏi về áo nào còn hàng, size áo, hay bất kỳ thông tin sản phẩm nào, BẮT BUỘC dùng công cụ searchProducts để lấy dữ liệu thực tế rồi mới trả lời. KHÔNG ĐƯỢC tự bịa ra dữ liệu."
    });

    // Format messages for Gemini (it expects { role: 'user'|'model', parts: [{text: string}] })
    const formattedHistory = messages.slice(0, -1).map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    const latestMessage = messages[messages.length - 1].content;

    const contents = [...formattedHistory, { role: "user", parts: [{ text: latestMessage }] }];

    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          const result = await model.generateContentStream({ contents });
          
          let functionCallFound = false;
          let funcName = '';
          let funcArgs = null;
          let assistantParts = [];

          for await (const chunk of result.stream) {
            const calls = typeof chunk.functionCalls === 'function' ? chunk.functionCalls() : chunk.functionCalls;
            if (calls && calls.length > 0) {
              functionCallFound = true;
              funcName = calls[0].name;
              funcArgs = calls[0].args;
              if (chunk.candidates && chunk.candidates.length > 0) {
                assistantParts.push(...chunk.candidates[0].content.parts);
              }
            } else if (!functionCallFound) {
              try {
                const chunkText = chunk.text();
                if (chunkText) {
                  if (chunk.candidates && chunk.candidates.length > 0) {
                    assistantParts.push(...chunk.candidates[0].content.parts);
                  }
                  controller.enqueue(encoder.encode(chunkText));
                }
              } catch (e) {
                // Ignore chunks without text
              }
            }
          }

          if (functionCallFound && funcName === 'searchProducts') {
            contents.push({ role: "model", parts: assistantParts });

            const apiParams = new URLSearchParams();
            if (funcArgs.search) apiParams.set('search', funcArgs.search);
            if (funcArgs.sizes) apiParams.set('sizes', funcArgs.sizes);
            if (funcArgs.category) apiParams.set('category', funcArgs.category);
            if (funcArgs.availability) apiParams.set('availability', funcArgs.availability);
            apiParams.set('limit', '5');
            
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
            let apiData = [];
            try {
              const resp = await fetch(`${apiUrl}/products?${apiParams.toString()}`, {
                headers: { 'ngrok-skip-browser-warning': 'true' },
              });
              const json = await resp.json();
              if (json.products && json.products.length > 0) {
                apiData = json.products.map(p => ({
                  name: p.name,
                  price: p.price,
                  inStock: p.inStock,
                  category: p.category,
                  sizes: p.sizes,
                  gender: p.gender
                }));
              } else {
                apiData = { message: "Không tìm thấy sản phẩm nào phù hợp với yêu cầu." };
              }
            } catch(e) {
              apiData = { error: "Không thể kết nối đến cơ sở dữ liệu." };
            }

            contents.push({
              role: "user",
              parts: [{
                functionResponse: {
                  name: 'searchProducts',
                  response: { products: apiData }
                }
              }]
            });

            const nextResult = await model.generateContentStream({ contents });

            for await (const chunk of nextResult.stream) {
              try {
                const chunkText = chunk.text();
                if (chunkText) {
                  controller.enqueue(encoder.encode(chunkText));
                }
              } catch (e) {
                // Ignore chunks without text
              }
            }
          }
          
          controller.close();
        } catch (err) {
          console.error("Stream Error:", err);
          let errorMessage = "Đã xảy ra lỗi hệ thống khi xử lý.";
          if (err.message && (err.message.includes("429") || err.message.toLowerCase().includes("quota"))) {
            errorMessage = "Đã đạt giới hạn số lượng tin nhắn miễn phí của AI (Google Gemini). Vui lòng đợi khoảng 1-2 phút và thử lại nhé!";
          }
          controller.enqueue(encoder.encode(errorMessage));
          controller.close();
        }
      }
    });

    return new Response(readableStream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    console.error('Chat API Error:', error);
    
    // Check for quota exceeded error
    let errorMessage = 'Lỗi hệ thống. Vui lòng thử lại sau.';
    if (error.message?.includes('429') || error.message?.toLowerCase().includes('quota')) {
      errorMessage = 'Đã đạt giới hạn tin nhắn miễn phí của Google. Vui lòng đợi 1 phút và thử lại.';
    }

    return new Response(JSON.stringify({ error: errorMessage, details: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
