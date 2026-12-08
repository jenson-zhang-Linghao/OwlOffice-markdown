import type { Language } from './i18n'

export const samples: Record<Language, { name: string; markdown: string }> = {
  'zh-CN': {
    name: '项目协作指南',
    markdown: `# 项目协作指南

用一份文档对齐**目标、进度和决定**。

---

## 开始之前

- 把项目背景和交付目标写在开头。
- 用任务列表记录分工和待办事项。
- 把需要团队确认的内容放进引用块。

> 每一项任务都应该有明确的负责人。

## 本周计划

- [x] 确认项目范围
- [ ] 准备第一版提案
- [ ] 安排团队评审

## 交付节点

| 阶段 | 产出 |
| --- | --- |
| 准备 | 项目简报 |
| 评审 | 第一版提案 |
`,
  },
  en: {
    name: 'Project collaboration guide',
    markdown: `# Project collaboration guide

Keep **goals, progress, and decisions** in one document.

---

## Getting started

- Start with the project context and what you plan to deliver.
- Use a task list to assign work and track what is left.
- Put decisions that need team input in a blockquote.

> Give each task a clear owner.

## This week's plan

- [x] Confirm the project scope
- [ ] Prepare a first draft
- [ ] Schedule a team review

## Milestones

| Stage | Deliverable |
| --- | --- |
| Planning | Project brief |
| Review | First proposal |
`,
  },
}
