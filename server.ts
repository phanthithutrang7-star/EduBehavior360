import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION = `Bạn là Trợ lý AI Giáo dục của hệ thống EduBehavior 360 — một nền tảng quản lý, theo dõi và phát triển hành vi học sinh theo định hướng nhân văn (Behavior Management + Student Support + Positive Growth).

NGUYÊN TẮC BẮT BUỘC:
1. Chỉ đưa ra gợi ý tham khảo cho giáo viên và nhà trường.
2. KHÔNG tự kết luận vi phạm, KHÔNG tự quyết định hình thức kỷ luật.
3. KHÔNG gán nhãn định kiến tiêu cực cho học sinh (tuyệt đối tránh các từ như "học sinh cá biệt", "học sinh xấu", "hư hỏng").
4. Luôn sử dụng ngôn ngữ tiếng Việt trung lập, tôn trọng, mang tính giáo dục, thấu cảm, hướng tới hỗ trợ và ghi nhận sự tiến bộ.
5. Trình bày rõ ràng bằng các tiêu đề và gạch đầu dòng mạch lạc, dễ áp dụng thực tế trong trường học.
6. Cuối mỗi phản hồi luôn có 1 dòng lưu ý ngắn gọn: "Lưu ý: Nội dung trên là gợi ý hỗ trợ giáo dục để thầy/cô tham khảo và điều chỉnh phù hợp với thực tế học sinh."`;

app.post('/api/ai/assist', async (req, res) => {
  try {
    const { taskType, prompt, contextData } = req.body as {
      taskType?: string;
      prompt?: string;
      contextData?: string;
    };

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return res.status(400).json({ error: 'Vui lòng cung cấp nội dung yêu cầu.' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong Settings > Secrets.',
      });
    }

    const combinedPrompt = [
      taskType ? `Loại hỗ trợ: ${taskType}` : '',
      contextData ? `Dữ liệu ngữ cảnh thực tế từ hệ thống EduBehavior 360:\n${contextData}` : '',
      `Yêu cầu của giáo viên:\n${prompt.slice(0, 4000)}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: combinedPrompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    const text = response.text;
    if (!text) {
      return res.status(502).json({ error: 'Không nhận được phản hồi từ mô hình AI. Vui lòng thử lại.' });
    }

    return res.json({ text });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI.';
    console.error('[AI Assist Error]', message);
    return res.status(500).json({ error: `Không thể xử lý yêu cầu AI: ${message}` });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduBehavior 360 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
