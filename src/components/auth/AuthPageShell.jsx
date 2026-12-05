/**
 * Nền chung cho các trang đăng nhập / đăng ký (gradient + ảnh + glow).
 */
function AuthPageShell({ children }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background-light text-slate-900 dark:bg-background-dark dark:text-slate-100">
      <div className="bg-space-gradient fixed inset-0 z-0" aria-hidden />
      <div
        className="fixed inset-0 z-0 opacity-30 dark:opacity-60"
        aria-hidden
        style={{
          backgroundImage: "url('/assets/auth-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />
      <div
        className="pointer-events-none fixed right-0 top-0 z-[1] h-96 w-96 -translate-y-1/2 translate-x-1/2 rounded-full bg-primary/10 blur-[120px] dark:bg-primary/20"
        aria-hidden
      />
      <div
        className="pointer-events-none fixed bottom-0 left-0 z-[1] h-64 w-64 translate-y-1/2 -translate-x-1/2 rounded-full bg-indigo-200/40 blur-[100px] dark:bg-indigo-600/20"
        aria-hidden
      />
      <div className="relative z-10 flex min-h-0 w-full flex-1 flex-col">{children}</div>
    </div>
  )
}

export default AuthPageShell
