import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("StudyPlan render error:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center px-4 py-12">
        <section className="w-full rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-panel">
          <h1 className="text-xl font-bold text-slate-950">页面暂时无法显示</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            数据仍保存在服务端。请重新加载页面；如果问题持续出现，请先备份 Docker 数据卷。
          </p>
          <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-left text-xs text-rose-700">
            {this.state.error.message || "未知渲染错误"}
          </div>
          <button
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition-[background-color,box-shadow] hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            onClick={() => window.location.reload()}
            type="button"
          >
            重新加载
          </button>
        </section>
      </main>
    );
  }
}
