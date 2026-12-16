import { DismissibleTip } from '../components/DismissibleTip';
import { GUIDE_TIPS } from '../data/guideTips';
import type { useDismissibleTips } from '../hooks/useDismissibleTips';
import type { useMotionPipeline } from '../hooks/useMotionPipeline';

interface ArchitecturePageProps {
  pipeline: ReturnType<typeof useMotionPipeline>;
  tips: ReturnType<typeof useDismissibleTips>;
}

const PIPELINE_MODULES = [
  {
    index: '01',
    name: 'Video Understanding · 视频理解',
    owner: 'Gemini VLM (Server-Side)',
    summary: '识别舞蹈风格、节拍速度、动作阶段起止时间与遮挡风险；不负责逐帧数值关节坐标。',
  },
  {
    index: '02',
    name: 'Pose Extraction · 姿态提取',
    owner: '关键点测量层',
    summary: '提取全身关节坐标 (x, y, z, visibility) 与精确时间戳，区分图像归一化坐标与人体局部坐标。',
  },
  {
    index: '03',
    name: 'Motion Processing · 动作归一化与重定向',
    owner: 'Python 后端运动学引擎',
    summary: '以髋部中心归一化尺度、求解相对关节角、修复低置信度异常帧、按策略适配目标角色比例。',
  },
  {
    index: '04',
    name: 'Character Animation Engine · 矢量动画引擎',
    owner: 'SVG Asset / Rig / Runtime 分层',
    summary: '骨骼驱动为主、贝塞尔路径变形与弹簧阻尼为辅，保证头发、裙摆与刚体关节自然连贯。',
  },
  {
    index: '05',
    name: 'Rendering · 渲染与视频合成',
    owner: 'Canvas 光栅化 + Python FFmpeg',
    summary: '按目标帧率时间轴重采样插值，支持透明 Alpha 通道与 MP4 / WebM 独立视频编码输出。',
  },
];

const LONG_TERM_PRINCIPLES = [
  '动作理解与角色渲染彻底解耦，避免逐帧重新生成图像导致的闪烁与角色漂移。',
  'VLM 负责语义理解，Pose 模型负责坐标测量，程序在中间层完成角度求解与约束。',
  'Motion Data v1.0 作为独立数字资产，支持跨模型替换、跨角色复用与独立编辑回放。',
  '保留节奏波峰与停顿顿挫，避免全局强平滑破坏舞蹈爆发力。',
];

export function ArchitecturePage({ pipeline, tips }: ArchitecturePageProps) {
  const tip = GUIDE_TIPS.arch_blueprint;

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--vd-ink)]">
          VectorDance AI 技术架构与设计原则
        </h1>
        <p className="text-sm text-[var(--vd-ink-muted)] mt-1">
          核心链路：Video → Pose Estimation → Motion Data → Retargeting → SVG Runtime → Rendering
        </p>
      </div>

      <DismissibleTip
        title={tip.title}
        body={tip.body}
        visible={tips.isVisible(tip.id)}
        onDismiss={() => tips.dismissTip(tip.id)}
      />

      <section className="divide-y divide-[var(--vd-border)] border border-[var(--vd-border)] rounded-xl bg-[var(--vd-surface)]">
        {PIPELINE_MODULES.map((mod) => (
          <div key={mod.index} className="p-5 grid md:grid-cols-12 gap-4 items-baseline">
            <div className="md:col-span-4">
              <span className="font-mono-tabular text-xs text-[var(--vd-accent)] font-medium">
                {mod.index}
              </span>
              <h2 className="text-base font-semibold text-[var(--vd-ink)] mt-0.5">{mod.name}</h2>
            </div>
            <div className="md:col-span-3 text-xs text-[var(--vd-ink-muted)]">{mod.owner}</div>
            <p className="md:col-span-5 text-sm text-[var(--vd-ink-muted)] leading-relaxed">
              {mod.summary}
            </p>
          </div>
        ))}
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <section className="p-5 rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] space-y-3">
          <h2 className="text-base font-semibold text-[var(--vd-ink)]">长期技术原则</h2>
          <ul className="space-y-2.5 text-sm text-[var(--vd-ink-muted)]">
            {LONG_TERM_PRINCIPLES.map((item, idx) => (
              <li key={idx} className="pb-2 border-b border-[var(--vd-border)] last:border-b-0 last:pb-0">
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="p-5 rounded-xl bg-[var(--vd-surface)] border border-[var(--vd-border)] space-y-3">
          <h2 className="text-base font-semibold text-[var(--vd-ink)]">运行环境能力</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-[var(--vd-border)]">
              <dt className="text-[var(--vd-ink-muted)]">Python 运动学后端</dt>
              <dd className="font-mono-tabular text-[var(--vd-ink)]">
                {pipeline.backendHealth ? pipeline.backendHealth.runtime : '连接检查中'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--vd-border)]">
              <dt className="text-[var(--vd-ink-muted)]">FFmpeg 视频编码器</dt>
              <dd className="font-mono-tabular text-[var(--vd-ink)]">
                {pipeline.backendHealth?.renderer.ffmpeg_available ? '可用 (MP4 / WebM)' : 'WebM 模式'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[var(--vd-ink-muted)]">VLM 视频语义引擎</dt>
              <dd className="font-mono-tabular text-[var(--vd-ink)]">Gemini Multimodal</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
