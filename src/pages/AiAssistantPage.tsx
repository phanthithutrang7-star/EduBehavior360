import React, { useMemo, useState } from 'react';
import { Copy, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Card, FieldLabel, inputCls } from '../components/ui/Primitives';

const AI_TASKS = [
  { id: 'Tóm tắt hồ sơ vi phạm học sinh', prompt: 'Hãy tóm tắt khách quan tình hình điểm văn minh tháng và các lỗi vi phạm đã ghi nhận của học sinh này.' },
  { id: 'Phân tích xu hướng & tái phạm', prompt: 'Hãy phân tích xu hướng thời gian, môn học và các mã lỗi tái phạm từ lịch sử vi phạm để giáo viên nắm bắt nguyên nhân.' },
  { id: 'Gợi ý cách trao đổi với học sinh', prompt: 'Hãy gợi ý kịch bản trò chuyện 1-1 tôn trọng, lắng nghe giúp học sinh nhận diện lỗi vi phạm và chủ động điều chỉnh.' },
  { id: 'Gợi ý trao đổi với phụ huynh', prompt: 'Hãy soạn dàn ý trao đổi nhẹ nhàng, xây dựng với phụ huynh nhằm phối hợp nhắc nhở và hỗ trợ học sinh.' },
  { id: 'Soạn tin nhắn thông báo phụ huynh', prompt: 'Hãy soạn một mẫu thông báo gửi phụ huynh ngắn gọn, trung lập, lịch sự về điểm văn minh và lỗi vi phạm gần nhất.' },
  { id: 'Soạn mẫu cam kết khắc phục', prompt: 'Hãy soạn một bản cam kết khắc phục vi phạm cụ thể, dễ theo dõi để học sinh, GVCN và phụ huynh cùng thống nhất.' },
  { id: 'Tạo báo cáo tổng hợp BGH / GVCN', prompt: 'Hãy tạo bản báo cáo tổng hợp tình hình điểm văn minh, các mã lỗi phổ biến và khuyến nghị nhắc nhở cho lớp/trường.' },
];

