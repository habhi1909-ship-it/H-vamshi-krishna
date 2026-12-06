// 作品集数据（双语）。5 大板块 → 点击展开作品详情。
// 纯数据驱动：增删板块 / 作品只改本文件，Works.jsx 仅负责渲染。
//
// 板块字段：
//   id        唯一标识（用于 framer layoutId 共享元素动画）
//   no        编号 '01'…'05'
//   title     板块标题
//   tagline   索引行右侧一句话
//   items[]   扁平作品列表：{ name, meta?, tags?, link? }
//             点击 item 弹出全屏详情，可补充可选媒体/文案字段：
//             { image?, video?, year?, desc? }（缺省时媒体用占位、简介回退 meta/标签）
//   groups[]  分组作品（与 items 二选一）：{ heading, items: string[] }
//   awards[]  奖项 chip（可选）
//   footer    底部技术/备注一行（可选）

export interface WorkListItem {
  name: string
  meta?: string
  tags?: string[]
  link?: string
  slug?: string
}

export interface WorkGroup {
  heading: string
  items: string[]
}

export interface WorkSection {
  id: string
  no: string
  title: string
  tagline: string
  items?: WorkListItem[]
  groups?: WorkGroup[]
  awards?: string[]
  footer?: string
}

export interface WorksLang {
  title: string
  closeLabel: string
  openLabel: string
  hint: string
  awardsLabel: string
  visitLabel: string
  detailPlaceholder: string
  phImageLabel: string
  phButtonLabel: string
  countLabel: (n: number) => string
  sections: WorkSection[]
}

// The language toggle is hidden, so zh reuses the English copy.
// Items without a matching src/content/works/<slug>.md open the shared placeholder detail.
const WORKS_EN: WorksLang = {
  title: 'Works',
  closeLabel: 'Back',
  openLabel: 'Explore',
  hint: 'Keep scrolling',
  awardsLabel: 'Awards',
  visitLabel: 'Visit site',
  detailPlaceholder: 'Your work description',
  phImageLabel: 'Image / Video',
  phButtonLabel: 'Link button',
  countLabel: (n) => `${n} works`,
  sections: [
    {
      id: 'design',
      no: '01',
      title: 'Design Projects',
      tagline: 'Revit · Rhino · AutoCAD · SketchUp',
      items: [{ name: 'Project title', meta: 'Add your project' }],
    },
    {
      id: 'competitions',
      no: '02',
      title: 'Competitions',
      tagline: 'NASA · Solar Decathlon India',
      items: [
        { name: 'NASA HUDCO Trophy', meta: '2025' },
        { name: 'Solar Decathlon India', meta: '2026' },
      ],
    },
    {
      id: 'visualisation',
      no: '03',
      title: 'Visualisation',
      tagline: 'Lumion · Twinmotion · Photoshop',
      items: [{ name: 'Project title', meta: 'Add your project' }],
    },
    {
      id: 'photography',
      no: '04',
      title: 'Photography',
      tagline: '@abhi.perspective',
      items: [
        { name: '@abhi.perspective', meta: 'Instagram', link: 'https://www.instagram.com/abhi.perspective/' },
      ],
    },
  ],
}

export const WORKS: Record<'zh' | 'en', WorksLang> = {
  zh: WORKS_EN,
  en: WORKS_EN,
}

// 板块配图（横向画廊每张卡片左侧的整高封面），按板块 id 填路径，放到 public/works/covers/ 下。
// 缺图时左栏用大编号渐变占位，放入图片后在此登记即可点亮。
export const SECTION_COVERS: Record<string, string> = {}

// 统计一个板块的作品数（items 或 groups 求和），用于索引行 hover 显示
export function sectionCount(section: WorkSection): number {
  if (section.items) return section.items.length
  if (section.groups) return section.groups.reduce((n, g) => n + g.items.length, 0)
  return 0
}
