import { useNavigate } from 'react-router-dom'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'

const TOPICS = [
  {
    tag: 'top20_must_know',
    emoji: '🎯',
    title: '你最应该知道的20个交规现实',
    subtitle: '考试必出 · 路上必用',
    accent: '#5B9D93',
    bg: '#f0faf9',
    border: '#5B9D93',
  },
  {
    tag: 'top10_tickets',
    emoji: '🚔',
    title: '最容易被开罚单的10个错误',
    subtitle: '交警最爱 · 一犯就扣分',
    accent: '#ef4444',
    bg: '#fff5f5',
    border: '#fca5a5',
  },
  {
    tag: 'exam_traps',
    emoji: '🪤',
    title: '考试最爱设的那些坑',
    subtitle: '答错一个 · 后悔半天',
    accent: '#d97706',
    bg: '#fffbeb',
    border: '#fcd34d',
  },
  {
    tag: 'newcomer_traps',
    emoji: '🌐',
    title: '新移民必看：这些你在国内没学过',
    subtitle: '安省专属规则 · 别被坑了',
    accent: '#7c3aed',
    bg: '#f5f3ff',
    border: '#c4b5fd',
  },
  {
    tag: 'police_favorites',
    emoji: '👮',
    title: '交警最喜欢拦的那几种人',
    subtitle: '酒驾毒驾 · G1违规 · 超速',
    accent: '#1d4ed8',
    bg: '#eff6ff',
    border: '#93c5fd',
  },
  {
    tag: 'sharing_road',
    emoji: '🚲',
    title: '和他们共用一条路',
    subtitle: '行人 · 单车 · 摩托 · 大货车',
    accent: '#059669',
    bg: '#f0fdf4',
    border: '#6ee7b7',
  },
  {
    tag: 'highway_rules',
    emoji: '🛣️',
    title: '高速公路上的那些规矩',
    subtitle: '加速道 · 出口 · HOV · 抛锚',
    accent: '#0891b2',
    bg: '#ecfeff',
    border: '#67e8f9',
  },
  {
    tag: 'bad_weather',
    emoji: '🌧️',
    title: '下雪下雨还是要开车怎么办',
    subtitle: '大雾 · 暴风雪 · 打滑 · 涉水',
    accent: '#4f46e5',
    bg: '#eef2ff',
    border: '#a5b4fc',
  },
  {
    tag: 'intersection_rules',
    emoji: '🚦',
    title: '路口到底谁先走',
    subtitle: '四向停牌 · 无控路口 · 左转让行',
    accent: '#dc2626',
    bg: '#fff1f2',
    border: '#fca5a5',
  },
  {
    tag: 'parking_rules',
    emoji: '🅿️',
    title: '你停的那个地方是真的能停吗',
    subtitle: '坡道停车 · 禁停距离 · 平行入位',
    accent: '#9333ea',
    bg: '#faf5ff',
    border: '#d8b4fe',
  },
  {
    tag: 'speed_limits',
    emoji: '⚡',
    title: '这里到底能开多快',
    subtitle: '城区 · 高速 · 学校区 · 恶劣天气',
    accent: '#ea580c',
    bg: '#fff7ed',
    border: '#fdba74',
  },
  {
    tag: 'aggressive_driving',
    emoji: '😤',
    title: '路怒症和你怎么应对',
    subtitle: '跟车太近 · 强行超车 · 拒绝对视',
    accent: '#be123c',
    bg: '#fff1f2',
    border: '#fda4af',
  },
  {
    tag: 'distracted_driving',
    emoji: '📱',
    title: '手机不放下你会吃亏的',
    subtitle: '红灯也不行 · 疲劳驾驶',
    accent: '#374151',
    bg: '#f9fafb',
    border: '#9ca3af',
  },
  {
    tag: 'vehicle_safety',
    emoji: '🔧',
    title: '开上路之前你的车准备好了吗',
    subtitle: '注册 · 保险 · 日行灯 · 拖车',
    accent: '#064e3b',
    bg: '#ecfdf5',
    border: '#6ee7b7',
  },
]

export default function StudyModePage() {
  const navigate = useNavigate()

  const go = (tag) => {
    navigate(`/quiz?mode=normal&type=road_rule&topicTag=${tag}&limit=20`)
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col" style={{ background: 'var(--bg-page)' }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-4">

        {/* Header */}
        <div>
          <button
            onClick={() => navigate('/quiz-hub')}
            className="text-xs font-medium mb-3 flex items-center gap-1 active:opacity-60"
            style={{ color: 'var(--text-muted)' }}>
            ← 返回
          </button>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>专题学习</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            选一个专题，把这本MTO手册翻一遍
          </p>
        </div>

        {/* Callout */}
        <div className="rounded-2xl px-4 py-3 flex items-start gap-3"
          style={{ backgroundColor: '#f0faf9', border: '1.5px solid #5B9D93' }}>
          <span style={{ fontSize: 20, lineHeight: 1, marginTop: 2 }}>💡</span>
          <p className="text-xs leading-relaxed" style={{ color: '#0f5c54' }}>
            每个专题都是核心考点，答完会告诉你在哪一页——你能很快找到感觉的。
          </p>
        </div>

        {/* Topic grid */}
        <div className="flex flex-col gap-2">
          {TOPICS.map((t) => (
            <button
              key={t.tag}
              onClick={() => go(t.tag)}
              className="w-full text-left rounded-2xl p-4 flex items-center gap-4 active:opacity-75 transition-opacity"
              style={{ backgroundColor: t.bg, border: `2px solid ${t.border}` }}>

              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ backgroundColor: 'rgba(255,255,255,0.7)' }}>
                {t.emoji}
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm leading-snug" style={{ color: t.accent }}>
                  {t.title}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {t.subtitle}
                </p>
              </div>

              <span style={{ color: t.accent, fontSize: 18, flexShrink: 0 }}>›</span>
            </button>
          ))}
        </div>

      </main>

      <BottomBar />
    </div>
  )
}