export const AiAssistantPage: React.FC = () => {
  const {
    authToken,
    visibleStudents,
    selectedStudentId,
    studentMetricsMap,
    visibleViolations,
    visibleInterventions,
    visibleCommitments,
    addToast,
  } = useApp();

  const [studentId, setStudentId] = useState<string>(selectedStudentId || visibleStudents[0]?.id || 'ALL');
  const [selectedTask, setSelectedTask] = useState(AI_TASKS[0].id);
  const [customPrompt, setCustomPrompt] = useState(AI_TASKS[0].prompt);
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  const contextData = useMemo(() => {
    if (studentId === 'ALL') {
      const validViols = visibleViolations.filter((v) => v.status !== 'CANCELLED');
      const avg =
        visibleStudents.length > 0
          ? (
              visibleStudents.reduce((s, stu) => s + (studentMetricsMap[stu.id]?.currentScore ?? 100), 0) /
              visibleStudents.length
            ).toFixed(1)
          : '100.0';
      return `Phạm vi quản lý: ${visibleStudents.length} học sinh, điểm văn minh trung bình ${avg}/100, ${validViols.length} lượt vi phạm, ${visibleInterventions.length} kế hoạch phối hợp.`;
    }
    const stu = visibleStudents.find((s) => s.id === studentId);
    if (!stu) return '';
    const m = studentMetricsMap[stu.id];
    const viols = visibleViolations
      .filter((v) => v.studentId === stu.id && v.status !== 'CANCELLED')
      .map((v) => `- [${v.occurredAt.slice(0, 10)}] ${v.violationCode} (Cấp ${v.level}, -${v.pointsDeducted}đ, GV: ${v.reporterName}): ${v.violationNameVi}${v.repeatCount >= 2 ? ` [Lần ${v.repeatCount}/tháng]` : ''}`)
      .join('\n');
    const ints = visibleInterventions
      .filter((i) => i.studentId === stu.id)
      .map((i) => `- ${i.title} (Tiến độ ${i.progress}%): ${i.outcome || i.goal}`)
      .join('\n');
    const cmts = visibleCommitments
      .filter((c) => c.studentId === stu.id)
      .map((c) => `- Hạn ${c.dueDate} (${c.status}): ${c.content}`)
      .join('\n');

    return [
      `Học sinh: ${stu.fullName} (Mã: ${stu.studentCode}, Lớp ${stu.className} - ${stu.educationLevel}, GVCN: ${stu.homeroomTeacherName || 'N/A'})`,
      `Điểm văn minh tháng hiện tại: ${m?.currentScore ?? 100}/100 (Tháng trước: ${stu.previousMonthScore}/100, đã trừ -${m?.deductedThisMonth ?? 0}đ)`,
      `Lịch sử vi phạm:\n${viols || 'Không có'}`,
      `Phối hợp & Nhắc nhở:\n${ints || 'Chưa có'}`,
      `Cam kết:\n${cmts || 'Chưa có'}`,
    ].join('\n\n');
  }, [studentId, visibleStudents, studentMetricsMap, visibleViolations, visibleInterventions, visibleCommitments]);

  const handleRun = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!customPrompt.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          taskType: selectedTask,
          prompt: customPrompt,
          contextData,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || data.error) {
        setError(data.error || 'Không thể kết nối Trợ lý AI.');
      } else {
        setOutput(data.text || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172B4D] tracking-tight">Trợ lý AI Giáo dục</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Hỗ trợ giáo viên tóm tắt hồ sơ, phát hiện xu hướng, soạn nội dung trao đổi phụ huynh và xây dựng kế hoạch hỗ trợ nhân văn.
        </p>
      </div>

      {/* Ethical Guardrails Notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-[#EAF2FF] border border-blue-200/80 text-xs text-[#172B4D]">
        <ShieldCheck className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Nguyên tắc đạo đức AI của EduBehavior 360</p>
          <p className="text-slate-600 mt-0.5 leading-relaxed">
            AI chỉ đưa ra gợi ý tham khảo với ngôn ngữ trung lập, tôn trọng và hướng tới sự tiến bộ. AI không tự kết luận vi phạm, không tự quyết định kỷ luật và không tự động gửi thông báo ra ngoài.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls Column */}
        <Card className="lg:col-span-5 space-y-4">
          <div>
            <FieldLabel>Chọn đối tượng phân tích</FieldLabel>
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputCls}>
              <option value="ALL">Toàn bộ phạm vi lớp / trường</option>
              {visibleStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — Lớp {s.className} ({studentMetricsMap[s.id]?.currentScore ?? 100} đ)
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel>Chọn tác vụ hỗ trợ nhanh (9 mẫu chuyên sâu)</FieldLabel>
            <div className="grid grid-cols-1 gap-1.5 max-h-64 overflow-y-auto pr-1">
              {AI_TASKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTask(t.id);
                    setCustomPrompt(t.prompt);
                  }}
                  className={`text-left px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    selectedTask === t.id
                      ? 'border-[#3B82F6] bg-[#EAF2FF] text-[#172B4D]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t.id}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleRun} className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <FieldLabel required>Yêu cầu cụ thể cho Trợ lý AI</FieldLabel>
              <textarea
                rows={3}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                className={inputCls}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading || !customPrompt.trim()}>
              {loading ? (
                'Đang phân tích dữ liệu giáo dục...'
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Tạo gợi ý hỗ trợ
                </>
              )}
            </Button>
          </form>
        </Card>

        {/* Result Column */}
        <Card className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">Nội dung gợi ý từ Trợ lý AI</h2>
              <p className="text-xs text-slate-500">Thầy/cô luôn rà soát và điều chỉnh phù hợp với từng học sinh trước khi áp dụng</p>
            </div>
            {output && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  navigator.clipboard?.writeText(output);
                  addToast('success', 'Đã sao chép nội dung gợi ý.');
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                Sao chép
              </Button>
            )}
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 mb-4">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-3 py-8 animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="h-4 bg-slate-200 rounded w-full" />
              <div className="h-4 bg-slate-200 rounded w-5/6" />
              <div className="h-4 bg-slate-200 rounded w-2/3" />
            </div>
          ) : output ? (
            <div className="prose prose-sm max-w-none text-slate-700 whitespace-pre-wrap leading-relaxed flex-1">
              {output}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-slate-500">
              <Send className="w-8 h-8 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-[#172B4D]">Sẵn sàng hỗ trợ giáo viên</p>
              <p className="text-xs max-w-sm mt-1">
                Chọn học sinh hoặc toàn lớp bên trái, chọn mẫu tác vụ và nhấn "Tạo gợi ý hỗ trợ".
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
