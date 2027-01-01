import { createRouter, createWebHistory } from 'vue-router'

import HomeView from '../views/HomeView.vue'
import { ensureAuthReady } from '../composables/useAuth.js'

// 除首页外按路由懒加载，避免首屏一次性打包全部专项与题库代码
const SubjectView = () => import('../views/SubjectView.vue')
const SubjectPaperView = () => import('../views/SubjectPaperView.vue')
const MathArithView = () => import('../views/MathArithView.vue')
const ChineseHanziView = () => import('../views/ChineseHanziView.vue')
const TemplatesView = () => import('../views/TemplatesView.vue')
const TemplateDetailView = () => import('../views/TemplateDetailView.vue')
const ContactView = () => import('../views/ContactView.vue')
const LoginView = () => import('../views/LoginView.vue')
const RegisterView = () => import('../views/RegisterView.vue')
const AccountView = () => import('../views/AccountView.vue')
const VerifyEmailView = () => import('../views/VerifyEmailView.vue')
const ForgotPasswordView = () => import('../views/ForgotPasswordView.vue')
const ResetPasswordView = () => import('../views/ResetPasswordView.vue')
const NotFoundView = () => import('../views/NotFoundView.vue')

const routes = [
  { path: '/', name: 'home', component: HomeView, meta: { title: '首页' } },
  {
    path: '/math',
    name: 'math',
    component: SubjectView,
    props: { subjectKey: 'math' },
    meta: { title: '数学' },
  },
  {
    path: '/chinese',
    name: 'chinese',
    component: SubjectView,
    props: { subjectKey: 'chinese' },
    meta: { title: '语文' },
  },
  {
    path: '/english',
    name: 'english',
    component: SubjectView,
    props: { subjectKey: 'english' },
    meta: { title: '英语' },
  },
  {
    path: '/math/paper',
    name: 'math-paper',
    component: SubjectPaperView,
    props: { subjectKey: 'math' },
    meta: { title: '数学试卷与练习' },
  },
  {
    path: '/chinese/paper',
    name: 'chinese-paper',
    component: SubjectPaperView,
    props: { subjectKey: 'chinese' },
    meta: { title: '语文试卷与练习' },
  },
  {
    path: '/english/paper',
    name: 'english-paper',
    component: SubjectPaperView,
    props: { subjectKey: 'english' },
    meta: { title: '英语试卷与练习' },
  },
  {
    path: '/math/arith',
    name: 'math-arith',
    component: MathArithView,
    meta: { title: '数学专项练习' },
  },
  {
    path: '/chinese/hanzi',
    name: 'chinese-hanzi',
    component: ChineseHanziView,
    meta: { title: '语文专项练习' },
  },
  { path: '/templates', name: 'templates', component: TemplatesView, meta: { title: '模板库' } },
  {
    path: '/templates/:id',
    name: 'template-detail',
    component: TemplateDetailView,
    meta: { title: '模板样张' },
  },
  { path: '/contact', name: 'contact', component: ContactView, meta: { title: '联系' } },
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { title: '登录', guestOnly: true },
  },
  {
    path: '/register',
    name: 'register',
    component: RegisterView,
    meta: { title: '注册账号', guestOnly: true },
  },
  {
    path: '/account',
    name: 'account',
    component: AccountView,
    meta: { title: '我的账号', requiresAuth: true },
  },
  {
    path: '/verify-email',
    name: 'verify-email',
    component: VerifyEmailView,
    meta: { title: '验证邮箱' },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: ForgotPasswordView,
    meta: { title: '找回密码' },
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: ResetPasswordView,
    meta: { title: '重置密码' },
  },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView, meta: { title: '页面不存在' } },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // 前进/后退：恢复历史滚动位置
    if (savedPosition) return savedPosition
    // 同一页面只改 query（年级/卷型/范围/套号/重置筛选等）：保持当前滚动位置，
    // 否则页面下方的卷型、套号按钮会因 router.replace 把用户甩回页面顶部
    if (to.path === from.path) return false
    // 跨页面导航：回到顶部
    return { top: 0 }
  },
})

// 登录守卫：需要登录的页面未登录时跳到 /login 并带上回跳地址；已登录访问登录/注册页时回到账号页
router.beforeEach(async (to) => {
  const needAuth = Boolean(to.meta && to.meta.requiresAuth)
  const guestOnly = Boolean(to.meta && to.meta.guestOnly)
  if (!needAuth && !guestOnly) return true
  const user = await ensureAuthReady()
  if (needAuth && !user) {
    return { path: '/login', query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {} }
  }
  if (guestOnly && user) return { path: '/account' }
  return true
})

router.afterEach((to) => {
  const title = to.meta && to.meta.title
  document.title = title ? `${title} · 砚习` : '砚习 · 小学 1–6 年级练习题库'
})

export default router
